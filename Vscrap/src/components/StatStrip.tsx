import React from 'react';
import { Text, View } from 'react-native';
import { type } from '@/theme';
import { useTheme } from '@/context/ThemeContext';
type Stat = { label: string; value: string | number; tone?: 'primary' | 'success' | 'warning' | 'danger' | 'default' };
export function StatStrip({ items }: { items: Stat[] }) {
  const { themeColors } = useTheme();
  const colorFor = (tone: Stat['tone']) => tone === 'primary' ? themeColors.primary : tone === 'success' ? themeColors.success : tone === 'warning' ? themeColors.warning : tone === 'danger' ? themeColors.danger : themeColors.text;
  return <View className="flex-row border" style={{ borderColor: themeColors.border, backgroundColor: themeColors.surface }}>{items.map((item, index) => <View key={item.label} className={`min-w-0 flex-1 items-center px-1 py-2 ${index > 0 ? 'border-l' : ''}`} style={index > 0 ? { borderLeftColor: themeColors.border } : undefined}><Text numberOfLines={1} className="text-[15px]" style={[type.bodyStrong, { color: colorFor(item.tone) }]}>{item.value}</Text><Text numberOfLines={1} className="mt-[3px] text-[10px]" style={[type.micro, { color: themeColors.textMuted }]}>{item.label}</Text></View>)}</View>;
}
