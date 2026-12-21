import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { TouchTarget } from '@/constants/theme';
import { useLanguage } from '@/hooks/use-language';
import { useTheme } from '@/hooks/use-theme';
import { formatMoney, moneyParts } from '@/lib/format';

import { DirectionIcon, Ionicons, type IconName } from './icon';
import { Text } from './text';

interface HeaderProps {
  title?: string;
  /** Above the title: what kind of record this is ("Receipt", "Lot"). */
  eyebrow?: string;
  subtitle?: string;
  /** Where Back goes ("Invoices"). Without it there is no back button. */
  back?: string;
  right?: ReactNode;
  /** 'record' is a smaller title, when the figure below it is the point of the screen. */
  size?: 'page' | 'record';
  children?: ReactNode;
}

/** What stands in the charcoal block at the top of a screen. Screen draws the block itself. */
export function Header({ title, eyebrow, subtitle, back, right, size = 'page', children }: HeaderProps) {
  const top = back !== undefined;
  const titleSize = size === 'record' ? 20 : top ? 28 : 34;
  const words = title || eyebrow || subtitle ? (
    <View style={styles.words}>
      {eyebrow ? <Text color="onHeaderSoft">{eyebrow}</Text> : null}
      {title ? <Text size={titleSize} weight={600} face="title" color="onHeader" accessibilityRole="header">{title}</Text> : null}
      {subtitle ? <Text size={size === 'record' ? 14 : 15} color="onHeaderSoft">{subtitle}</Text> : null}
    </View>
  ) : null;
  return (
    <>
      {top ? (
        <View style={styles.top}>
          <BackButton label={back} />
          {right}
        </View>
      ) : null}
      {top || !right ? words : <View style={styles.top}>{words}{right}</View>}
      {children}
    </>
  );
}

function BackButton({ label }: { label: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const back = t('common.back');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === back ? back : `${back}: ${label}`}
      // A screen opened from a notification has nothing behind it: go Home.
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      hitSlop={8}
      style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
      <View style={[styles.circle, { backgroundColor: colors.headerControl }]}>
        <DirectionIcon name="chevron-back" size={24} color={colors.onHeader} />
      </View>
      <Text weight={500} color="onHeaderSoft" style={styles.backLabel} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

/**
 * The amount a screen is about. The currency is written smaller, and the
 * whole shrinks to fit: an amount is never cut short.
 */
export function Figure({ label, amount, currency, size = 50 }: { label?: string; amount: string | number | null | undefined; currency: string; size?: number }) {
  const language = useLanguage();
  const full = formatMoney(amount, currency, language);
  return (
    <View style={styles.figure}>
      {label ? <Text color="onHeaderSoft">{label}</Text> : null}
      <Text
        size={size}
        weight={600}
        face="title"
        color="onHeader"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.4}
        accessibilityLabel={label ? `${label}: ${full}` : full}>
        {moneyParts(amount, currency, language).map((part, i) =>
          part.symbol ? <Text key={i} size={Math.round(size * 0.48)} weight={500} face="title" color="onHeaderSoft" adjustsFontSizeToFit>{part.text}</Text> : part.text)}
      </Text>
    </View>
  );
}

/** Two small facts side by side under the title: "Into" and "Expected". */
export function HeaderFacts({ facts }: { facts: { label: string; value: string; problem?: boolean }[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.facts}>
      {facts.map(fact => (
        <View key={fact.label} style={[styles.fact, { backgroundColor: fact.problem ? colors.problem : colors.headerControl }]}>
          <Text size={13} color={fact.problem ? 'onTint' : 'onHeaderSoft'}>{fact.label}</Text>
          <Text size={16} weight={600} color={fact.problem ? 'onTint' : 'onHeader'}>{fact.value}</Text>
        </View>
      ))}
    </View>
  );
}

export type HeaderAction = { icon: IconName; label: string; onPress: () => void; busy?: boolean; disabled?: boolean };

/** Small actions on a record: View PDF, Share, Call. */
export function HeaderActions({ actions }: { actions: HeaderAction[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.facts}>
      {actions.map(({ icon, label, onPress, busy, disabled }) => {
        const off = Boolean(busy || disabled);
        return (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: off, busy: Boolean(busy) }}
            disabled={off}
            onPress={onPress}
            style={({ pressed }) => [styles.action, { backgroundColor: colors.headerControl }, pressed && styles.pressed]}>
            {busy ? <ActivityIndicator size="small" color={colors.accent} /> : <Ionicons name={icon} size={22} color={off ? colors.onHeaderSoft : colors.accent} />}
            <Text size={13} weight={500} color={off ? 'onHeaderSoft' : 'onHeader'} style={styles.actionText}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: TouchTarget },
  words: { gap: 4, flexShrink: 1 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  circle: { width: TouchTarget, height: TouchTarget, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  backLabel: { flexShrink: 1 },
  figure: { gap: 2 },
  facts: { flexDirection: 'row', gap: 10 },
  fact: { flex: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
  action: { flex: 1, minHeight: 66, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 6, paddingVertical: 8 },
  actionText: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
});
