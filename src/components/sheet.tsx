import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radius, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Ionicons, type IconName } from './icon';
import { Notice } from './notice';
import { Text } from './text';

interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/** A sheet from the bottom of the screen. The round button, a tap outside, or the phone's Back closes it. */
export function Sheet({ visible, onClose, title, subtitle, children }: SheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      {/* The keyboard would cover the reason field and the buttons under it. */}
      <KeyboardAvoidingView behavior="padding" style={[styles.page, { backgroundColor: colors.overlay }]}>
        <Pressable style={styles.page} onPress={onClose} accessible={false} importantForAccessibility="no" />
        <View style={[styles.sheet, { backgroundColor: colors.background, marginBottom: 8 + insets.bottom }]} accessibilityViewIsModal>
          <View style={styles.top}>
            <Text size={21} weight={600} face="title" style={styles.flex} accessibilityRole="header">{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} style={({ pressed }) => [styles.close, { backgroundColor: colors.surface }, pressed && styles.pressed]}>
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>
          {subtitle ? <Text color="textSecondary" style={styles.subtitle}>{subtitle}</Text> : null}
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false} contentContainerStyle={styles.body}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

interface ConfirmSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  label: string;
  danger?: boolean;
  icon?: IconName;
  onConfirm: () => void;
  busy?: boolean;
  disabled?: boolean;
  /** What went wrong, or why it cannot be sent now. */
  problem?: string;
  /** A reason field, when the server asks for one. */
  children?: ReactNode;
}

/** The short confirm before something that cannot be undone from the phone (lead, 2026-12-19). */
export function ConfirmSheet({ visible, onClose, title, subtitle, label, danger, icon, onConfirm, busy, disabled, problem, children }: ConfirmSheetProps) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle={subtitle}>
      {children}
      {problem ? <Notice tone="problem" message={problem} /> : null}
      <Button label={label} icon={icon} variant={danger ? 'danger' : 'primary'} onPress={onConfirm} loading={busy} disabled={disabled} />
      <Button label={t('common.cancel')} variant="plain" onPress={onClose} />
    </Sheet>
  );
}

export type PickerOption = { value: string; label: string; note?: string };

interface PickerFieldProps {
  label: string;
  /** Sheet title; defaults to the label. */
  title?: string;
  subtitle?: string;
  icon: IconName;
  options: PickerOption[];
  value: string | undefined;
  placeholder: string;
  onChange: (value: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  error?: string;
}

/** A labelled field that opens a sheet of choices. */
export function PickerField({ label, title, subtitle, icon, options, value, placeholder, onChange, open, setOpen, error }: PickerFieldProps) {
  const { colors } = useTheme();
  const chosen = options.find(option => option.value === value);
  return (
    <View style={styles.field}>
      <Text size={14} weight={500} style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${chosen?.label ?? placeholder}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.box, { backgroundColor: colors.surface }, error ? { borderColor: colors.danger } : null, pressed && styles.pressed]}>
        <Ionicons name={icon} size={20} color={colors.textSecondary} />
        <Text weight={500} color={chosen ? 'text' : 'textSecondary'} style={styles.flex}>{chosen?.label ?? placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
      </Pressable>
      {error ? <Text size={13} color="danger" style={styles.label} accessibilityLiveRegion="polite">{error}</Text> : null}
      <Sheet visible={open} onClose={() => setOpen(false)} title={title ?? label} subtitle={subtitle}>
        <SheetOptions options={options} value={value} onChoose={choice => { onChange(choice); setOpen(false); }} />
      </Sheet>
    </View>
  );
}

/** The choices inside a sheet. The chosen one is charcoal with a tick, so colour is not the only sign. */
export function SheetOptions({ options, value, onChoose }: { options: PickerOption[]; value: string | undefined; onChoose: (value: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.options} accessibilityRole="radiogroup">
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            onPress={() => onChoose(option.value)}
            style={({ pressed }) => [styles.option, { backgroundColor: selected ? colors.header : colors.surface }, pressed && styles.pressed]}>
            <View style={styles.flex}>
              <Text weight={500} color={selected ? 'onHeader' : 'text'}>{option.label}</Text>
              {option.note ? <Text size={13} color={selected ? 'onHeaderSoft' : 'textSecondary'}>{option.note}</Text> : null}
            </View>
            {selected ? <Ionicons name="checkmark" size={22} color={colors.accent} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  sheet: { marginHorizontal: 8, borderRadius: Radius.sheet, paddingHorizontal: 14, paddingVertical: 18, maxHeight: '88%' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 6, marginBottom: 12 },
  flex: { flex: 1 },
  close: { width: TouchTarget, height: TouchTarget, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  subtitle: { marginHorizontal: 6, marginTop: -4, marginBottom: 14 },
  body: { gap: 12 },
  field: { gap: 7 },
  label: { marginHorizontal: 6 },
  box: { minHeight: 54, borderRadius: Radius.field, borderWidth: 2, borderColor: 'transparent', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  options: { gap: 6 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 18 },
  pressed: { opacity: 0.8 },
});
