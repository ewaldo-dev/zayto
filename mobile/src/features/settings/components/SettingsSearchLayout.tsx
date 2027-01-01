import React, { ReactNode, useEffect, useRef } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { EmptyStateView, SearchField } from "@suryoye-ui";
import { useKeyboardHeight } from "../../../hooks/useKeyboardHeight";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import type { useSettingsSearch } from "../hooks/useSettingsSearch";
import { SettingsTopBar } from "./SettingsTopBar";

interface SettingsSearchLayoutProps {
  search: ReturnType<typeof useSettingsSearch>;
  /** The cards, which scroll below the search field. */
  children: ReactNode;
}

/**
 * Frame of the Settings screen: a search field that stays in place, and results that end above the
 * keyboard and start at the top for every new query.
 */
export function SettingsSearchLayout({ search, children }: SettingsSearchLayoutProps) {
  const theme = useSuryoyeTheme();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { keyboardLiftStyle, isKeyboardVisible, onContainerLayout, containerRef } =
    useKeyboardHeight();

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [search.query]);

  return (
    <SafeAreaView
      style={[styles.fill, { backgroundColor: theme.background }]}
      edges={isKeyboardVisible ? ["top"] : ["top", "bottom"]}
    >
      <SettingsTopBar title="Instellingen" />

      <View style={styles.searchBar}>
        <SearchField
          value={search.query}
          onChangeText={search.setQuery}
          placeholder="Zoek in instellingen"
          dismissOnSubmit
        />
      </View>

      <Animated.View
        ref={containerRef}
        collapsable={false}
        onLayout={onContainerLayout}
        style={[styles.fill, keyboardLiftStyle]}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {search.isSearching && search.resultCount === 0 ? (
            <EmptyStateView
              variant="inline"
              message={`Niets gevonden voor '${search.query.trim()}'. Probeer geluid, schrift of privacy.`}
            />
          ) : null}
          {children}
        </ScrollView>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  searchBar: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  scrollContent: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 18,
  },
});
