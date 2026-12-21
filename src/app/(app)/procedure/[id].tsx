import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { Badge } from '@/components/badge';
import { Heading, Hint } from '@/components/card';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useTheme } from '@/hooks/use-theme';
import { procedureWithoutLinks } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatDate, formatTime } from '@/lib/format';
import { readerDocument, readerNavigation } from '@/lib/html';
import { RequestError } from '@/lib/session';
import { useApp, useServerQuery } from '@/state/app';

function kilobytes(size: number, locale: string) {
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.max(1, size / 1024))} KB`;
}

export default function ProcedureReader() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, online } = useApp();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const query = useServerQuery(['procedure', id], () => api.procedure(id), { enabled: id > 0, keep: procedureWithoutLinks });
  const procedure = query.data?.data.data;
  const lang = i18n.language;
  const [opening, setOpening] = useState<string>();
  const [error, setError] = useState<unknown>();

  // The sanitiser runs inside readerDocument; JavaScript stays off in the WebView.
  const html = useMemo(
    () => (procedure ? readerDocument(procedure.body_html, { fg: colors.text, bg: colors.surface, soft: colors.sand, onSoft: colors.onTint, line: colors.border, rtl: I18nManager.isRTL, lang }) : ''),
    [procedure, colors, lang],
  );

  if (query.isPending) return <Screen header={<Header back={t('procedures.title')} />}><LoadingView /></Screen>;
  if (query.error || !procedure) {
    return (
      <Screen header={<Header back={t('procedures.title')} />}>
        {query.error && !(query.error instanceof RequestError && query.error.status === 404)
          ? <ErrorView error={query.error} onRetry={() => query.refetch()} />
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

  // See readerNavigation: the reader loads only its own document.
  function allow(request: WebViewNavigation) {
    const action = readerNavigation(request, Platform.OS);
    if (action === 'open') void Linking.openURL(request.url);
    return action === 'load';
  }

  return (
    <Screen
      fixed
      header={
        <Header
          back={t('procedures.title')}
          title={procedure.title}
          subtitle={[procedure.folder, t('procedures.version', { version: procedure.version, date: formatDate(procedure.published_at, lang) })].filter(Boolean).join(' · ')}
          right={<Badge label={t('procedures.savedForOffline')} tone="good" />}
        />
      }>
      {/* The text scrolls inside its card: with JavaScript off, the reader
          cannot say how tall it is, so the page cannot grow to fit it. */}
      <View style={[styles.reader, { backgroundColor: colors.surface }]}>
        <WebView
          originWhitelist={['about:*']}
          source={{ html }}
          javaScriptEnabled={false}
          domStorageEnabled={false}
          allowFileAccess={false}
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={allow}
          style={{ backgroundColor: colors.surface }}
          accessibilityLabel={procedure.title}
        />
      </View>
      {procedure.attachments.length ? (
        <>
          <Heading>{t('procedures.attachments')}</Heading>
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <ScrollView style={styles.attachments} showsVerticalScrollIndicator={false}>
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
          </ScrollView>
        </>
      ) : null}
      {query.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Hint> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  reader: { flex: 1, minHeight: 160, borderRadius: 26, overflow: 'hidden' },
  // Two and a half rows: enough to show that there are more, and the text keeps the page.
  attachments: { flexGrow: 0, maxHeight: 160 },
});
