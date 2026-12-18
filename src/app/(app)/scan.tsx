import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Ionicons } from '@/components/icon';
import { Notice } from '@/components/notice';
import { OfflineBanner } from '@/components/offline-banner';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Product, StockQuantity } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatQuantity } from '@/lib/format';
import { useApp } from '@/state/app';

type Result =
  | { code: string; product: Product; places: StockQuantity[] }
  | { code: string; product?: undefined; error?: unknown };

// Retail and warehouse codes; QR is left out so a stray QR never looks like a product.
const TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'itf14'] as const;

export default function Scan() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, access } = useApp();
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
    busy.current = true;
    lastCode.current = code;
    try {
      const found = (await api.productByBarcode(code)).data[0];
      if (!found) {
        setResult({ code });
        return;
      }
      const places = access.inventory ? (await api.quantities(found.id)).data : [];
      setResult({ code, product: found, places });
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
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <OfflineBanner />
      <View style={styles.body}>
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
            <View style={[StyleSheet.absoluteFill, styles.ask]}>
              <Ionicons name="camera-outline" size={34} color="#FFFFFF" />
              <Text style={styles.askText}>{permission && !permission.canAskAgain ? t('scan.denied') : t('scan.permission')}</Text>
              {permission?.canAskAgain !== false ? <Button label={t('scan.allow')} onPress={() => void requestPermission()} /> : null}
            </View>
          )}
          {permission?.granted ? (
            <View style={styles.frame} pointerEvents="none">
              <View style={[styles.corner, styles.tl]} />
              <View style={[styles.corner, styles.tr]} />
              <View style={[styles.corner, styles.bl]} />
              <View style={[styles.corner, styles.br]} />
            </View>
          ) : null}
          <View style={styles.top}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('scan.close')} onPress={() => router.back()} style={styles.round}>
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </Pressable>
            {permission?.granted ? (
              <Pressable accessibilityRole="switch" accessibilityState={{ checked: torch }} accessibilityLabel={t('scan.light')} onPress={() => setTorch(on => !on)} style={styles.round}>
                <Ionicons name={torch ? 'flash' : 'flash-outline'} size={20} color="#FFFFFF" />
              </Pressable>
            ) : null}
          </View>
          {permission?.granted ? <Text style={styles.tip}>{t('scan.tip')}</Text> : null}
        </View>

        {result ? (
          <View style={styles.result}>
            <Text style={[styles.heading, { color: colors.text }]} accessibilityRole="header">{t('scan.last')}</Text>
            {product ? (
              <>
                <Card style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.flex}>
                      <Text style={[styles.name, { color: colors.text }]}>{product.name}</Text>
                      <Text style={[styles.code, { color: colors.textSecondary }]}>{[product.reference, result.code].filter(Boolean).join(' · ')}</Text>
                    </View>
                    <View style={[styles.ok, { backgroundColor: colors.primarySoft }]}>
                      <Ionicons name="checkmark" size={20} color={colors.primary} />
                    </View>
                  </View>
                  {result.places.length ? <View style={[styles.line, { backgroundColor: colors.border }]} /> : null}
                  {result.places.map(place => (
                    <View key={place.id} style={styles.place}>
                      <Text style={[styles.placeName, { color: colors.textSecondary }]} numberOfLines={1}>{place.location?.full_name ?? place.location?.name}</Text>
                      <Text style={[styles.placeQty, { color: colors.text }]}>{`${formatQuantity(place.quantity, lang)} ${uom}`.trim()}</Text>
                    </View>
                  ))}
                </Card>
                <View style={styles.buttons}>
                  <View style={styles.flex}><Button label={t('scan.openProduct')} variant="outline" onPress={() => router.push(`/product/${product.id}`)} /></View>
                  {access.stock_count && result.places.length ? (
                    <View style={styles.flex}>
                      <Button
                        label={t('scan.countIt')}
                        onPress={() => router.push(result.places.length === 1
                          ? `/count/${result.places[0].id}?product=${product.id}&uom=${encodeURIComponent(uom)}`
                          : `/product/${product.id}`)}
                      />
                    </View>
                  ) : null}
                </View>
              </>
            ) : (
              <Notice tone={result.error ? 'danger' : 'warning'} message={result.error ? errorText(t, result.error) : t('scan.notFound', { code: result.code })} />
            )}
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const CORNER = 30;
const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { flex: 1, padding: Spacing.lg, gap: Spacing.lg },
  camera: { height: 320, borderRadius: 22, overflow: 'hidden', backgroundColor: '#121C1D' },
  ask: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  askText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  frame: { position: 'absolute', left: '50%', top: '50%', width: 230, height: 140, marginLeft: -115, marginTop: -70 },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: '#FFFFFF' },
  tl: { left: 0, top: 0, borderLeftWidth: 4, borderTopWidth: 4, borderTopLeftRadius: 12 },
  tr: { right: 0, top: 0, borderRightWidth: 4, borderTopWidth: 4, borderTopRightRadius: 12 },
  bl: { left: 0, bottom: 0, borderLeftWidth: 4, borderBottomWidth: 4, borderBottomLeftRadius: 12 },
  br: { right: 0, bottom: 0, borderRightWidth: 4, borderBottomWidth: 4, borderBottomRightRadius: 12 },
  top: { position: 'absolute', left: 14, right: 14, top: 12, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  tip: { position: 'absolute', left: 0, right: 0, bottom: 16, textAlign: 'center', color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  result: { gap: Spacing.sm },
  heading: { fontSize: 15, fontWeight: '800' },
  card: { gap: Spacing.sm },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1 },
  name: { fontSize: 16, fontWeight: '800' },
  code: { fontSize: 12.5, marginTop: 2 },
  ok: { width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  line: { height: StyleSheet.hairlineWidth },
  place: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  placeName: { fontSize: 13, flex: 1 },
  placeQty: { fontSize: 13.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  buttons: { flexDirection: 'row', gap: Spacing.sm },
});
