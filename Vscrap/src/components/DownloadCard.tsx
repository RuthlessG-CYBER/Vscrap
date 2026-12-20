import React from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { DownloadItem } from '@/types/media';
import { useDownloadsStore } from '@/store/downloadStore';
import { formatBytes } from '@/utils/format';
import { type } from '@/theme';
import { useTheme } from '@/context/ThemeContext';
import { ProgressBar } from '@/components/ProgressBar';

export function DownloadCard({ item }: { item: DownloadItem }) {
  const { themeColors } = useTheme();
  const pause = useDownloadsStore(s => s.pause); const resume = useDownloadsStore(s => s.resume); const cancel = useDownloadsStore(s => s.cancel); const retry = useDownloadsStore(s => s.retry); const share = useDownloadsStore(s => s.share); const preview = useDownloadsStore(s => s.preview); const remove = useDownloadsStore(s => s.remove);
  const run = (action: () => Promise<void>) => void action().catch(error => Alert.alert('Action failed', error instanceof Error ? error.message : 'Please try again.'));
  const active = ['queued', 'analyzing', 'downloading', 'paused'].includes(item.status);
  const icon: React.ComponentProps<typeof Ionicons>['name'] = item.mediaKind === 'video' ? 'videocam-outline' : item.mediaKind === 'audio' ? 'musical-notes-outline' : item.mediaKind === 'image' ? 'image-outline' : 'document-outline';
  return <View className="flex-row items-center gap-2 border p-2" style={{ borderColor: themeColors.border, backgroundColor: themeColors.surface }}>
    <View className="h-10 w-10 items-center justify-center" style={{ backgroundColor: themeColors.primarySoft }}><Ionicons name={icon} size={20} color={themeColors.primary} /></View>
    <View className="min-w-0 flex-1 gap-1"><Text numberOfLines={1} className="text-[15px]" style={[type.bodyStrong, { color: themeColors.text }]}>{item.filename}</Text><Text numberOfLines={1} className="text-[10px]" style={[type.micro, { color: themeColors.textMuted }]}>{item.status.toUpperCase()} · {formatBytes(item.bytesWritten)}{item.size ? ` / ${formatBytes(item.size)}` : ''}</Text>{active ? <ProgressBar progress={item.progress} indeterminate={item.status === 'analyzing'} height={4} /> : item.error ? <Text numberOfLines={2} className="text-[13px]" style={[type.caption, { color: themeColors.danger }]}>{item.error}</Text> : null}</View>
    <View className="flex-row items-center">{item.status === 'downloading' ? <Action icon="pause" label="Pause" onPress={() => pause(item.id)} /> : item.status === 'paused' ? <Action icon="play" label="Resume" onPress={() => resume(item.id)} /> : null}{item.status === 'failed' ? <Action icon="refresh" label="Retry" onPress={() => run(() => retry(item.id))} /> : null}{item.status === 'completed' ? <Action icon="open-outline" label="Open" onPress={() => run(() => preview(item.id))} /> : null}{item.status === 'completed' ? <Action icon="share-outline" label="Share" onPress={() => run(() => share(item.id))} /> : null}{active ? <Action icon="close" label="Cancel" onPress={() => cancel(item.id)} /> : <Action icon="trash-outline" label="Remove" onPress={() => void remove(item.id)} />}</View>
  </View>;
}
function Action({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void }) { const { themeColors } = useTheme(); return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} className="min-h-[38px] min-w-[34px] items-center justify-center"><Ionicons name={icon} size={18} color={themeColors.textMuted} /></Pressable>; }
