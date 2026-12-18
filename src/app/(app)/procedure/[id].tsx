import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, Linking, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { Badge } from '@/components/badge';
import { Eyebrow } from '@/components/eyebrow';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { procedureWithoutLinks } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatDate, formatTime } from '@/lib/format';
import { readerDocument } from '@/lib/html';
import { RequestError } from '@/lib/session';
import { useApp, useServerQuery } from '@/state/app';

function kilobytes(size: number, locale: string) {
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.max(1, size / 1024))} KB`;
}

export default function ProcedureReader() {
  const { t, i18n } = useTranslation();
  const { colors, isDark } = useTheme();
  const { api, online } = useApp();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const query = useServerQuery(['procedure', id], () => api.procedure(id), { enabled: id > 0, keep: procedureWithoutLinks });
  const procedure = query.data?.data.data;
  const lang = i18n.language;
  const [opening, setOpening] = useState<string>();
  const [error, setError] = useState<unknown>();

  // The sanitiser runs inside readerDocument; JavaScript stays off in the WebView.
  const html = useMemo(
    () => (procedure ? readerDocument(procedure.body_html, { dark: isDark, rtl: I18nManager.isRTL, lang }) : ''),
    [procedure, isDark, lang],
  );

  if (query.isPending) return <Screen><PageTitle back={t('procedures.title')} /><LoadingView /></Screen>;
  if (query.error || !procedure) {
    return (
      <Screen>
        <PageTitle back={t('procedures.title')} />
        {query.error && !(query.error instanceof RequestError && query.error.status === 404)
          ? <ErrorView message={errorText(t, query.error)} onRetry={() => query.refetch()} />
          : <EmptyState icon="book-outline" title={t('common.notFound')} />}
      </Screen>
    );
  }

  async function openAttachment(name: string) {
    setOpening(name);
    setError(undefined);
    try {
      const fresh = await api.procedure(id);
      const url = fresh.data.attachments.find(a => a.name === name)?.url;
      if (url?.startsWith('https://')) await Linking.openURL(url);
      else throw new RequestError(404, 'Not found.');
    } catch (failure) {
      setError(failure);
    } finally {
      setOpening(undefined);
    }
  }

  // Only the document itself loads in the reader. A link to a web page opens
  // in the phone's browser; anything else is refused.
  function allow(request: WebViewNavigation) {
    if (request.url === 'about:blank' || request.url.startsWith('data:')) return true;
    if (request.url.startsWith('https://')) void Linking.openURL(request.url);
    return false;
  }

  return (
    <Screen scroll={false}>
      <PageTitle back={t('procedures.title')} />
      <View style={styles.head}>
        <View style={styles.eyebrowRow}>
          {procedure.folder ? <Eyebrow>{procedure.folder}</Eyebrow> : <View />}
          <Badge label={t('procedures.savedForOffline')} tone="success" />
        </View>
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">{procedure.title}</Text>
        <Text style={[styles.version, { color: colors.textSecondary }]}>
          {t('procedures.version', { version: procedure.version, date: formatDate(procedure.published_at, lang) })}
        </Text>
        {query.data?.fromCache ? <Text style={[styles.version, { color: colors.textMuted }]}>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Text> : null}
      </View>
      <View style={[styles.reader, { borderColor: colors.border }]}>
        <WebView
          originWhitelist={['about:*', 'data:*']}
          source={{ html }}
          javaScriptEnabled={false}
          domStorageEnabled={false}
          allowFileAccess={false}
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={allow}
          style={{ backgroundColor: colors.background }}
          accessibilityLabel={procedure.title}
        />
      </View>
      {procedure.attachments.length ? (
        <View style={styles.attachments}>
          <Text style={[styles.heading, { color: colors.text }]} accessibilityRole="header">{t('procedures.attachments')}</Text>
          {error ? <Notice tone="danger" message={errorText(t, error)} /> : null}
          <List>
            {procedure.attachments.map(file => (
              <ListRow
                key={file.name}
                icon="document-attach-outline"
                title={file.name}
                subtitle={online ? kilobytes(file.size, lang) : t('procedures.opensOnline')}
                onPress={online && !opening ? () => openAttachment(file.name) : undefined}
              />
            ))}
          </List>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: Spacing.xs },
  eyebrowRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  version: { fontSize: 12.5 },
  reader: { flex: 1, borderTopWidth: StyleSheet.hairlineWidth, marginTop: Spacing.sm },
  attachments: { gap: Spacing.sm, paddingBottom: Spacing.sm },
  heading: { fontSize: 15, fontWeight: '800' },
});
