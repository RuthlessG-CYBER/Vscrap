import React from 'react';
import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSettingsStore } from '@/store/settingsStore';
import { haptics } from '@/utils/haptics';
import { useTheme } from '@/context/ThemeContext';
export function ThemeToggle() {
  const mode = useSettingsStore(s => s.themeMode);
  const setMode = useSettingsStore(s => s.setThemeMode);
  const { themeColors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel="Change appearance" onPress={() => { haptics.tap(); setMode(mode === 'dark' ? 'light' : 'dark'); }} className="min-h-[42px] min-w-[42px] items-center justify-center"><Ionicons name={mode === 'dark' ? 'sunny-outline' : 'moon-outline'} size={20} color={themeColors.textMuted} /></Pressable>;
}
