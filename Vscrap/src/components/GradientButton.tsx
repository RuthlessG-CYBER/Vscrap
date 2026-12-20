import React from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { type } from '@/theme';
import { useTheme } from '@/context/ThemeContext';
export function GradientButton({ title, icon, onPress, loading = false, disabled = false }: { title: string; icon: React.ComponentProps<typeof Ionicons>['name']; onPress: () => void; loading?: boolean; disabled?: boolean }) {
  const { themeColors } = useTheme();
  return <Pressable accessibilityRole="button" disabled={disabled || loading} onPress={onPress} className="min-h-[52px] flex-row items-center justify-center gap-2 border border-[#2456D6] px-[18px] active:opacity-80" style={{ backgroundColor: themeColors.primary, opacity: disabled || loading ? 0.55 : 1 }}>{loading ? <ActivityIndicator color={themeColors.primaryText} /> : <Ionicons name={icon} size={18} color={themeColors.primaryText} />}<Text className="text-[15px] font-semibold" style={[type.bodyStrong, { color: themeColors.primaryText }]}>{title}</Text></Pressable>;
}
