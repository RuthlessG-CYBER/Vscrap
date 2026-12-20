import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { type } from '@/theme';
import { useTheme } from '@/context/ThemeContext';
type IconName = React.ComponentProps<typeof Ionicons>['name'];
export function EmptyState({ icon, title, message, actionLabel, onAction }: { icon: IconName; title: string; message: string; actionLabel?: string; onAction?: () => void }) {
  const { themeColors } = useTheme();
  return <View className="items-center px-5 py-9"><View className="mb-3 h-14 w-14 items-center justify-center" style={{ backgroundColor: themeColors.primarySoft }}><Ionicons name={icon} size={26} color={themeColors.primary} /></View><Text className="text-center text-xl" style={[type.h2, { color: themeColors.text }]}>{title}</Text><Text className="mt-1 max-w-[300px] text-center text-[15px]" style={[type.body, { color: themeColors.textMuted }]}>{message}</Text>{actionLabel && onAction ? <Pressable accessibilityRole="button" onPress={onAction} className="mt-4 border px-4 py-2" style={{ borderColor: themeColors.border }}><Text className="text-[15px]" style={[type.bodyStrong, { color: themeColors.primary }]}>{actionLabel}</Text></Pressable> : null}</View>;
}
