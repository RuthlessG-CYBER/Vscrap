import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useSettingsStore } from '@/store/settingsStore';
import { type } from '@/theme';
import { useTheme } from '@/context/ThemeContext';

const PRIVACY_POLICY_URL = 'https://github.com/RuthlessG-CYBER/vscrap/blob/main/PRIVACY.md';
const TERMS_URL = 'https://github.com/RuthlessG-CYBER/vscrap/blob/main/TERMS.md';

export function TermsGate() {
  const accepted = useSettingsStore(state => state.hasAcceptedTerms);
  const accept = useSettingsStore(state => state.acceptTerms);
  const { themeColors } = useTheme();

  const openPrivacyPolicy = () => {
    void WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL);
  };

  const openTerms = () => {
    void WebBrowser.openBrowserAsync(TERMS_URL);
  };

  return (
    <Modal visible={!accepted} transparent animationType="fade" onRequestClose={() => {}}>
      <View className="flex-1 justify-center p-5" style={{ backgroundColor: themeColors.overlay }}>
        <View className="gap-4 border p-5" style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}>
          <Text className="text-[26px]" style={[type.h1, { color: themeColors.text }]}>
            Welcome to VScrap
          </Text>

          <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
            <Text className="text-[15px] leading-6" style={[type.body, { color: themeColors.textMuted }]}>
              VScrap is a local-first media companion that works with your self-hosted companion backend or direct HTTPS media streams.
              It allows you to queue, download, and organize direct media links directly on your own device.
            </Text>

            <Text className="mt-3 text-[14px] font-semibold leading-5" style={[type.bodyStrong, { color: themeColors.text }]}>
              Usage Rules &amp; Compliance
            </Text>
            <Text className="mt-1 text-[13px] leading-5" style={[type.body, { color: themeColors.textMuted }]}>
              {'\u2022'} Only download media you own or have explicit permission to save.{'\n'}
              {'\u2022'} Do not use VScrap to download DRM-protected or paid subscription content.{'\n'}
              {'\u2022'} Respect all copyright laws and the terms of service of third-party platforms.
            </Text>

            <Text className="mt-3 text-[14px] font-semibold leading-5" style={[type.bodyStrong, { color: themeColors.text }]}>
              Local-First Privacy
            </Text>
            <Text className="mt-1 text-[13px] leading-5" style={[type.body, { color: themeColors.textMuted }]}>
              VScrap collects no personal data, runs no telemetry or analytics, and transmits no data to external developer servers.
              All files and settings remain strictly on your device or your configured self-hosted server.
            </Text>
          </ScrollView>

          <View className="flex-row items-center gap-4 mt-1">
            <Pressable
              accessibilityRole="link"
              onPress={openPrivacyPolicy}
            >
              <Text className="text-[13px] underline" style={{ color: themeColors.primary }}>
                Privacy Policy
              </Text>
            </Pressable>

            <Text style={{ color: themeColors.textDim }}>•</Text>

            <Pressable
              accessibilityRole="link"
              onPress={openTerms}
            >
              <Text className="text-[13px] underline" style={{ color: themeColors.primary }}>
                Terms of Service
              </Text>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={accept}
            className="mt-2 min-h-12 items-center justify-center"
            style={{ backgroundColor: themeColors.primary }}
          >
            <Text className="text-[15px]" style={[type.bodyStrong, { color: themeColors.primaryText }]}>
              Agree &amp; Continue
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
