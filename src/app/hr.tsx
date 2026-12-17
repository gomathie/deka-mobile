import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Avatar } from '@/components/avatar';
import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { FilterChips } from '@/components/filter-chips';
import { Ionicons } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { SearchBar } from '@/components/search-bar';
import { StatCard } from '@/components/stat-card';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { erpService } from '@/lib/erp-service';
import { formatDate } from '@/lib/format';
import { employeeStatusMeta } from '@/lib/status';

const STATUS_FILTERS = ['all', 'active', 'on_leave', 'inactive'] as const;

export default function HrScreen() {
  const { colors } = useTheme();
  const { data: employees, loading, refreshing, error, refresh, reload } = useAsyncData(
    erpService.getEmployees,
  );
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>('all');

  const summary = useMemo(() => {
    const list = employees ?? [];
    return {
      active: list.filter((employee) => employee.status === 'active').length,
      onLeave: list.filter((employee) => employee.status === 'on_leave').length,
    };
  }, [employees]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (employees ?? []).filter((employee) => {
      if (filter !== 'all' && employee.status !== filter) return false;
      if (!term) return true;
      return (
        employee.name.toLowerCase().includes(term) ||
        employee.role.toLowerCase().includes(term) ||
        employee.department.toLowerCase().includes(term) ||
        employee.location.toLowerCase().includes(term)
      );
    });
  }, [employees, query, filter]);

  const filterOptions = useMemo(() => {
    const list = employees ?? [];
    return STATUS_FILTERS.map((status) => ({
      label: status === 'all' ? 'All' : employeeStatusMeta(status).label,
      value: status,
      count: status === 'all' ? list.length : list.filter((employee) => employee.status === status).length,
    }));
  }, [employees]);

  if (loading && !employees) {
    return (
      <Screen>
        <LoadingView label="Loading team…" />
      </Screen>
    );
  }

  if (error && !employees) {
    return (
      <Screen>
        <ErrorView message={error} onRetry={reload} />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title="HR & Staff" subtitle="People & departments" onBack={() => router.back()} />

      <View style={styles.statGrid}>
        <StatCard
          label="Team members"
          value={String(employees?.length ?? 0)}
          icon="people-outline"
          tone="primary"
        />
        <StatCard
          label="On leave"
          value={String(summary.onLeave)}
          icon="airplane-outline"
          tone="warning"
          hint={`${summary.active} active today`}
          hintPositive
        />
      </View>

      <SearchBar value={query} onChangeText={setQuery} placeholder="Search name, role, department…" />
      <FilterChips options={filterOptions} value={filter} onChange={setFilter} />

      {filtered.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="No team members found"
          message="Try a different search term or status filter."
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((employee) => {
            const meta = employeeStatusMeta(employee.status);
            return (
              <Card key={employee.id} style={styles.employeeCard}>
                <View style={styles.employeeTop}>
                  <Avatar initials={employee.initials} size={44} tone="neutral" />
                  <View style={styles.employeeInfo}>
                    <Text style={[styles.name, { color: colors.text }]}>{employee.name}</Text>
                    <Text style={[styles.role, { color: colors.textSecondary }]}>
                      {employee.role} · {employee.department}
                    </Text>
                  </View>
                  <Badge label={meta.label} tone={meta.tone} />
                </View>

                <View style={styles.details}>
                  <View style={styles.detailRow}>
                    <Ionicons name="mail-outline" size={14} color={colors.textSecondary} />
                    <Text style={[styles.detailText, { color: colors.textSecondary }]} numberOfLines={1}>
                      {employee.email}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                    <Text style={[styles.detailText, { color: colors.textSecondary }]}>
                      {employee.location} · Joined {formatDate(employee.hireDate)}
                    </Text>
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  statGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  list: {
    gap: Spacing.md,
  },
  employeeCard: {
    gap: Spacing.md,
  },
  employeeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  employeeInfo: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
  },
  role: {
    fontSize: 12,
    fontWeight: '500',
  },
  details: {
    gap: 6,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  detailText: {
    fontSize: 12,
    flexShrink: 1,
  },
});
