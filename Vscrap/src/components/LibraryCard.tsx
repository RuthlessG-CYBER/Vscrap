import React from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { DownloadItem } from '@/types/media';
import { formatBytes } from '@/utils/format';
import { useDownloadsStore } from '@/store/downloadStore';
import { type } from '@/theme';
import { useTheme } from '@/context/ThemeContext';

const APP_ICON = require('../../assets/images/icon.png');
export function LibraryCard({ item }: { item: DownloadItem }) {
  const { themeColors } = useTheme();
  const preview = useDownloadsStore(s => s.preview);
  const share = useDownloadsStore(s => s.share);
  const remove = useDownloadsStore(s => s.remove);
  const run = (action: () => Promise<void>) => void action().catch(error => Alert.alert('Unable to open file', error instanceof Error ? error.message : 'Please try again.'));
  return <View className="min-h-[68px] flex-row items-center gap-2 border p-2" style={{ borderColor: themeColors.border, backgroundColor: themeColors.surface }}>
    <Image source={APP_ICON} className="h-[42px] w-[42px]" />
    <Pressable accessibilityRole="button" onPress={() => run(() => preview(item.id))} className="min-w-0 flex-1"><Text numberOfLines={1} className="text-[15px]" style={[type.bodyStrong, { color: themeColors.text }]}>{item.filename}</Text><Text className="mt-[3px] text-[13px]" style={[type.caption, { color: themeColors.textMuted }]}>{item.mediaKind.toUpperCase()} · {formatBytes(item.size ?? 0)}</Text></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Share file" onPress={() => run(() => share(item.id))} className="h-10 w-9 items-center justify-center"><Ionicons name="share-outline" size={18} color={themeColors.textMuted} /></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Remove from library" onPress={() => Alert.alert('Remove file?', 'This removes the entry from your library.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => void remove(item.id) }])} className="h-10 w-9 items-center justify-center"><Ionicons name="trash-outline" size={18} color={themeColors.textMuted} /></Pressable>
  </View>;
}
