import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Radius, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorText } from '@/lib/errors';
import { RequestError } from '@/lib/session';

import type { Tone } from './badge';
import { Button } from './button';
import { Ionicons, type IconName } from './icon';
import { Text } from './text';

/** Grey shapes where the rows will be. They do not move: cheap phones, and less to distract. */
export function LoadingView({ rows = 4 }: { rows?: number }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const bone = { backgroundColor: colors.border };
  return (
    <View style={styles.loading} accessible accessibilityRole="progressbar" accessibilityLabel={t('common.loading')}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.row, { backgroundColor: colors.surface }]}>
          <View style={[styles.boneTile, bone]} />
          <View style={styles.flex}>
            <View style={[styles.boneTitle, bone, { width: i % 2 ? '55%' : '70%' }]} />
            <View style={[styles.boneText, bone]} />
          </View>
          <View style={[styles.boneValue, bone]} />
        </View>
      ))}
    </View>
  );
}

function StateCard({ icon, tone, title, message, children }: { icon: IconName; tone: Tone; title: string; message?: string; children?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.state, { backgroundColor: colors.surface }]}>
      <View style={[styles.stateIcon, { backgroundColor: colors[tone satisfies ThemeColor] }]}>
        <Ionicons name={icon} size={36} color={colors.onTint} />
      </View>
      <Text size={19} weight={600} face="title" style={styles.center} accessibilityRole="header">{title}</Text>
      {message ? <Text color="textSecondary" style={styles.center}>{message}</Text> : null}
      {children ? <View style={styles.action}>{children}</View> : null}
    </View>
  );
}

/**
 * Could not load, or not allowed. A refusal (403) is an answer, not a fault:
 * it offers no "Try again", which would only be refused again.
 */
export function ErrorView({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  const refused = error instanceof RequestError && error.status === 403;
  const words = errorText(t, error);
  if (refused) return <StateCard icon="person-outline" tone="neutral" title={words} message={t('common.askAdministrator')} />;
  return (
    <StateCard icon="warning-outline" tone="problem" title={t('common.couldNotLoad')} message={words}>
      {onRetry ? <Button label={t('common.retry')} onPress={onRetry} /> : null}
    </StateCard>
  );
}

export function EmptyState({ icon, title, message, tone = 'sand' }: { icon: IconName; title: string; message?: string; tone?: Tone }) {
  return <StateCard icon={icon} tone={tone} title={title} message={message} />;
}

const styles = StyleSheet.create({
  loading: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, padding: 14 },
  flex: { flex: 1, gap: 8 },
  boneTile: { width: 44, height: 44, borderRadius: 16 },
  boneTitle: { height: 14, borderRadius: 7 },
  boneText: { height: 11, borderRadius: 6, width: '40%' },
  boneValue: { width: 64, height: 14, borderRadius: 7 },
  state: { borderRadius: Radius.large, paddingVertical: 34, paddingHorizontal: 24, alignItems: 'center', gap: 6 },
  stateIcon: { width: 76, height: 76, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  center: { textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: 14 },
});
