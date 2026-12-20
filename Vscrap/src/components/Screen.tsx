import React, { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/context/ThemeContext';

export function Screen({ children }: React.PropsWithChildren) {
  const { themeColors } = useTheme();
  const opacity = useSharedValue(1);
  const translateY = useSharedValue(0);
  const isFocused = useIsFocused();
  useEffect(() => {
    if (!isFocused) return;
    opacity.value = 0;
    translateY.value = 8;
    opacity.value = withTiming(1, { duration: 220 });
    translateY.value = withTiming(0, { duration: 260 });
  }, [isFocused, opacity, translateY]);
  const entranceStyle = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: translateY.value }] }));
  return <SafeAreaView edges={['top']} className="flex-1" style={{ backgroundColor: themeColors.bg }}><Animated.View className="flex-1" style={entranceStyle}><View className="flex-1">{children}</View></Animated.View></SafeAreaView>;
}
