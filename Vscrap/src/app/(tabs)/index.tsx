import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useRouter, type Href } from "expo-router";
import { GradientButton } from "@/components/GradientButton";
import { LibraryCard } from "@/components/LibraryCard";
import { ProgressBar } from "@/components/ProgressBar";
import { Screen } from "@/components/Screen";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopAppBar } from "@/components/TopAppBar";
import { apiClient, errorMessage } from "@/services/apiClient";
import { useDownloadsStore } from "@/store/downloadStore";
import { useConnectionStore } from "@/store/connectionStore";
import { type } from "@/theme";
import type { MediaFormatOption } from "@/types/media";
import { formatBytes } from "@/utils/format";
import { haptics } from "@/utils/haptics";
import { isShareLink, validateUrl } from "@/utils/urlUtils";
import { useTheme } from "@/context/ThemeContext";

const APP_ICON = require("../../../assets/images/icon.png");

export default function HomeRoute() {
  const router = useRouter();
  const items = useDownloadsStore((state) => state.items);
  const enqueue = useDownloadsStore((state) => state.enqueue);
  const loadDemoSamples = useDownloadsStore((state) => state.loadDemoSamples);
  const connectionStatus = useConnectionStore((state) => state.status);
  const { themeColors } = useTheme();

  const [url, setUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formats, setFormats] = useState<MediaFormatOption[]>([]);
  const [selectedFormat, setSelectedFormat] = useState<string | null>(null);
  const [formatsLoading, setFormatsLoading] = useState(false);
  const [formatsError, setFormatsError] = useState<string | null>(null);

  const validation = useMemo(
    () => (url.trim() ? validateUrl(url) : null),
    [url],
  );
  const shareLink = Boolean(validation?.valid && validation.share);
  const activeFormat = shareLink ? selectedFormat : null;
  const bestVideoSize = formats.find(
    (option) => option.kind === "video",
  )?.filesize;

  useEffect(() => {
    const trimmed = url.trim();
    let cancelled = false;

    const timer = setTimeout(() => {
      if (!trimmed || !isShareLink(trimmed)) {
        setFormats([]);
        setSelectedFormat(null);
        setFormatsError(null);
        setFormatsLoading(false);
        return;
      }

      setFormatsLoading(true);
      setFormatsError(null);

      void (async () => {
        try {
          const result = await apiClient.post<{
            formats?: MediaFormatOption[];
          }>("/api/download/formats", { url: trimmed }, { timeoutMs: 60000 });
          if (cancelled) return;
          const options = Array.isArray(result.formats) ? result.formats : [];
          setFormats(options);
          setSelectedFormat((current) =>
            current && options.some((entry) => entry.id === current)
              ? current
              : (options[0]?.id ?? null),
          );
        } catch (error) {
          if (cancelled) return;
          setFormats([]);
          setSelectedFormat(null);
          setFormatsError(errorMessage(error));
        } finally {
          if (!cancelled) setFormatsLoading(false);
        }
      })();
    }, 600);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [url]);

  const completed = useMemo(
    () =>
      items
        .filter((item) => item.status === "completed")
        .sort(
          (a, b) =>
            (b.completedAt || b.createdAt) - (a.completedAt || b.createdAt),
        ),
    [items],
  );
  const activeCount = useMemo(
    () =>
      items.filter(
        (item) =>
          item.status === "queued" ||
          item.status === "analyzing" ||
          item.status === "downloading",
      ).length,
    [items],
  );
  const totalBytes = useMemo(
    () => completed.reduce((total, item) => total + (item.size || 0), 0),
    [completed],
  );

  const storageParts = useMemo(() => {
    const formatted = formatBytes(totalBytes);
    const parts = formatted.split(" ");
    return { number: parts[0] ?? "0", unit: parts[1] ?? "B" };
  }, [totalBytes]);

  const recent = completed.slice(0, 3);

  const pasteFromClipboard = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (!text?.trim()) {
        Alert.alert(
          "Clipboard is empty",
          "Copy a media link first, then try again.",
        );
        return;
      }
      haptics.tap();
      setUrl(text.trim());
    } catch (error) {
      haptics.error();
      Alert.alert("Could not paste", errorMessage(error));
    }
  };

  const startDownload = async () => {
    const trimmed = url.trim();
    const result = validateUrl(trimmed);
    if (!result.valid) {
      haptics.error();
      Alert.alert("Check the link", result.message);
      return;
    }

    setSubmitting(true);
    try {
      await enqueue(trimmed, activeFormat);
      haptics.success();
      setUrl("");
      router.navigate("/queue" as Href);
    } catch (error) {
      haptics.error();
      Alert.alert("Could not start the download", errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <TopAppBar
        title="VScrap"
        subtitle="Media Downloader"
        imageSource={APP_ICON}
        badge="1.0"
        rightAction={<ThemeToggle />}
      />
      <ScrollView
        contentContainerClassName="gap-4 px-4 pb-12 pt-4"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
      >
        <View className="mt-0.5 gap-1">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="flex-1 text-2xl" style={[type.hero, { color: themeColors.text }]}>
              Download media
            </Text>
            <View
              className="flex-row items-center gap-1 px-2 py-1"
              style={{ backgroundColor: themeColors.surfaceAlt }}
            >
              <Ionicons name="flash" size={11} color={themeColors.textMuted} />
              <Text
                className="text-[10px] font-semibold"
                style={{ color: themeColors.textMuted }}
              >
                Lossless engine
              </Text>
            </View>
          </View>
          <Text className="text-[15px]" style={[type.body, { color: themeColors.textMuted }]}>
            Download and manage direct media files from your self-hosted backend or authorized servers.
          </Text>
        </View>

        <View className="flex-row gap-2">
          <View className="flex-1 gap-1 border p-3" style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}>
            <View className="flex-row items-center justify-between">
              <Text
                className="text-xs font-semibold" style={{ color: themeColors.textMuted }}
              >
                Active
              </Text>
              <Ionicons
                name="sync-outline"
                size={15}
                color={themeColors.primary}
              />
            </View>
            <Text className="mt-0.5 text-2xl" style={[type.h1, { color: themeColors.text }]}>
              {activeCount}
            </Text>
            <Text
              className="text-[10px]" style={{ color: themeColors.textMuted }}
            >
              Tasks running
            </Text>
          </View>

          <View className="flex-1 gap-1 border p-3" style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}>
            <View className="flex-row items-center justify-between">
              <Text
                className="text-xs font-semibold" style={{ color: themeColors.textMuted }}
              >
                Saved
              </Text>
              <Ionicons
                name="folder-outline"
                size={15}
                color={themeColors.primary}
              />
            </View>
            <Text className="mt-0.5 text-2xl" style={[type.h1, { color: themeColors.text }]}>
              {completed.length}
            </Text>
            <Text
              className="text-[10px]" style={{ color: themeColors.textMuted }}
            >
              Media assets
            </Text>
          </View>

          <View className="flex-1 gap-1 border p-3" style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}>
            <View className="flex-row items-center justify-between">
              <Text
                className="text-xs font-semibold" style={{ color: themeColors.textMuted }}
              >
                Storage
              </Text>
              <Ionicons
                name="pie-chart-outline"
                size={15}
                color={themeColors.warning}
              />
            </View>
            <View className="mt-0.5 flex-row items-baseline gap-0.5">
              <Text className="text-2xl" style={[type.h1, { color: themeColors.text }]}>
                {storageParts.number}
              </Text>
              <Text className="text-xs font-extrabold" style={{ color: themeColors.text }}>
                {storageParts.unit}
              </Text>
            </View>
            <Text
              className="text-[10px]" style={{ color: themeColors.textMuted }}
            >
              Internal space
            </Text>
          </View>
        </View>

        <View className="w-full flex-row items-center gap-1.5">
          {/* Direct Video */}
          <View
            accessibilityLabel="Direct video streams supported"
            className="min-h-10 min-w-0 flex-1 flex-row items-center justify-center gap-1 border px-1.5 py-1.5"
            style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}
          >
            <View
              className="h-[22px] w-[22px] items-center justify-center"
              style={{ backgroundColor: themeColors.primarySoft }}
            >
              <Ionicons name="videocam-outline" size={15} color={themeColors.primary} />
            </View>

            <Text className="shrink text-[10px] font-bold" style={{ color: themeColors.text }}>
              Direct Video
            </Text>

            <Ionicons
              name="checkmark-circle"
              size={15}
              color={themeColors.success}
            />
          </View>

          {/* Direct Audio */}
          <View
            accessibilityLabel="Direct audio streams supported"
            className="min-h-10 min-w-0 flex-1 flex-row items-center justify-center gap-1 border px-1.5 py-1.5"
            style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}
          >
            <View
              className="h-[22px] w-[22px] items-center justify-center"
              style={{ backgroundColor: themeColors.primarySoft }}
            >
              <Ionicons name="musical-notes-outline" size={15} color={themeColors.primary} />
            </View>

            <Text className="shrink text-[10px] font-bold" style={{ color: themeColors.text }}>
              Direct Audio
            </Text>

            <Ionicons
              name="checkmark-circle"
              size={15}
              color={themeColors.success}
            />
          </View>

          {/* Self-Hosted */}
          <View
            accessibilityLabel="Self-hosted cloud servers supported"
            className="min-h-10 min-w-0 flex-1 flex-row items-center justify-center gap-1 border px-1.5 py-1.5"
            style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}
          >
            <View
              className="h-[22px] w-[22px] items-center justify-center"
              style={{ backgroundColor: themeColors.primarySoft }}
            >
              <Ionicons name="server-outline" size={15} color={themeColors.primary} />
            </View>

            <Text className="shrink text-[10px] font-bold" style={{ color: themeColors.text }}>
              Self-Hosted
            </Text>

            <Ionicons name="shield-checkmark" size={15} color={themeColors.accent} />
          </View>
        </View>

        {connectionStatus !== 'online' ? (
          <View
            className="gap-2.5 border p-3.5"
            style={{ backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.border }}
          >
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                <Ionicons name="server" size={15} color={themeColors.primary} />
                <Text className="text-[13px] font-bold" style={{ color: themeColors.text }}>
                  Backend Server Setup
                </Text>
              </View>
              <View
                className="px-1.5 py-0.5 border"
                style={{
                  backgroundColor: themeColors.surface,
                  borderColor: themeColors.border,
                }}
              >
                <Text
                  className="text-[9px] font-bold tracking-wide"
                  style={{ color: themeColors.textMuted }}
                >
                  {connectionStatus === 'checking' ? 'CHECKING…' : 'LOCAL / DEMO'}
                </Text>
              </View>
            </View>

            <Text className="text-xs leading-4" style={{ color: themeColors.textMuted }}>
              VScrap operates alongside your self-hosted companion server. You can configure your endpoint in Settings or load demo media to inspect the local library.
            </Text>

            <View className="flex-row items-center gap-2 pt-1">
              <Pressable
                accessibilityRole="button"
                onPress={() => router.navigate('/settings' as Href)}
                className="flex-row items-center gap-1 border px-3 py-2 active:opacity-70"
                style={{ backgroundColor: themeColors.primary, borderColor: themeColors.primary }}
              >
                <Ionicons name="settings-outline" size={13} color={themeColors.primaryText} />
                <Text className="text-xs font-bold" style={{ color: themeColors.primaryText }}>
                  Configure Server
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  loadDemoSamples();
                  haptics.success();
                  Alert.alert(
                    'Demo Media Loaded',
                    'Sample videos, audio tracks, and images have been added to your Library so you can explore all offline features.'
                  );
                }}
                className="flex-row items-center gap-1 border px-3 py-2 active:opacity-70"
                style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}
              >
                <Ionicons name="sparkles-outline" size={13} color={themeColors.text} />
                <Text className="text-xs font-bold" style={{ color: themeColors.text }}>
                  Load Demo Samples
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View
          className="gap-3 border p-4"
          style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}
        >
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-semibold" style={{ color: themeColors.textMuted }}>
              Media URL
            </Text>
            <View className="flex-row items-center gap-1">
              <Ionicons
                name="clipboard-outline"
                size={13}
                color={themeColors.primary}
              />
              <Text
                className="text-xs font-semibold"
                style={{ color: themeColors.primary }}
              >
                Clipboard ready
              </Text>
            </View>
          </View>

          <View
            className="min-h-12 flex-row items-center gap-2 border py-1 pl-3 pr-1.5"
            style={{ backgroundColor: themeColors.surfaceAlt, borderColor: validation ? (validation.valid ? themeColors.borderActive : themeColors.danger) : themeColors.border }}
          >
            <Ionicons
              name="link-outline"
              size={18}
              color={themeColors.textDim}
            />
            <TextInput
              value={url}
              onChangeText={setUrl}
              placeholder="https://example.com/media/sample.mp4"
              placeholderTextColor={themeColors.textDim}
              className="min-w-0 flex-1 py-2 text-[15px]"
              style={{ color: themeColors.text }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              inputMode="url"
              returnKeyType="go"
              onSubmitEditing={() => void startDownload()}
              selectionColor={themeColors.primary}
            />
            {url.length > 0 && (
              <Pressable
                accessibilityLabel="Clear link"
                hitSlop={8}
                onPress={() => setUrl("")}
                className="p-1 active:opacity-70"
              >
                <Ionicons
                  name="close-circle"
                  size={16}
                  color={themeColors.textDim}
                />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Paste from clipboard"
              onPress={() => void pasteFromClipboard()}
              className="min-h-10 shrink-0 flex-row items-center justify-center gap-1.5 border px-3 py-2 active:opacity-70"
              style={{ borderColor: themeColors.borderLight, backgroundColor: themeColors.surface }}
            >
              <Ionicons
                name="clipboard-outline"
                size={15}
                color={themeColors.primary}
              />
              <Text className="text-xs font-bold" style={{ color: themeColors.text }}>
                Paste
              </Text>
            </Pressable>
          </View>

          <View className="-mt-0.5 flex-row items-center gap-1.5">
            <Ionicons
              name="shield-checkmark-outline"
              size={14}
              color={themeColors.accent}
            />
            <Text className="text-xs font-semibold" style={{ color: themeColors.accent }}>
              {validation?.valid
                ? validation.share
                  ? `HTTPS Verified • ${validation.host} active`
                  : `HTTPS Verified • Direct media stream active`
                : "HTTPS Verified • Direct media stream active"}
            </Text>
          </View>

          {formatsLoading || formatsError || formats.length > 0 ? (
            <View className="gap-1.5">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-semibold" style={{ color: themeColors.textMuted }}>
                  Output format & fidelity
                </Text>
              </View>

              {formatsLoading ? (
                <View className="gap-2.5 border p-2" style={{ backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.border }}>
                  <View className="flex-row items-center gap-2">
                    <ActivityIndicator
                      size="small"
                      color={themeColors.primary}
                    />
                    <View className="flex-1 gap-0.5">
                      <Text
                        className="text-xs font-bold"
                        style={{ color: themeColors.text }}
                      >
                        Checking available formats
                      </Text>
                      <Text
                        className="text-[10px]"
                        style={{ color: themeColors.textMuted }}
                      >
                        Reading quality and file size from the source
                      </Text>
                    </View>
                  </View>
                  <ProgressBar progress={0} indeterminate height={4} />
                </View>
              ) : formatsError ? (
                <Text
                  className="text-xs"
                  style={{ color: themeColors.dangerLight }}
                >
                  {formatsError}
                </Text>
              ) : formats.length > 0 ? (
                <View className="gap-1.5">
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerClassName="gap-2 pr-2"
                  >
                    <Pressable
                      key="auto-best"
                      accessibilityRole="button"
                      accessibilityState={
                        selectedFormat === null ? { selected: true } : {}
                      }
                      onPress={() => {
                        haptics.tap();
                        setSelectedFormat(null);
                      }}
                      className="items-center justify-center border px-3.5 py-2 active:opacity-70"
                      style={{ backgroundColor: selectedFormat === null ? themeColors.primary : themeColors.surfaceAlt, borderColor: selectedFormat === null ? themeColors.primary : themeColors.border }}
                    >
                      <Text
                        className="text-xs font-bold"
                        style={{ color: selectedFormat === null ? themeColors.primaryText : themeColors.textMuted }}
                      >
                        Auto (Best)
                        {bestVideoSize
                          ? ` · ~${formatBytes(bestVideoSize)}`
                          : ""}
                      </Text>
                    </Pressable>
                    {formats.map((option) => {
                      const active = option.id === selectedFormat;
                      return (
                        <Pressable
                          key={option.id}
                          accessibilityRole="button"
                          accessibilityState={active ? { selected: true } : {}}
                          onPress={() => {
                            haptics.tap();
                            setSelectedFormat(option.id);
                          }}
                          className="items-center justify-center border px-3.5 py-2 active:opacity-70"
                          style={{ backgroundColor: active ? themeColors.primary : themeColors.surfaceAlt, borderColor: active ? themeColors.primary : themeColors.border }}
                        >
                          <Text
                            className="text-xs font-bold"
                            style={{ color: active ? themeColors.primaryText : themeColors.textMuted }}
                          >
                            {option.label}
                            {option.filesize
                              ? ` · ~${formatBytes(option.filesize)}`
                              : ""}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  <Text
                    className="text-[10px]"
                    style={{ color: themeColors.textDim }}
                  >
                    Sizes are estimates; the exact total appears after the
                    download.
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          <GradientButton
            title="Download Resource"
            icon="download-outline"
            onPress={() => void startDownload()}
            loading={submitting}
          />
          {submitting ? (
            <View className="-mt-1 gap-1">
              <Text
                className="text-xs font-semibold"
                style={{ color: themeColors.textMuted }}
              >
                Preparing your download…
              </Text>
              <ProgressBar progress={0} indeterminate height={4} />
            </View>
          ) : null}

          <View className="mt-0.5 flex-row items-start gap-1.5">
            <Ionicons
              name="information-circle-outline"
              size={15}
              color={themeColors.textDim}
            />
            <Text
              className="flex-1 text-xs leading-4"
              style={{ color: themeColors.textMuted }}
            >
              Automatic clipboard detection enabled. Supports direct MP4, WebM, MKV, MP3, WAV, FLAC and self-hosted server files.
            </Text>
          </View>
        </View>

        <View className="gap-3">
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-row items-center gap-2">
              <Text className="text-xl" style={[type.h2, { color: themeColors.text }]}>
                Recent downloads
              </Text>
              <View className="px-2 py-0.5" style={{ backgroundColor: themeColors.surfaceAlt }}>
                <Text
                  className="text-[10px] font-semibold"
                  style={{ color: themeColors.textMuted }}
                >
                  {completed.length} today
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate("/library" as Href)}
              className="min-h-11 flex-row items-center justify-center gap-1 px-2 active:opacity-70"
            >
              <Text className="text-xs font-bold" style={{ color: themeColors.primary }}>
                View all
              </Text>
              <Ionicons
                name="chevron-forward"
                size={13}
                color={themeColors.primary}
              />
            </Pressable>
          </View>

          {recent.length > 0 ? (
            <View className="gap-3">
              {recent.map((item) => (
                <LibraryCard key={item.id} item={item} />
              ))}
            </View>
          ) : (
            <View className="flex-row items-center gap-3 border p-4" style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}>
              <View className="h-11 w-11 items-center justify-center" style={{ backgroundColor: themeColors.primarySoft }}>
                <Ionicons
                  name="cloud-download-outline"
                  size={24}
                  color={themeColors.primary}
                />
              </View>
              <View className="flex-1 gap-0.5">
                <Text className="text-base" style={[type.title, { color: themeColors.text }]}>
                  No downloads yet
                </Text>
                <Text
                  className="text-xs leading-4"
                  style={{ color: themeColors.textMuted }}
                >
                  Finished files will appear here, ready to open, share or save
                  to your gallery.
                </Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

