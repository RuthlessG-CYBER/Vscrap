import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { EmptyState } from '@/components/EmptyState';
import { LibraryCard } from '@/components/LibraryCard';
import { Screen } from '@/components/Screen';
import { StatStrip } from '@/components/StatStrip';
import { ThemeToggle } from '@/components/ThemeToggle';
import { TopAppBar } from '@/components/TopAppBar';
import { useDownloadsStore } from '@/store/downloadStore';
import type { MediaKind } from '@/utils/urlUtils';
import { type } from '@/theme';
import { formatBytes } from '@/utils/format';
import { haptics } from '@/utils/haptics';
import { useTheme } from '@/context/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Filter = 'all' | MediaKind;

const FILTERS: { key: Filter; label: string; icon: IconName }[] = [
  { key: 'all', label: 'All', icon: 'albums-outline' },
  { key: 'video', label: 'Videos', icon: 'videocam-outline' },
  { key: 'audio', label: 'Audio', icon: 'musical-notes-outline' },
  { key: 'image', label: 'Images', icon: 'image-outline' },
  { key: 'file', label: 'Files', icon: 'document-text-outline' },
];

export default function LibraryRoute() {
  const { themeColors } = useTheme();
  const router = useRouter();
  const items = useDownloadsStore((state) => state.items);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const files = useMemo(
    () => items.filter((item) => item.status === 'completed' && Boolean(item.localUri)),
    [items]
  );

  const totalBytes = useMemo(
    () => files.reduce((total, item) => total + (item.size || 0), 0),
    [files]
  );

  const counts = useMemo(() => {
    const base: Record<Filter, number> = {
      all: files.length,
      image: 0,
      video: 0,
      audio: 0,
      file: 0,
    };
    for (const item of files) {
      base[item.mediaKind] += 1;
    }
    return base;
  }, [files]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return files.filter((item) => {
      if (filter !== 'all' && item.mediaKind !== filter) return false;
      if (!needle) return true;
      return (
        item.filename.toLowerCase().includes(needle) ||
        item.url.toLowerCase().includes(needle)
      );
    });
  }, [files, filter, query]);

  const isFiltering = query.trim().length > 0 || filter !== 'all';

  const clearFilters = () => {
    haptics.tap();
    setQuery('');
    setFilter('all');
  };

  return (
    <Screen>
      <TopAppBar
        title="Library"
        subtitle={`${files.length} file${files.length === 1 ? '' : 's'} · ${formatBytes(totalBytes)}`}
        icon="folder-outline"
        rightAction={<ThemeToggle />}
      />

      <ScrollView
        contentContainerClassName="gap-4 px-4 pb-12 pt-3"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never">
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-row items-center gap-2">
            <Ionicons name="archive-outline" size={14} color={themeColors.primary} />
            <Text className="text-[13px]" style={[type.bodyStrong, { color: themeColors.text }]}>Local archive</Text>
          </View>
          <Text className="text-xs" style={[type.small, { color: themeColors.textMuted }]}>
            {isFiltering ? `${filtered.length} shown` : `${files.length} stored`}
          </Text>
        </View>

        <StatStrip
          items={[
            { label: 'Files', value: files.length, tone: 'primary' },
            { label: 'Videos', value: counts.video },
            { label: 'Audio', value: counts.audio },
            { label: 'Storage', value: formatBytes(totalBytes) },
          ]}
        />

        <View
          className="min-h-[46px] flex-row items-center gap-2 border px-3" style={{ backgroundColor: themeColors.surface, borderColor: themeColors.border }}>
          <Ionicons name="search" size={16} color={themeColors.textDim} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search saved media"
            placeholderTextColor={themeColors.textDim}
            className="flex-1 py-2 text-[15px]" style={[type.body, { color: themeColors.text }]}
            autoCapitalize="none"
            autoCorrect={false}
            selectionColor={themeColors.primary}
            returnKeyType="search"
          />
          {query.length > 0 ? (
            <Pressable
              accessibilityLabel="Clear search"
              hitSlop={8}
              onPress={() => setQuery('')}
              className="p-1" style={({ pressed }) => pressed ? { opacity: 0.72 } : undefined}>
              <Ionicons name="close-circle" size={17} color={themeColors.textDim} />
            </Pressable>
          ) : null}
        </View>

        <View
          className="flex-row border" style={{ borderColor: themeColors.border, backgroundColor: themeColors.surface }}>
          {FILTERS.map((entry, index) => {
            const active = entry.key === filter;
            return (
              <Pressable
                key={entry.key}
                accessibilityRole="button"
                accessibilityState={active ? { selected: true } : {}}
                onPress={() => {
                  haptics.tap();
                  setFilter(entry.key);
                }}
                className="flex-1 items-center gap-1 px-0.5 py-2" style={({ pressed }) => ({ ...(index < FILTERS.length - 1 ? { borderRightWidth: 1, borderRightColor: themeColors.border } : {}), ...(active ? { backgroundColor: themeColors.primary } : {}), ...(pressed ? { opacity: 0.72 } : {}) })}>
                <View className="flex-row items-center gap-1">
                  <Ionicons
                    name={entry.icon}
                    size={13}
                    color={active ? themeColors.primaryText : themeColors.textMuted}
                  />
                  <Text
                    className="text-[10px]" style={[type.micro, { color: active ? themeColors.primaryText : themeColors.textDim }]}>
                    {counts[entry.key]}
                  </Text>
                </View>
                <Text
                  className="text-[10px]" style={[type.micro, { color: active ? themeColors.primaryText : themeColors.textMuted }]}>
                  {entry.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View className="flex-row items-baseline justify-between gap-3">
          <Text className="text-xl" style={[type.h2, { color: themeColors.text }]}>Saved media</Text>
          <Text className="text-xs" style={[type.small, { color: themeColors.textMuted }]}>
            {filtered.length} of {files.length}
          </Text>
        </View>

        {filtered.length === 0 ? (
          files.length === 0 ? (
            <EmptyState
              icon="folder-open-outline"
              title="Your library is empty"
              message="Downloaded media will be stored here. Paste a link on the home tab to start archiving."
              actionLabel="Add a link"
              onAction={() => router.navigate('/')}
            />
          ) : (
            <EmptyState
              icon="search-outline"
              title="No results found"
              message="No files match your current search query or filter."
              actionLabel="Clear filters"
              onAction={clearFilters}
            />
          )
        ) : (
          <View className="gap-3">
            {filtered.map((item) => (
              <LibraryCard key={item.id} item={item} />
            ))}
          </View>
        )}

        {filtered.length > 0 && isFiltering ? (
          <Pressable
            accessibilityRole="button"
            onPress={clearFilters}
            className="flex-row items-center self-center gap-1.5 border px-3.5 py-2" style={({ pressed }) => ({ borderColor: themeColors.border, backgroundColor: themeColors.surface, opacity: pressed ? 0.72 : 1 })}>
            <Ionicons name="funnel-outline" size={13} color={themeColors.primary} />
            <Text className="text-xs font-bold" style={[type.small, { color: themeColors.primary }]}>Reset filters</Text>
          </Pressable>
        ) : null}

        <View className="flex-row items-start gap-2 border-t pt-3" style={{ borderColor: themeColors.border }}>
          <Ionicons name="information-circle-outline" size={15} color={themeColors.textDim} />
          <Text className="flex-1 text-[13px]" style={[type.caption, { color: themeColors.textMuted }]}>
            Gallery exports are kept by Android even after you delete a file from VScrap.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

