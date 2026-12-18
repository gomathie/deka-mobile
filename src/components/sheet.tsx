import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Ionicons, type IconName } from './icon';

interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/** A sheet from the bottom of the screen (mockup 08b, 20b). Tapping outside closes it. */
export function Sheet({ visible, onClose, title, subtitle, children }: SheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[styles.scrim, { backgroundColor: colors.overlay }]} onPress={onClose} accessibilityLabel={title} />
      <View style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: Spacing.xl + insets.bottom }]}>
        <View style={[styles.grab, { backgroundColor: colors.border }]} />
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text> : null}
        <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </View>
    </Modal>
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

/** A labelled field that opens a sheet of choices (the account picker of mockup 08b). */
export function PickerField({ label, title, subtitle, icon, options, value, placeholder, onChange, open, setOpen, error }: PickerFieldProps) {
  const { colors } = useTheme();
  const chosen = options.find(option => option.value === value);
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${chosen?.label ?? placeholder}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.box, { backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border }, pressed && styles.pressed]}>
        <Ionicons name={icon} size={18} color={colors.primary} />
        <Text style={[styles.value, { color: chosen ? colors.text : colors.textMuted }]} numberOfLines={1}>{chosen?.label ?? placeholder}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </Pressable>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
      <Sheet visible={open} onClose={() => setOpen(false)} title={title ?? label} subtitle={subtitle}>
        <SheetOptions options={options} value={value} onChoose={choice => { onChange(choice); setOpen(false); }} />
      </Sheet>
    </View>
  );
}

/** The choices inside a sheet, one radio row each. */
export function SheetOptions({ options, value, onChoose }: { options: PickerOption[]; value: string | undefined; onChoose: (value: string) => void }) {
  const { colors } = useTheme();
  return (
    <>
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChoose(option.value)}
            style={({ pressed }) => [styles.option, { borderTopColor: colors.border }, pressed && styles.pressed]}>
            <View style={styles.optionText}>
              <Text style={[styles.optionLabel, { color: colors.text }]}>{option.label}</Text>
              {option.note ? <Text style={[styles.optionNote, { color: colors.textSecondary }]}>{option.note}</Text> : null}
            </View>
            <View style={[styles.radio, { borderColor: selected ? colors.primary : colors.border, borderWidth: selected ? 7 : 2 }]} />
          </Pressable>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1 },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: Spacing.xl, paddingTop: Spacing.sm, maxHeight: '80%' },
  grab: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: Spacing.md },
  title: { fontSize: 17, fontWeight: '800' },
  subtitle: { fontSize: 13, marginTop: 4 },
  body: { marginTop: Spacing.sm },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '800' },
  box: { minHeight: TouchTarget + 4, borderRadius: Radius.md, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md },
  value: { flex: 1, fontSize: 15 },
  error: { fontSize: 13, fontWeight: '600' },
  option: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TouchTarget + 4, paddingVertical: Spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  optionText: { flex: 1, gap: 2 },
  optionLabel: { fontSize: 15, fontWeight: '700' },
  optionNote: { fontSize: 12.5 },
  radio: { width: 22, height: 22, borderRadius: 11 },
  pressed: { opacity: 0.8 },
});
