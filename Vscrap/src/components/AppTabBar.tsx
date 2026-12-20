import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Tabs } from 'expo-router';
import { type } from '@/theme';
import { useTheme } from '@/context/ThemeContext';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

const ICONS: Record<string, React.ComponentProps<typeof Ionicons>['name']> = { index: 'home-outline', queue: 'cloud-download-outline', library: 'folder-outline', settings: 'settings-outline' };
type Props = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];
export function AppTabBar({ state, descriptors, navigateToTab }: Props) {
  const { themeColors } = useTheme();
  return <View className="min-h-[58px] flex-row border-t pb-1" style={{ backgroundColor: themeColors.bg, borderTopColor: themeColors.border }}>{state.routes.map((route, index) => { const focused = state.index === index; const label = descriptors[route.key]?.options.title ?? route.name; return <TabItem key={route.key} routeKey={route.key} name={ICONS[route.name] ?? 'ellipse-outline'} label={label} focused={focused} color={String(focused ? themeColors.primary : themeColors.textMuted)} onPress={() => navigateToTab(route.key)} />; })}</View>;
}

function TabItem({ routeKey, name, label, focused, color, onPress }: { routeKey: string; name: React.ComponentProps<typeof Ionicons>['name']; label: string; focused: boolean; color: string; onPress: () => void }) {
  const scale = useSharedValue(focused ? 1 : 0.92);
  useEffect(() => { scale.value = withSpring(focused ? 1 : 0.92, { damping: 14, stiffness: 220 }); }, [focused, scale]);
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Pressable key={routeKey} accessibilityRole="tab" accessibilityState={{ selected: focused }} onPress={onPress} className="flex-1 items-center justify-center gap-[3px] pt-1"><Animated.View style={iconStyle}><Ionicons name={name} size={21} color={color} /></Animated.View><Text className="text-[10px]" style={[type.micro, { color }]}>{label}</Text></Pressable>;
}
