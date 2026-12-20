import React from 'react';
import { Image, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ImageSourcePropType } from 'react-native';
import { type } from '@/theme';
import { useTheme } from '@/context/ThemeContext';

type Props = { title: string; subtitle?: string; icon?: React.ComponentProps<typeof Ionicons>['name']; imageSource?: ImageSourcePropType; badge?: string; rightAction?: React.ReactNode };
export function TopAppBar({ title, subtitle, icon, imageSource, badge, rightAction }: Props) {
  const { themeColors } = useTheme();
  return <View className="min-h-[66px] flex-row items-center gap-3 border-b px-4 py-2" style={{ borderBottomColor: themeColors.border }}>
    {imageSource ? <Image source={imageSource} className="h-[38px] w-[38px]" /> : <View className="h-[38px] w-[38px] items-center justify-center" style={{ backgroundColor: themeColors.primarySoft }}><Ionicons name={icon ?? 'cloud-download-outline'} size={20} color={themeColors.primary} /></View>}
    <View className="flex-1"><View className="flex-row items-center gap-2"><Text className="text-xl" style={[type.h2, { color: themeColors.text }]}>{title}</Text>{badge ? <Text className="text-[10px]" style={[type.micro, { color: themeColors.primary }]}>{badge}</Text> : null}</View>{subtitle ? <Text numberOfLines={1} className="mt-px text-[13px]" style={[type.caption, { color: themeColors.textMuted }]}>{subtitle}</Text> : null}</View>
    {rightAction}
  </View>;
}
