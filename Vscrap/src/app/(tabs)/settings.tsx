import React, { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { Screen } from '@/components/Screen';
import { StatStrip } from '@/components/StatStrip';
import { ThemeToggle } from '@/components/ThemeToggle';
import { TopAppBar } from '@/components/TopAppBar';
import { useSettingsStore } from '@/store/settingsStore';
import { useConnectionStore } from '@/store/connectionStore';
import { resolveDefaultApiBaseUrl } from '@/services/apiConfig';
import { palette, type } from '@/theme';
import { haptics } from '@/utils/haptics';
import { useTheme } from '@/context/ThemeContext';

const APP_ICON = require('../../../assets/images/icon.png');

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type ThemeMode = 'light' | 'dark' | 'system';

const QUALITY_OPTIONS: {
  value: 'Highest Available (Source)' | 'Balanced 1080p (Fast)';
  title: string;
  description: string;
  tag: string;
}[] = [
  {
    value: 'Highest Available (Source)',
    title: 'Highest available',
    description: 'Keep the best source resolution the link offers, up to 4K.',
    tag: 'BEST',
  },
  {
    value: 'Balanced 1080p (Fast)',
    title: 'Data saver',
    description: 'Cap transfers at 720p for quicker downloads and smaller files.',
    tag: 'FAST',
  },
];

const THEME_OPTIONS: { value: ThemeMode; label: string; hint: string }[] = [
  { value: 'light', label: 'Light', hint: 'Sand' },
  { value: 'dark', label: 'Dark', hint: 'Charcoal' },
  { value: 'system', label: 'System', hint: 'OS sync' },
];

const appVersion = Constants.expoConfig?.version ?? '1.0.0';
const sdkVersion = Constants.expoConfig?.sdkVersion ?? '58';
const hostLabel =
  Platform.OS === 'android'
    ? `Android ${Platform.Version}`
    : Platform.OS === 'ios'
      ? `iOS ${Platform.Version}`
      : 'Web preview';
const deepLinkScheme = Array.isArray(Constants.expoConfig?.scheme)
  ? Constants.expoConfig?.scheme[0]
  : (Constants.expoConfig?.scheme ?? 'vscrap');

function SquareSwitch({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  const { themeColors } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      className="h-[26px] w-[46px] justify-center border p-[3px] active:opacity-70"
      style={{ borderColor: value ? themeColors.primary : themeColors.borderLight, backgroundColor: value ? themeColors.primary : themeColors.surface }}>
      <View
        className="h-[18px] w-[18px]"
        style={{ backgroundColor: value ? themeColors.primaryText : themeColors.textDim, marginLeft: value ? 20 : 0 }}
      />
    </Pressable>
  );
}

function SectionHeading({
  icon,
  title,
  meta,
}: {
  icon: IconName;
  title: string;
  meta?: string;
}) {
  const { themeColors } = useTheme();
  return (
    <View className="flex-row items-center justify-between gap-3">
      <View className="flex-row items-center gap-2">
        <View className="h-[26px] w-[26px] items-center justify-center" style={{ backgroundColor: themeColors.primarySoft }}>
          <Ionicons name={icon} size={14} color={themeColors.primary} />
        </View>
        <Text className="text-base" style={[type.h2, { color: themeColors.text }]}>{title}</Text>
      </View>
      {meta ? (
        <Text className="text-[10px] uppercase tracking-wider" style={[type.micro, { color: themeColors.textMuted }]}>{meta}</Text>
      ) : null}
    </View>
  );
}

export default function SettingsRoute() {
  const autoSaveToGallery = useSettingsStore((state) => state.autoSaveToGallery);
  const setAutoSaveToGallery = useSettingsStore((state) => state.setAutoSaveToGallery);
  const wifiOnly = useSettingsStore((state) => state.wifiOnly);
  const setWifiOnly = useSettingsStore((state) => state.setWifiOnly);
  const qualityPref = useSettingsStore((state) => state.qualityPref);
  const setQualityPref = useSettingsStore((state) => state.setQualityPref);
  const concurrency = useSettingsStore((state) => state.concurrency);
  const setConcurrency = useSettingsStore((state) => state.setConcurrency);
  const themeMode = useSettingsStore((state) => state.themeMode);
  const setThemeMode = useSettingsStore((state) => state.setThemeMode);

  const backendUrl = useSettingsStore((state) => state.backendUrl);
  const setBackendUrl = useSettingsStore((state) => state.setBackendUrl);
  const allowedHosts = useSettingsStore((state) => state.allowedHosts);
  const addAllowedHost = useSettingsStore((state) => state.addAllowedHost);
  const removeAllowedHost = useSettingsStore((state) => state.removeAllowedHost);

  const connectionStatus = useConnectionStore((state) => state.status);
  const latencyMs = useConnectionStore((state) => state.latencyMs);
  const checkConnection = useConnectionStore((state) => state.check);
  const connectionError = useConnectionStore((state) => state.error);

  const [inputUrl, setInputUrl] = useState(backendUrl || '');
  const [newHost, setNewHost] = useState('');
  const [testingConnection, setTestingConnection] = useState(false);

  const { themeColors } = useTheme();

  const themeLabel = themeMode === 'system' ? 'System' : themeMode === 'light' ? 'Light' : 'Dark';

  const cycleTheme = () => {
    const order: ThemeMode[] = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    haptics.tap();
    setThemeMode(next);
  };

  const adjustConcurrency = (delta: number) => {
    haptics.tap();
    setConcurrency(Math.max(1, Math.min(6, concurrency + delta)));
  };

  const themePreviewBg = (mode: ThemeMode) => {
    if (mode === 'light') return palette.sandPaper;
    if (mode === 'dark') return palette.charcoal;
    return palette.sand;
  };

  const handleSaveAndTestBackend = async () => {
    const trimmed = inputUrl.trim();
    haptics.tap();
    setBackendUrl(trimmed);
    setTestingConnection(true);
    try {
      await checkConnection({ force: true });
      haptics.success();
      Alert.alert(
        'Backend Updated',
        trimmed ? 'Connection test complete.' : 'Backend URL cleared (local offline mode).'
      );
    } catch {
      haptics.error();
    } finally {
      setTestingConnection(false);
    }
  };

  const handleResetBackend = () => {
    const defaultUrl = resolveDefaultApiBaseUrl();
    haptics.tap();
    setInputUrl(defaultUrl);
    setBackendUrl(defaultUrl);
    void checkConnection({ force: true });
  };

  const handleAddHost = () => {
    const trimmed = newHost.trim();
    if (!trimmed) return;
    haptics.tap();
    addAllowedHost(trimmed);
    setNewHost('');
  };

  return (
    <Screen>
      <TopAppBar
        title="Settings"
        subtitle="Downloads, storage & appearance"
        imageSource={APP_ICON}
        rightAction={<ThemeToggle />}
      />

      <ScrollView
        contentContainerClassName="gap-5 px-4 pb-14 pt-3"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never">
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-row items-center gap-2">
            <View className="h-[7px] w-[7px] rounded-full" style={{ backgroundColor: themeColors.primary }} />
            <Text className="text-[13px]" style={[type.bodyStrong, { color: themeColors.text }]}>
              Preferences save automatically
            </Text>
          </View>
          <Text className="text-xs" style={[type.small, { color: themeColors.textMuted }]}>v{appVersion}</Text>
        </View>

        <StatStrip
          items={[
            { label: 'Theme', value: themeLabel, tone: 'primary' },
            {
              label: 'Gallery',
              value: autoSaveToGallery ? 'Auto' : 'Manual',
              tone: autoSaveToGallery ? 'success' : 'default',
            },
            {
              label: 'Network',
              value: wifiOnly ? 'Wi-Fi' : 'Any',
              tone: wifiOnly ? 'primary' : 'default',
            },
            { label: 'Parallel', value: concurrency },
          ]}
        />

        {/* BACKEND SERVER */}
        <View className="gap-3">
          <SectionHeading icon="server-outline" title="Backend Server" meta="Companion API" />

          <View className="gap-3 border p-4" style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}>
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                <View
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor:
                      connectionStatus === 'online'
                        ? themeColors.success
                        : connectionStatus === 'checking'
                          ? themeColors.primary
                          : themeColors.danger,
                  }}
                />
                <Text className="text-[14px] font-semibold" style={[type.bodyStrong, { color: themeColors.text }]}>
                  {connectionStatus === 'online'
                    ? `Connected ${latencyMs !== null ? `(${latencyMs}ms)` : ''}`
                    : connectionStatus === 'checking'
                      ? 'Checking connection…'
                      : 'Offline / Disconnected'}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={handleResetBackend}
                className="px-2 py-1 active:opacity-70"
              >
                <Text className="text-xs" style={[type.small, { color: themeColors.primary }]}>
                  Reset Default
                </Text>
              </Pressable>
            </View>

            <Text className="text-[13px] leading-[18px]" style={[type.caption, { color: themeColors.textMuted }]}>
              VScrap connects to your self-hosted backend to analyze and transcode media. Enter your server URL below:
            </Text>

            <View
              className="min-h-11 flex-row items-center border px-3"
              style={{ backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.border }}
            >
              <TextInput
                value={inputUrl}
                onChangeText={setInputUrl}
                placeholder="https://your-backend.example.com"
                placeholderTextColor={themeColors.textDim}
                className="min-w-0 flex-1 py-2 text-[14px]"
                style={{ color: themeColors.text }}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                selectionColor={themeColors.primary}
              />
              {inputUrl.length > 0 && (
                <Pressable
                  accessibilityLabel="Clear backend URL"
                  hitSlop={8}
                  onPress={() => setInputUrl('')}
                  className="p-1 active:opacity-70"
                >
                  <Ionicons name="close-circle" size={16} color={themeColors.textDim} />
                </Pressable>
              )}
            </View>

            {connectionError && connectionStatus === 'offline' ? (
              <Text className="text-xs" style={{ color: themeColors.dangerLight }}>
                {connectionError}
              </Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={() => void handleSaveAndTestBackend()}
              disabled={testingConnection}
              className="min-h-10 flex-row items-center justify-center gap-2 border px-4 py-2 active:opacity-70"
              style={{ backgroundColor: themeColors.primary, borderColor: themeColors.primary, opacity: testingConnection ? 0.7 : 1 }}
            >
              <Ionicons name="refresh-outline" size={15} color={themeColors.primaryText} />
              <Text className="text-xs font-bold" style={{ color: themeColors.primaryText }}>
                {testingConnection ? 'Testing Connection…' : 'Save & Test Connection'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* ALLOWED HOSTS / DOMAINS */}
        <View className="gap-3">
          <SectionHeading icon="shield-checkmark-outline" title="Allowed Domains" meta="Self-hosted allowlist" />

          <View className="gap-3 border p-4" style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}>
            <Text className="text-[13px] leading-[18px]" style={[type.caption, { color: themeColors.textMuted }]}>
              Direct HTTPS files (.mp4, .mp3, etc.) are always supported. Add your self-hosted server domains (e.g. Nextcloud, personal NAS) here:
            </Text>

            <View className="flex-row flex-wrap gap-2">
              {allowedHosts.map((host) => (
                <View
                  key={host}
                  className="flex-row items-center gap-1.5 border px-2.5 py-1"
                  style={{ backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.border }}
                >
                  <Ionicons name="globe-outline" size={12} color={themeColors.primary} />
                  <Text className="text-xs font-semibold" style={{ color: themeColors.text }}>
                    {host}
                  </Text>
                  <Pressable
                    hitSlop={8}
                    accessibilityLabel={`Remove host ${host}`}
                    onPress={() => {
                      haptics.tap();
                      removeAllowedHost(host);
                    }}
                    className="ml-1 active:opacity-70"
                  >
                    <Ionicons name="close" size={13} color={themeColors.textDim} />
                  </Pressable>
                </View>
              ))}
            </View>

            <View className="flex-row items-center gap-2">
              <View
                className="min-h-10 min-w-0 flex-1 flex-row items-center border px-3"
                style={{ backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.border }}
              >
                <TextInput
                  value={newHost}
                  onChangeText={setNewHost}
                  placeholder="media.yourserver.com"
                  placeholderTextColor={themeColors.textDim}
                  className="min-w-0 flex-1 py-1 text-[13px]"
                  style={{ color: themeColors.text }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  onSubmitEditing={handleAddHost}
                  selectionColor={themeColors.primary}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={handleAddHost}
                className="min-h-10 items-center justify-center border px-3 active:opacity-70"
                style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}
              >
                <Text className="text-xs font-bold" style={{ color: themeColors.text }}>
                  Add Host
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* DOWNLOADS */}
        <View className="gap-3">
          <SectionHeading icon="arrow-down-circle-outline" title="Downloads" meta="Engine behavior" />

          <View className="border-t" style={{ borderTopColor: themeColors.border }}>
            <View className="flex-row items-center justify-between gap-3 py-3">
              <View className="h-8 w-8 items-center justify-center border" style={{ borderColor: themeColors.border }}>
                <Ionicons name="images-outline" size={15} color={themeColors.textMuted} />
              </View>
              <View className="min-w-0 flex-1 gap-1">
                <Text className="text-[15px]" style={[type.bodyStrong, { color: themeColors.text }]}>
                  Auto-save to Gallery
                </Text>
                <Text className="text-[13px] leading-[18px]" style={[type.caption, { color: themeColors.textMuted }]}>
                  Register finished media in Android MediaStore right away.
                </Text>
              </View>
              <SquareSwitch
                label="Auto-save to Gallery"
                value={autoSaveToGallery}
                onChange={(next) => {
                  haptics.tap();
                  setAutoSaveToGallery(next);
                }}
              />
            </View>

            <View className="h-px" style={{ backgroundColor: themeColors.border }} />

            <View className="flex-row items-center justify-between gap-3 py-3">
              <View className="h-8 w-8 items-center justify-center border" style={{ borderColor: themeColors.border }}>
                <Ionicons name="wifi-outline" size={15} color={themeColors.textMuted} />
              </View>
              <View className="min-w-0 flex-1 gap-1">
                <Text className="text-[15px]" style={[type.bodyStrong, { color: themeColors.text }]}>
                  Download on Wi-Fi only
                </Text>
                <Text className="text-[13px] leading-[18px]" style={[type.caption, { color: themeColors.textMuted }]}>
                  Keep large transfers off cellular data whenever possible.
                </Text>
              </View>
              <SquareSwitch
                label="Download on Wi-Fi only"
                value={wifiOnly}
                onChange={(next) => {
                  haptics.tap();
                  setWifiOnly(next);
                }}
              />
            </View>
          </View>
        </View>

        {/* QUALITY */}
        <View className="gap-3">
          <SectionHeading icon="speedometer-outline" title="Quality" meta="Default profile" />

          <View className="gap-2">
            {QUALITY_OPTIONS.map((option) => {
              const active = qualityPref === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    haptics.tap();
                    setQualityPref(option.value);
                  }}
                  className="min-h-[76px] flex-row items-center gap-3 border p-3 active:opacity-80"
                  style={{ borderColor: active ? themeColors.primary : themeColors.border, backgroundColor: active ? themeColors.primarySoft : themeColors.surface }}>
                  <View
                    className="h-5 w-5 shrink-0 items-center justify-center border"
                    style={{ borderColor: active ? themeColors.primary : themeColors.borderLight }}>
                    {active ? (
                      <View className="h-2.5 w-2.5" style={{ backgroundColor: themeColors.primary }} />
                    ) : null}
                  </View>

                  <View className="min-w-0 flex-1 gap-1">
                    <View className="flex-row flex-wrap items-center gap-2">
                      <Text className="shrink text-[15px] font-semibold" style={[type.bodyStrong, { color: themeColors.text }]}>
                        {option.title}
                      </Text>
                      <View
                        className="border px-1 py-px"
                        style={{ borderColor: active ? themeColors.primary : themeColors.border, backgroundColor: active ? themeColors.primary : themeColors.surfaceAlt }}>
                        <Text
                          className="text-[9px] font-bold tracking-wide"
                          style={{ color: active ? themeColors.primaryText : themeColors.textMuted }}>
                          {option.tag}
                        </Text>
                      </View>
                    </View>
                    <Text className="text-[13px] leading-[18px]" style={[type.caption, { color: themeColors.textMuted }]}>
                      {option.description}
                    </Text>
                  </View>

                  <Ionicons
                    name={active ? 'checkmark' : 'ellipse-outline'}
                    size={16}
                    color={active ? themeColors.primary : themeColors.textDim}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* CONCURRENCY */}
        <View className="gap-3">
          <SectionHeading icon="git-network-outline" title="Parallel transfers" meta="1–6 at once" />

          <View className="gap-3 border p-4" style={{ borderColor: themeColors.border, backgroundColor: themeColors.surface }}>
            <View className="gap-1">
              <Text className="text-[15px] font-semibold" style={[type.bodyStrong, { color: themeColors.text }]}>
                Simultaneous downloads
              </Text>
              <Text className="text-[13px] leading-[18px]" style={[type.caption, { color: themeColors.textMuted }]}>
                New links wait in the queue once this limit is reached.
              </Text>
            </View>

            <View className="self-start flex-row items-stretch">
              <Pressable
                accessibilityLabel="Decrease simultaneous downloads"
                onPress={() => adjustConcurrency(-1)}
                disabled={concurrency <= 1}
                className="h-10 w-11 items-center justify-center border active:opacity-70"
                style={{ borderColor: themeColors.border, backgroundColor: themeColors.surface, opacity: concurrency <= 1 ? 0.4 : 1 }}>
                <Ionicons name="remove" size={16} color={themeColors.text} />
              </Pressable>

              <View className="h-10 min-w-[52px] items-center justify-center border-y" style={{ borderColor: themeColors.border }}>
                <Text className="text-xl" style={[type.h2, { color: themeColors.text }]}>
                  {concurrency}
                </Text>
              </View>

              <Pressable
                accessibilityLabel="Increase simultaneous downloads"
                onPress={() => adjustConcurrency(1)}
                disabled={concurrency >= 6}
                className="h-10 w-11 items-center justify-center border active:opacity-70"
                style={{ borderColor: themeColors.border, backgroundColor: themeColors.surface, opacity: concurrency >= 6 ? 0.4 : 1 }}>
                <Ionicons name="add" size={16} color={themeColors.text} />
              </Pressable>
            </View>
          </View>

          <View className="flex-row gap-1.5">
            {Array.from({ length: 6 }).map((_, index) => (
              <View
                key={index}
                className="h-1.5 flex-1 border"
                style={{ backgroundColor: index < concurrency ? themeColors.primary : themeColors.surfaceAlt, borderColor: themeColors.border }}
              />
            ))}
          </View>
        </View>

        {/* APPEARANCE */}
        <View className="gap-3">
          <SectionHeading icon="color-palette-outline" title="Appearance" meta="Theme" />

          <View className="flex-row border" style={{ borderColor: themeColors.border }}>
            {THEME_OPTIONS.map((option) => {
              const active = themeMode === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    haptics.tap();
                    setThemeMode(option.value);
                  }}
                  className="min-h-[94px] min-w-0 flex-1 gap-1.5 border p-2 active:opacity-80"
                  style={{ borderColor: active ? themeColors.primary : themeColors.border, backgroundColor: active ? themeColors.primarySoft : themeColors.surface }}>
                  <View
                    className="h-10 justify-end gap-1 p-1.5"
                    style={{ backgroundColor: themePreviewBg(option.value) }}>
                    <View className="h-1.5 w-3/4" style={{ backgroundColor: palette.electricBlue }} />
                    <View
                      className="h-1.5 w-[46%]"
                      style={{ backgroundColor: option.value === 'dark' ? palette.sand : '#8A8070' }}
                    />
                    {active ? (
                      <View className="absolute right-1 top-1 h-4 w-4 items-center justify-center" style={{ backgroundColor: themeColors.primary }}>
                        <Ionicons name="checkmark" size={10} color={themeColors.primaryText} />
                      </View>
                    ) : null}
                  </View>
                  <Text className="mt-px text-[13px] font-semibold" style={[type.bodyStrong, { color: themeColors.text }]}>
                    {option.label}
                  </Text>
                  <Text className="text-[10px]" style={[type.micro, { color: themeColors.textMuted }]}>
                    {option.hint}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={cycleTheme}
            className="min-h-11 flex-row items-center gap-2 border px-3 active:opacity-70"
            style={{ borderColor: themeColors.border, backgroundColor: themeColors.surface }}>
            <Ionicons name="contrast-outline" size={14} color={themeColors.primary} />
            <Text className="flex-1 text-[13px] font-semibold" style={[type.bodyStrong, { color: themeColors.text }]}>
              Quick cycle theme
            </Text>
            <Text className="text-xs font-bold uppercase" style={[type.small, { color: themeColors.primary }]}>
              {themeLabel}
            </Text>
          </Pressable>
        </View>

        {/* ABOUT */}
        <View className="gap-3">
          <SectionHeading icon="information-circle-outline" title="About" meta="VScrap" />

          <View className="gap-3 border p-3" style={{ borderColor: themeColors.border, backgroundColor: themeColors.surface }}>
            <View className="flex-row items-center justify-between gap-3">
              <View>
                <Text className="text-[15px] font-semibold" style={[type.bodyStrong, { color: themeColors.text }]}>
                  VScrap for Android
                </Text>
                <Text className="mt-px text-[13px]" style={[type.caption, { color: themeColors.textMuted }]}>
                  Version {appVersion}
                </Text>
              </View>
              <View className="px-1.5 py-0.5" style={{ backgroundColor: themeColors.surfaceAlt }}>
                <Text className="text-[10px] font-bold tracking-wide" style={[type.micro, { color: themeColors.textMuted }]}>STABLE</Text>
              </View>
            </View>

            <View className="border" style={{ borderColor: themeColors.border }}>
              <View className="flex-row items-center justify-between gap-3 px-3 py-2.5">
                <Text className="text-xs" style={[type.small, { color: themeColors.textMuted }]}>Engine</Text>
                <Text className="shrink text-right text-xs font-semibold" style={[type.small, { color: themeColors.text }]}>
                  Expo SDK {sdkVersion}
                </Text>
              </View>
              <View className="flex-row items-center justify-between gap-3 px-3 py-2.5">
                <Text className="text-xs" style={[type.small, { color: themeColors.textMuted }]}>Host</Text>
                <Text className="shrink text-right text-xs font-semibold" style={[type.small, { color: themeColors.text }]}>{hostLabel}</Text>
              </View>
              <View className="flex-row items-center justify-between gap-3 px-3 py-2.5">
                <Text className="text-xs" style={[type.small, { color: themeColors.textMuted }]}>Deep link</Text>
                <Text className="min-w-0 flex-1 text-right text-xs font-semibold" numberOfLines={1} style={[type.small, { color: themeColors.primary }]}>
                  {deepLinkScheme}://download?url=
                </Text>
              </View>
            </View>

            <View className="border-t" style={{ borderTopColor: themeColors.border }}>
              <Pressable
                className="min-h-11 flex-row items-center justify-between border-b py-2.5 active:opacity-70"
                style={{ borderBottomColor: themeColors.borderSubtle }}
                onPress={() =>
                  void WebBrowser.openBrowserAsync(
                    'https://github.com/RuthlessG-CYBER/vscrap/blob/main/PRIVACY.md'
                  )
                }>
                <Text className="text-[14px] font-semibold" style={[type.bodyStrong, { color: themeColors.text }]}>Privacy Policy</Text>
                <Ionicons name="open-outline" size={14} color={themeColors.textMuted} />
              </Pressable>

              <Pressable
                className="min-h-11 flex-row items-center justify-between border-b py-2.5 active:opacity-70"
                style={{ borderBottomColor: themeColors.borderSubtle }}
                onPress={() =>
                  Alert.alert(
                    'Proxy Security Audit',
                    'SSRF protection, domain whitelisting, and strict HTTPS certificates are enforced by the companion backend.'
                  )
                }>
                <Text className="text-[14px] font-semibold" style={[type.bodyStrong, { color: themeColors.text }]}>
                  Proxy Security Audit
                </Text>
                <Ionicons name="chevron-forward" size={14} color={themeColors.textMuted} />
              </Pressable>

              <Pressable
                className="min-h-11 flex-row items-center justify-between border-b py-2.5 active:opacity-70"
                style={{ borderBottomColor: themeColors.borderSubtle }}
                onPress={() =>
                  void WebBrowser.openBrowserAsync(
                    'https://github.com/RuthlessG-CYBER/vscrap/blob/main/TERMS.md'
                  )
                }>
                <Text className="text-[14px] font-semibold" style={[type.bodyStrong, { color: themeColors.text }]}>
                  Content &amp; Copyright Rights
                </Text>
                <Ionicons name="open-outline" size={14} color={themeColors.textMuted} />
              </Pressable>

              <Pressable
                className="min-h-11 flex-row items-center justify-between border-b py-2.5 active:opacity-70"
                style={{ borderBottomColor: themeColors.borderSubtle }}
                onPress={() =>
                  void WebBrowser.openBrowserAsync(
                    'https://github.com/RuthlessG-CYBER/vscrap/issues'
                  )
                }>
                <Text className="text-[14px] font-semibold" style={[type.bodyStrong, { color: themeColors.text }]}>
                  Support &amp; Issue Tracker
                </Text>
                <Ionicons name="open-outline" size={14} color={themeColors.textMuted} />
              </Pressable>
            </View>

            <Text className="text-center text-[13px] leading-[18px]" style={[type.caption, { color: themeColors.textMuted }]}>
              Local-first media downloader. Cache only what you have the right to keep.
            </Text>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}
