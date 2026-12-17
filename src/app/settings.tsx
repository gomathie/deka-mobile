import { useState, type ComponentProps } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';

import { Avatar } from '@/components/avatar';
import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { Ionicons } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { SectionHeader } from '@/components/section-header';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Radius, Spacing } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { apiConfig, isMockMode } from '@/lib/api-client';
import { erpService } from '@/lib/erp-service';

const ENDPOINTS = [
  'GET /me',
  'GET /dashboard',
  'GET /inventory',
  'GET /orders',
  'GET /invoices',
  'GET /customers',
  'GET /hr/employees',
  'GET /projects',
  'GET /reports/summary',
];

export default function SettingsScreen() {
  const { colors, isDark } = useTheme();
  const { data: profile, loading, refreshing, error, refresh, reload } = useAsyncData(
    erpService.getProfile,
  );
  const [baseUrl, setBaseUrl] = useState(apiConfig.baseUrl);
  const [useMock, setUseMock] = useState(apiConfig.useMock);
  const [savedMessage, setSavedMessage] = useState('');
  const [notifications, setNotifications] = useState(true);

  if (loading && !profile) {
    return (
      <Screen>
        <LoadingView label="Loading settings…" />
      </Screen>
    );
  }

  if (error && !profile) {
    return (
      <Screen>
        <ErrorView message={error} onRetry={reload} />
      </Screen>
    );
  }

  if (!profile) return null;

  const effectiveMock = useMock || !baseUrl.trim();

  const handleSaveConnection = () => {
    apiConfig.baseUrl = baseUrl.trim().replace(/\/+$/, '');
    apiConfig.useMock = useMock;
    setBaseUrl(apiConfig.baseUrl);
    setSavedMessage(isMockMode() ? 'Saved — app will use mock data.' : 'Saved — app will use the live API.');
  };

  const handleSignOut = () => {
    Alert.alert('Sign out', 'Authentication will be connected to your ERP API once it is wired up.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'OK' },
    ]);
  };

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title="Settings" subtitle="Account & app" onBack={() => router.back()} />

      <Card style={styles.profileCard}>
        <View style={styles.profileTop}>
          <Avatar initials={profile.initials} size={56} />
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: colors.text }]}>{profile.name}</Text>
            <Text style={[styles.profileRole, { color: colors.textSecondary }]}>
              {profile.role}
            </Text>
            <Badge label={profile.department} tone="primary" />
          </View>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <InfoRow icon="mail-outline" label="Email" value={profile.email} />
        <InfoRow icon="call-outline" label="Phone" value={profile.phone} />
        <InfoRow icon="location-outline" label="Location" value={profile.location} />
      </Card>

      <SectionHeader title="ERP Connection" />
      <Card style={styles.connectionCard}>
        <View style={styles.rowBetween}>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Current data source</Text>
          <Badge
            label={effectiveMock ? 'Mock data' : 'Live API'}
            tone={effectiveMock ? 'warning' : 'success'}
            size="md"
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>API base URL</Text>
          <TextInput
            value={baseUrl}
            onChangeText={(text) => {
              setBaseUrl(text);
              setSavedMessage('');
            }}
            placeholder="https://api.your-erp.com/v1"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={[
              styles.input,
              { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
          />
        </View>

        <View style={styles.rowBetween}>
          <View style={styles.switchText}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>Use mock data</Text>
            <Text style={[styles.switchHint, { color: colors.textSecondary }]}>
              Preview all screens without a backend
            </Text>
          </View>
          <Switch
            value={useMock}
            onValueChange={(value) => {
              setUseMock(value);
              setSavedMessage('');
            }}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#FFFFFF"
          />
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={handleSaveConnection}
          style={({ pressed }) => [
            styles.saveButton,
            { backgroundColor: colors.primary },
            pressed && styles.pressed,
          ]}>
          <Text style={styles.saveButtonLabel}>Save connection</Text>
        </Pressable>

        {savedMessage ? (
          <Text style={[styles.savedMessage, { color: colors.success }]}>{savedMessage}</Text>
        ) : null}

        <Text style={[styles.helperText, { color: colors.textSecondary }]}>
          Default connection is read from EXPO_PUBLIC_API_URL and EXPO_PUBLIC_USE_MOCK in your
          environment.
        </Text>
      </Card>

      <SectionHeader title="Expected API endpoints" />
      <Card style={styles.endpointCard}>
        {ENDPOINTS.map((endpoint, index) => (
          <View key={endpoint}>
            {index > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
            <Text style={[styles.endpointText, { color: colors.textSecondary }]}>{endpoint}</Text>
          </View>
        ))}
      </Card>

      <SectionHeader title="Preferences" />
      <Card style={styles.preferencesCard}>
        <View style={styles.rowBetween}>
          <View style={styles.prefRow}>
            <Ionicons name="moon-outline" size={18} color={colors.textSecondary} />
            <Text style={[styles.prefLabel, { color: colors.text }]}>Appearance</Text>
          </View>
          <Text style={[styles.prefValue, { color: colors.textSecondary }]}>
            {isDark ? 'Dark' : 'Light'} · System
          </Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.rowBetween}>
          <View style={styles.prefRow}>
            <Ionicons name="notifications-outline" size={18} color={colors.textSecondary} />
            <Text style={[styles.prefLabel, { color: colors.text }]}>Notifications</Text>
          </View>
          <Switch
            value={notifications}
            onValueChange={setNotifications}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#FFFFFF"
          />
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.rowBetween}>
          <View style={styles.prefRow}>
            <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
            <Text style={[styles.prefLabel, { color: colors.text }]}>App version</Text>
          </View>
          <Text style={[styles.prefValue, { color: colors.textSecondary }]}>1.0.0</Text>
        </View>
      </Card>

      <Pressable
        accessibilityRole="button"
        onPress={handleSignOut}
        style={({ pressed }) => [
          styles.signOutButton,
          { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
          pressed && styles.pressed,
        ]}>
        <Ionicons name="log-out-outline" size={18} color={colors.danger} />
        <Text style={[styles.signOutLabel, { color: colors.danger }]}>Sign out</Text>
      </Pressable>
    </Screen>
  );
}

interface InfoRowProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
}

function InfoRow({ icon, label, value }: InfoRowProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.rowBetween}>
      <View style={styles.prefRow}>
        <Ionicons name={icon} size={16} color={colors.textSecondary} />
        <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
      </View>
      <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    gap: Spacing.md,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  profileInfo: {
    flex: 1,
    gap: 4,
    alignItems: 'flex-start',
  },
  profileName: {
    fontSize: 18,
    fontWeight: '700',
  },
  profileRole: {
    fontSize: 13,
    fontWeight: '500',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  connectionCard: {
    gap: Spacing.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    height: 42,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.md,
    fontSize: 13,
    fontWeight: '500',
  },
  switchText: {
    flex: 1,
    gap: 2,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  switchHint: {
    fontSize: 11,
  },
  saveButton: {
    height: 42,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  savedMessage: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  helperText: {
    fontSize: 11,
    lineHeight: 16,
  },
  endpointCard: {
    paddingVertical: Spacing.sm,
    gap: 0,
  },
  endpointText: {
    fontSize: 12,
    fontWeight: '500',
    paddingVertical: Spacing.sm,
  },
  preferencesCard: {
    gap: Spacing.md,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexShrink: 1,
  },
  prefLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  prefValue: {
    fontSize: 12,
    fontWeight: '500',
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 46,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  signOutLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
});
