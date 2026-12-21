import { createContext, useContext, type ReactNode } from 'react';
import { KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { OfflineBanner, useBanner } from './offline-banner';

/** How much of the bottom the floating menu covers; 0 on screens without it. Set by the (tabs) layout. */
export const BarSpace = createContext(0);

interface ScreenProps {
  /** The charcoal block: usually a Header. It scrolls away with the page. */
  header?: ReactNode;
  children?: ReactNode;
  /** Space between the blocks of the page: 8 for a list of cards, 16 for a form. */
  gap?: number;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** The page does not scroll and its content fills it: for a reader that scrolls by itself. */
  fixed?: boolean;
  /** Fixed below the page: a form's main button and what it says about it (lead's review). */
  footer?: ReactNode;
}

export function Screen({ header, children, gap = 12, refreshing, onRefresh, footer, fixed }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bar = useContext(BarSpace);
  const banner = useBanner();
  const block = header ? (
    <View style={[styles.header, { backgroundColor: colors.header }]}>
      {/* Pulled down on an iPhone, the page shows more charcoal, not a gap. */}
      <View style={[styles.above, { backgroundColor: colors.header }]} />
      <View style={styles.headerContent}>{header}</View>
    </View>
  ) : null;

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      {/* The strip behind the phone's clock keeps its colour while the page scrolls under it. */}
      {banner ? <OfflineBanner /> : <View style={{ height: insets.top, backgroundColor: header ? colors.header : colors.background }} />}
      <KeyboardAvoidingView style={styles.page} behavior="padding">
        {fixed ? (
          <>
            {block}
            <View style={[styles.content, styles.page, { gap, paddingBottom: insets.bottom + 14 }]}>{children}</View>
          </>
        ) : (
        <ScrollView
          style={styles.page}
          contentContainerStyle={{ flexGrow: 1, paddingBottom: footer ? 20 : bar || insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={Boolean(refreshing)}
                onRefresh={() => onRefresh()}
                tintColor={header ? colors.onHeader : colors.text}
                colors={[colors.onAccent]}
                progressBackgroundColor={colors.accent}
              />
            ) : undefined
          }>
          {block}
          <View style={[styles.content, { gap }]}>{children}</View>
        </ScrollView>
        )}
        {footer ? <View style={[styles.footer, { paddingBottom: Math.max(24, insets.bottom + 12) }]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </View>
  );
}

const centred = { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' } as const;

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { borderBottomLeftRadius: Radius.header, borderBottomRightRadius: Radius.header, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 },
  above: { position: 'absolute', left: 0, right: 0, top: -1000, height: 1000 },
  headerContent: { ...centred, gap: 14 },
  content: { ...centred, paddingHorizontal: 14, paddingTop: 14 },
  footer: { ...centred, paddingHorizontal: 14, paddingTop: 12, gap: 10 },
});
