import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/context/ThemeContext';
export function ProgressBar({ progress, indeterminate = false, height = 5 }: { progress: number; indeterminate?: boolean; height?: number }) {
  const { themeColors } = useTheme();
  return <View className="w-full overflow-hidden" style={{ height, backgroundColor: themeColors.border }}><View className="h-full" style={{ backgroundColor: themeColors.primary, width: indeterminate ? '38%' : `${Math.max(0, Math.min(progress, 1)) * 100}%` }} /></View>;
}
