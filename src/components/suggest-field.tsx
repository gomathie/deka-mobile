import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type TextInputProps } from 'react-native';

import type { IconName } from '@/components/icon';
import { List, ListRow } from '@/components/list';
import { TextField } from '@/components/text-field';
import { searchable } from '@/lib/gate';
import { useServerQuery } from '@/state/app';

type Row = { key: string; title: string; subtitle?: string };

type Props<T> = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  /** Name of the saved read; each search is kept, so suggestions also work offline. */
  name: string;
  search: (term: string) => Promise<{ data: T[] }>;
  toRow: (item: T) => Row;
  onPick: (item: T) => void;
  /** False once a suggestion is picked, until the person types again. */
  open: boolean;
  icon: IconName;
  hint?: string;
  error?: string;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  /** Shown under the suggestions, e.g. "Add Kojo Badu as a new driver". */
  footer?: ReactNode;
};

/**
 * A typed field that suggests what was used before, after about 3 letters
 * (owner, 2026-12-21). The words typed stay valid: a new vehicle or driver is
 * fine. The server searches, so every gate phone knows every lorry.
 */
export function SuggestField<T>({ label, value, onChangeText, name, search, toRow, onPick, open, icon, hint, error, autoCapitalize, footer }: Props<T>) {
  const [term, setTerm] = useState(value.trim());
  // Wait for a short pause in typing: one search per word, not per letter (mobile data).
  useEffect(() => {
    const timer = setTimeout(() => setTerm(value.trim()), 300);
    return () => clearTimeout(timer);
  }, [value]);
  const enabled = open && searchable(term);
  const query = useServerQuery([name, term.toLowerCase()], () => search(term), { enabled });
  const items = enabled ? query.data?.data.data ?? [] : [];

  return (
    <View style={styles.field}>
      <TextField label={label} value={value} onChangeText={onChangeText} hint={hint} error={error} autoCapitalize={autoCapitalize} autoCorrect={false} />
      {items.length ? (
        <List>
          {items.map(item => {
            const row = toRow(item);
            return <ListRow key={row.key} icon={icon} tone="sand" title={row.title} subtitle={row.subtitle} onPress={() => onPick(item)} />;
          })}
        </List>
      ) : null}
      {open ? footer : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
});
