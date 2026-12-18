import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Ionicons } from './icon';

interface PageTitleProps {
  title?: string;
  subtitle?: string;
  /** The screen we came from, shown beside the back button ("Work", "Invoices"). */
  back?: string;
}

/** The mockup's top: a round back button with where it goes, then a large title. */
export function PageTitle({ title, subtitle, back }: PageTitleProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.block}>
      {back !== undefined ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={back === t('common.back') ? back : `${t('common.back')}: ${back}`}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={8}
          style={styles.backRow}>
          <View style={[styles.circle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="chevron-back" size={20} color={colors.text} style={I18nManager.isRTL ? styles.flip : undefined} />
          </View>
          <Text style={[styles.backLabel, { color: colors.textSecondary }]} numberOfLines={1}>{back}</Text>
        </Pressable>
      ) : null}
      {title ? (
        <View style={styles.titles}>
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">{title}</Text>
          {subtitle ? <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.md },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start', minHeight: 44 },
  circle: { width: 40, height: 40, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  backLabel: { fontSize: 14, fontWeight: '700' },
  titles: { gap: 4 },
  title: { fontSize: 27, fontWeight: '800', letterSpacing: -0.9 },
  subtitle: { fontSize: 14 },
  flip: { transform: [{ scaleX: -1 }] },
});
