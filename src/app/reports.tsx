import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { Ionicons, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Radius, Spacing } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { erpService } from '@/lib/erp-service';
import { formatCurrency, formatNumber, formatPercent } from '@/lib/format';

function formatReportValue(value: number, kind: 'currency' | 'number' | 'percent') {
  if (kind === 'currency') return formatCurrency(value);
  if (kind === 'percent') return `${value}%`;
  return formatNumber(value);
}

function formatBreakdownValue(value: number, kind: 'currency' | 'number' | 'percent') {
  if (kind === 'currency') return formatCurrency(value);
  if (kind === 'percent') return `${value}%`;
  return formatNumber(value);
}

export default function ReportsScreen() {
  const { colors } = useTheme();
  const { data: reports, loading, refreshing, error, refresh, reload } = useAsyncData(
    erpService.getReports,
  );

  if (loading && !reports) {
    return (
      <Screen>
        <LoadingView label="Loading reports…" />
      </Screen>
    );
  }

  if (error && !reports) {
    return (
      <Screen>
        <ErrorView message={error} onRetry={reload} />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title="Reports" subtitle="Business insights" onBack={() => router.back()} />

      {(reports ?? []).map((report) => {
        const max = Math.max(...report.breakdown.map((entry) => entry.value), 1);
        const trendTone =
          report.trend === 'up' ? 'success' : report.trend === 'down' ? 'danger' : 'neutral';
        const trendColor =
          report.trend === 'up'
            ? colors.success
            : report.trend === 'down'
              ? colors.danger
              : colors.textSecondary;
        const trendIcon: IconName =
          report.trend === 'up'
            ? 'trending-up-outline'
            : report.trend === 'down'
              ? 'trending-down-outline'
              : 'remove-outline';

        return (
          <Card key={report.id} style={styles.reportCard}>
            <View style={styles.reportHeader}>
              <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name={report.icon as IconName} size={20} color={colors.primary} />
              </View>
              <View style={styles.titleWrap}>
                <Text style={[styles.title, { color: colors.text }]}>{report.title}</Text>
                <Text style={[styles.period, { color: colors.textSecondary }]}>{report.period}</Text>
              </View>
              <Badge
                label={
                  report.trend === 'flat'
                    ? 'No change'
                    : formatPercent(report.changePct)
                }
                tone={trendTone}
              />
            </View>

            <Text style={[styles.value, { color: colors.text }]}>
              {formatReportValue(report.value, report.valueKind)}
            </Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>
              {report.description}
            </Text>

            <View style={styles.breakdown}>
              {report.breakdown.map((entry) => (
                <View key={entry.label} style={styles.breakdownRow}>
                  <View style={styles.breakdownHeader}>
                    <Text style={[styles.breakdownLabel, { color: colors.text }]}>{entry.label}</Text>
                    <Text style={[styles.breakdownValue, { color: colors.textSecondary }]}>
                      {formatBreakdownValue(entry.value, report.valueKind)}
                    </Text>
                  </View>
                  <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${(entry.value / max) * 100}%`, backgroundColor: colors.primary },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>

            <View style={[styles.footer, { borderTopColor: colors.border }]}>
              <Ionicons name={trendIcon} size={15} color={trendColor} />
              <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                {report.trend === 'flat'
                  ? 'Performance unchanged vs previous period'
                  : `${formatPercent(Math.abs(report.changePct), false)} ${
                      report.trend === 'up' ? 'increase' : 'decrease'
                    } vs previous period`}
              </Text>
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  reportCard: {
    gap: Spacing.md,
  },
  reportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    gap: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  period: {
    fontSize: 12,
    fontWeight: '500',
  },
  value: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
  },
  breakdown: {
    gap: Spacing.sm,
  },
  breakdownRow: {
    gap: 4,
  },
  breakdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  breakdownValue: {
    fontSize: 11,
    fontWeight: '600',
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerText: {
    fontSize: 11,
    fontWeight: '500',
    flexShrink: 1,
  },
});
