import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ButtonPair } from '@/components/button';
import { Card, Heading } from '@/components/card';
import { Ionicons, type IconName } from '@/components/icon';
import { ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { OfflineBanner, useBanner } from '@/components/offline-banner';
import { Text } from '@/components/text';
import { useTheme } from '@/hooks/use-theme';
import type { Product, StockQuantity } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatQuantity } from '@/lib/format';
import { lotLine } from '@/lib/stock';
import { useApp } from '@/state/app';

type Result =
  | { code: string; product: Product; places: StockQuantity[] }
  /** More than one product has this code. */
  | { code: string; product?: undefined; choices: Product[] }
  | { code: string; product?: undefined; choices?: undefined; error?: unknown };

// Retail and warehouse codes; QR is left out so a stray QR never looks like a product.
const TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'itf14'] as const;

export default function Scan() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, access } = useApp();
  const insets = useSafeAreaInsets();
  const banner = useBanner();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [result, setResult] = useState<Result>();
  const busy = useRef(false);
  const lastCode = useRef<string>(undefined);
  const lang = i18n.language;

  // The camera reports the same code many times a second: look each new code up once.
  async function scanned(event: BarcodeScanningResult) {
    const code = event.data?.trim();
    if (!code || busy.current || code === lastCode.current) return;
    lastCode.current = code;
    await lookUp(code, async () => {
      const found = (await api.productByBarcode(code)).data;
      // DEKA does not keep barcodes unique, and a box's code counts too: two
      // products can share one. Taking the first would count the wrong stock
      // without a word, so the person chooses.
      if (found.length > 1) return { code, choices: found };
      return found[0] ? withPlaces(code, found[0]) : { code };
    });
  }

  async function withPlaces(code: string, product: Product): Promise<Result> {
    return { code, product, places: access.inventory ? (await api.quantities(product.id)).data : [] };
  }

  async function lookUp(code: string, find: () => Promise<Result>) {
    if (busy.current) return;
    busy.current = true;
    try {
      setResult(await find());
    } catch (error) {
      setResult({ code, error });
      // A failed lookup (no connection, server trouble) may be tried again
      // by pointing at the same code; a found or unknown code is not re-asked.
      lastCode.current = undefined;
    } finally {
      busy.current = false;
    }
  }

  const product = result?.product;
  const uom = product?.uom?.name ?? '';

  return (
    <View style={[styles.page, { backgroundColor: colors.header }]}>
      {banner ? <OfflineBanner /> : null}
      <View style={styles.camera}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: [...TYPES] }}
            onBarcodeScanned={scanned}
          />
        ) : (
          <View style={styles.ask}>
            <Ionicons name="camera-outline" size={36} color={colors.accent} />
            <Text weight={500} color="onHeader" style={styles.centre}>{permission && !permission.canAskAgain ? t('scan.denied') : t('scan.permission')}</Text>
            {permission?.canAskAgain !== false ? <Button label={t('scan.allow')} onPress={() => void requestPermission()} /> : null}
          </View>
        )}
        {permission?.granted ? (
          <View style={styles.aim} pointerEvents="none">
            <View style={styles.frame}>
              {[styles.tl, styles.tr, styles.bl, styles.br].map((corner, i) => <View key={i} style={[styles.corner, corner, { borderColor: colors.accent }]} />)}
            </View>
            {/* On its own charcoal strip: white words over a camera picture cannot be relied on to be readable. */}
            <View style={[styles.tip, { backgroundColor: colors.header }]}><Text size={14} weight={500} color="onHeader" style={styles.centre}>{t('scan.tip')}</Text></View>
          </View>
        ) : null}
        <View style={[styles.top, { top: banner ? 12 : insets.top + 10 }]}>
          <Round icon="close" label={t('scan.close')} onPress={() => router.back()} />
          {permission?.granted ? <Round icon={torch ? 'flash' : 'flash-outline'} label={t('scan.light')} on={torch} onPress={() => setTorch(on => !on)} /> : null}
        </View>
      </View>

      {result ? (
        <View style={[styles.result, { backgroundColor: colors.background, paddingBottom: Math.max(24, insets.bottom + 12) }]}>
          <Heading>{t('scan.last')}</Heading>
          {product ? (
            <>
              <ScrollView style={styles.places}>
                <Card style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.flex}>
                      <Text size={18} weight={600}>{product.name}</Text>
                      <Text size={13} color="textSecondary">{[product.reference, result.code].filter(Boolean).join(' · ')}</Text>
                    </View>
                    <View style={[styles.ok, { backgroundColor: colors.good }]}><Ionicons name="checkmark" size={22} color={colors.onTint} /></View>
                  </View>
                  {result.places.map(place => (
                    <View key={place.id} style={[styles.place, { borderTopColor: colors.border }]}>
                      {/* Two texts: Android picks one side for a whole text, so an Arabic line under a Latin name would go to the wrong side. */}
                      <View style={styles.flex}>
                        <Text color="textSecondary">{place.location?.full_name ?? place.location?.name}</Text>
                        {lotLine(t, place) ? <Text weight={500}>{lotLine(t, place)}</Text> : null}
                      </View>
                      <Text weight={600}>{`${formatQuantity(place.quantity, lang)} ${uom}`.trim()}</Text>
                    </View>
                  ))}
                </Card>
              </ScrollView>
              {access.stock_count && result.places.length ? (
                <ButtonPair>{[<OpenProduct key="open" id={product.id} />, (
                  <Button
                    key="count"
                    label={t('scan.countIt')}
                    onPress={() => router.push(result.places.length === 1
                      ? `/count/${result.places[0].id}?product=${product.id}&uom=${encodeURIComponent(uom)}`
                      : `/product/${product.id}`)}
                  />
                )]}</ButtonPair>
              ) : <OpenProduct id={product.id} />}
            </>
          ) : result.choices ? (
            <>
              <Text weight={500}>{t('scan.several')}</Text>
              <ScrollView style={styles.places}>
                <Card style={styles.card}>
                  {result.choices.map(choice => (
                    <ListRow
                      key={choice.id}
                      icon="cube-outline"
                      title={choice.name}
                      subtitle={choice.reference ?? undefined}
                      onPress={() => void lookUp(result.code, () => withPlaces(result.code, choice))}
                    />
                  ))}
                </Card>
              </ScrollView>
            </>
          ) : (
            <Notice
              tone={result.error ? 'problem' : 'sand'}
              message={result.error ? errorText(t, result.error) : t('scan.notFound', { code: result.code })}
            />
          )}
        </View>
      ) : null}
    </View>
  );
}

