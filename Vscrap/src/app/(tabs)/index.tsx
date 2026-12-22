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
import type { MediaPreview } from "@/types/media";
import { formatBytes } from "@/utils/format";
import { haptics } from "@/utils/haptics";
import { extractSharedUrl } from "@/utils/shareLinks";
import { validateUrl } from "@/utils/urlUtils";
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
  const [preview, setPreview] = useState<MediaPreview>();
  const [selectedFormat, setSelectedFormat] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<{url: string; message: string}>();

  const mediaUrl = extractSharedUrl(url);
  const validation = useMemo(
    () => (mediaUrl ? validateUrl(mediaUrl) : null),
    [mediaUrl],
  );
  const shareLink = Boolean(validation?.valid && validation.share);
  const currentPreview = shareLink && preview?.url === mediaUrl ? preview : undefined;
  const formats = currentPreview?.formats ?? [];
  const activeFormat = currentPreview ? selectedFormat : null;
  const showAuto = formats.some((option) => /^video:\d+$/.test(option.id));
  const formatsError = shareLink && previewError?.url === mediaUrl ? previewError.message : null;
  const formatsLoading = shareLink && !currentPreview && !formatsError;
  const videoOptions = formats.filter((option) => option.kind === "video");
  const audioOptions = formats.filter((option) => option.kind === "audio");
  const formatGroups = [
    {
      name: "Video",
      options: showAuto
        ? [{ id: null, label: "Auto", filesize: videoOptions[0]?.filesize }, ...videoOptions]
        : videoOptions,
    },
    { name: "Audio", options: audioOptions },
  ];

  useEffect(() => {
    if (!shareLink) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setPreviewError(undefined);
      void (async () => {
        try {
          const result = await apiClient.post<MediaPreview>(
            "/api/download/formats", { url: mediaUrl }, { timeoutMs: 90000 },
          );
          if (cancelled) return;
          if (!Array.isArray(result.formats) || result.url !== mediaUrl) {
            throw new Error("The backend returned an invalid format list.");
          }
          setPreview(result);
          setSelectedFormat(result.formats[0]?.id ?? null);
        } catch (error) {
          if (cancelled) return;
          setPreview(undefined);
          setSelectedFormat(null);
          setPreviewError({ url: mediaUrl, message: errorMessage(error) });
        }
      })();
    }, 600);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mediaUrl, shareLink]);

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
      setUrl(extractSharedUrl(text));
    } catch (error) {
      haptics.error();
      Alert.alert("Could not paste", errorMessage(error));
    }
  };

  const startDownload = async () => {
    if (formatsLoading || submitting) return;
    const result = validateUrl(mediaUrl);
    if (!result.valid) {
      haptics.error();
      Alert.alert("Check the link", result.message);
      return;
    }

    setSubmitting(true);
    try {
      await enqueue(mediaUrl, activeFormat, currentPreview);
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
              placeholder="Paste a share link or media URL"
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
                  ? `Share link · ${validation.host}`
                  : "Direct HTTPS link"
                : validation?.message ?? "HTTPS links only"}
            </Text>
          </View>

          {formatsLoading || formatsError || formats.length > 0 ? (
            <View className="gap-1.5">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-semibold" style={{ color: themeColors.textMuted }}>
                  Output format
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
                  {formatGroups.map(({ name, options }) => options.length > 0 && (
                    <ScrollView
                      key={name}
                      accessibilityLabel={name + " formats"}
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerClassName="gap-2 pr-2"
                    >
                      {options.map((option) => {
                        const active = option.id === selectedFormat;
                        return (
                          <Pressable
                            key={option.id ?? "auto"}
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
                  ))}
                  <Text
                    className="text-[10px]"
                    style={{ color: themeColors.textDim }}
                  >
                    File sizes are estimates. Audio availability depends on the source.
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          <GradientButton
            title={
              activeFormat?.startsWith("audio:") ? "Download MP3"
              : activeFormat?.startsWith("video:silent:") ? "Download video without sound"
              : shareLink ? "Download video" : "Download"
            }
            icon="download-outline"
            onPress={() => void startDownload()}
            loading={submitting}
            disabled={formatsLoading}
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
              Paste a public video link, then choose video or MP3. Only save media you own or have permission to download.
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

