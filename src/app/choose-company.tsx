import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Brand } from '@/components/brand';
import { Eyebrow } from '@/components/eyebrow';
import { Ionicons } from '@/components/icon';
import { MaxContentWidth, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useApp } from '@/state/app';

// Plan MA-D3: a person with one company never sees this screen; the session
// opens that company by itself. The list is exactly what the server allowed.
export default function ChooseCompany() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { profile, company, chooseCompany, status } = useApp();
  const companies = profile?.companies ?? [];

  function open(id: number) {
    chooseCompany(id);
    if (status === 'ready' && router.canGoBack()) router.back();
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Brand />
        <View style={styles.heading}>
          <Eyebrow>{t('company.eyebrow')}</Eyebrow>
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">{t('company.title')}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{t('company.subtitle')}</Text>
        </View>
        <View style={styles.list}>
          {companies.map((item, i) => {
            const featured = company ? item.id === company.id : i === 0;
            const fg = featured ? colors.onInk : colors.text;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${t('company.open')} ${item.name}`}
                onPress={() => open(item.id)}
                style={({ pressed }) => [
                  styles.card,
                  featured
                    ? { backgroundColor: colors.ink, borderColor: colors.ink }
                    : { backgroundColor: colors.surface, borderColor: colors.border },
                  pressed && styles.pressed,
                ]}>
                <View style={[styles.initial, { backgroundColor: featured ? 'rgba(255,255,255,0.12)' : colors.primarySoft }]}>
                  <Text style={[styles.initialText, { color: featured ? colors.onInk : colors.primary }]}>{item.name.slice(0, 1)}</Text>
                </View>
                <View style={styles.cardText}>
                  <Text style={[styles.name, { color: fg }]} numberOfLines={1}>{item.name}</Text>
                  <Text style={[styles.meta, { color: featured ? colors.onInkSecondary : colors.textSecondary }]}>{item.currency}</Text>
                </View>
                {featured ? <Text style={[styles.open, { color: colors.onInk }]}>{t('company.open')}</Text> : null}
                <Ionicons name="arrow-forward" size={18} color={fg} style={I18nManager.isRTL ? styles.flip : undefined} />
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.foot, { color: colors.textMuted }]}>{t('company.oneCompany')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.xl, paddingTop: Spacing.lg, gap: Spacing.xl },
  heading: { gap: 6, marginTop: Spacing.lg },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -1 },
  subtitle: { fontSize: 14, lineHeight: 20 },
  list: { gap: Spacing.md },
  card: {
    minHeight: TouchTarget + 28,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  initial: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  initialText: { fontSize: 18, fontWeight: '900' },
  cardText: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '800' },
  meta: { fontSize: 12.5 },
  open: { fontSize: 13, fontWeight: '800' },
  foot: { fontSize: 12.5, lineHeight: 18, textAlign: 'center' },
  flip: { transform: [{ scaleX: -1 }] },
  pressed: { opacity: 0.85 },
});