function OpenProduct({ id }: { id: number }) {
  const { t } = useTranslation();
  return <Button label={t('scan.openProduct')} variant="plain" onPress={() => router.push(`/product/${id}`)} />;
}

function Round({ icon, label, onPress, on }: { icon: IconName; label: string; onPress: () => void; on?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={on === undefined ? 'button' : 'switch'}
      accessibilityState={on === undefined ? undefined : { checked: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.round, { backgroundColor: on ? colors.accent : colors.header }]}>
      <Ionicons name={icon} size={22} color={on ? colors.onAccent : colors.onHeader} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  camera: { flex: 1, minHeight: 260 },
  ask: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  centre: { textAlign: 'center' },
  aim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 24 },
  frame: { width: 280, height: 170, maxWidth: '86%' },
  corner: { position: 'absolute', width: 44, height: 44 },
  tl: { left: 0, top: 0, borderLeftWidth: 5, borderTopWidth: 5, borderTopLeftRadius: 18 },
  tr: { right: 0, top: 0, borderRightWidth: 5, borderTopWidth: 5, borderTopRightRadius: 18 },
  bl: { left: 0, bottom: 0, borderLeftWidth: 5, borderBottomWidth: 5, borderBottomLeftRadius: 18 },
  br: { right: 0, bottom: 0, borderRightWidth: 5, borderBottomWidth: 5, borderBottomRightRadius: 18 },
  tip: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, marginHorizontal: 20 },
  top: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  result: { borderTopLeftRadius: 34, borderTopRightRadius: 34, paddingHorizontal: 14, paddingTop: 20, gap: 12, maxHeight: '60%' },
  places: { flexGrow: 0, flexShrink: 1 },
  card: { borderRadius: 24 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 10 },
  flex: { flex: 1, gap: 2 },
  ok: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  place: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderTopWidth: 1 },
});
