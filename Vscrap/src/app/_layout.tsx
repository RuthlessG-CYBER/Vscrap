import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Text, View, LogBox } from 'react-native';
LogBox.ignoreLogs(['ImageBackground is deprecated']);
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { TermsGate } from '@/components/TermsGate';
import { useAppBootstrap } from '@/hooks/useAppBootstrap';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import "../../global.css";

// Keep the native launch frame visible until the first JS frame is ready.
// Splash duration/fade is configured via the expo-splash-screen plugin in
// app.json — SplashScreen.setOptions() is intentionally not called here
// because it is unsupported in Expo Go and redundant in production builds.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useAppBootstrap();

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RootContent />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function RootContent() {
  const { themeColors, isDark } = useTheme();
  const [showSplash, setShowSplash] = useState(true);
  const [ready, setReady] = useState(false);
  const didReveal = useRef(false);
  const splashOpacity = useSharedValue(1);
  const splashScale = useSharedValue(0.82);
  const onLayout = useCallback(() => {
    if (didReveal.current) return;
    didReveal.current = true;
    void SplashScreen.hideAsync();
    setReady(true);
  }, [didReveal]);
  useEffect(() => {
    if (!ready) return;
    splashScale.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.back(1.3)) });
    splashOpacity.value = withDelay(1050, withTiming(0, { duration: 260 }, (finished) => {
      if (finished) runOnJS(setShowSplash)(false);
    }));
  }, [ready, splashOpacity, splashScale]);
  const splashStyle = useAnimatedStyle(() => ({ opacity: splashOpacity.value }));
  const markStyle = useAnimatedStyle(() => ({ transform: [{ scale: splashScale.value }] }));

  return (
    <View className="flex-1" style={{ backgroundColor: themeColors.bg }} onLayout={onLayout}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: themeColors.bg },
          animation: 'slide_from_right',
        }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
      {!showSplash && <TermsGate />}
      {showSplash && (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0, zIndex: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1E1E1C' }, splashStyle]}>
          <Animated.View style={markStyle}>
            <Image source={require('../../assets/images/splash-icon.png')} resizeMode="contain" style={{ width: 112, height: 112 }} />
          </Animated.View>
          <Text style={{ color: '#F2EEE6', fontSize: 21, fontWeight: '800', letterSpacing: 3, marginTop: 18 }}>VSCRAP</Text>
          <View style={{ width: 34, height: 3, borderRadius: 2, backgroundColor: '#2F6BFF', marginTop: 14 }} />
        </Animated.View>
      )}
    </View>
  );
}

