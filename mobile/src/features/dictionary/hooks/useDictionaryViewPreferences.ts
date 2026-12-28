import {
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
} from "react";
import type { FlatList } from "react-native";
import {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { updateUserPreferences } from "../../../core/preferences/userPreferencesActions";
import { useAppStore } from "../../../store/useAppStore";
import type { DictionaryListItem, DictionaryFilter, DictionarySortMode } from "../dictionaryModel";

interface UseDictionaryViewPreferencesOptions {
  flatListRef: React.RefObject<FlatList<DictionaryListItem> | null>;
  onResetListNavigation: () => void;
}

/**
 * Owns dictionary sort/filter view state, persistence ordering, Reanimated sort
 * transitions, and recovery to the canonical persisted sort mode.
 */
export function useDictionaryViewPreferences({
  flatListRef,
  onResetListNavigation,
}: UseDictionaryViewPreferencesOptions) {
  const storeSortMode = useAppStore((s) => s.dictionarySortMode);
  const activeFilter = useAppStore((s) => s.dictionaryFilter);
  const deferredFilter = useDeferredValue(activeFilter);

  const [renderedSortMode, setRenderedSortMode] = useState<DictionarySortMode>(storeSortMode);
  const [visualSortMode, setVisualSortMode] = useState<DictionarySortMode>(storeSortMode);
  const [activeLetter, setActiveLetter] = useState<string | null>(null);

  const sortModeRef = useRef<DictionarySortMode>(renderedSortMode);
  useEffect(() => {
    sortModeRef.current = renderedSortMode;
  }, [renderedSortMode]);

  const pendingModeRafRef = useRef<number | null>(null);
  const pendingCommitModeRef = useRef<DictionarySortMode | null>(null);
  const isModeTransitioningRef = useRef(false);

  const listOpacity = useSharedValue(1);
  const listTranslateY = useSharedValue(0);
  const listAnimatedStyle = useAnimatedStyle(() => ({
    opacity: listOpacity.value,
    transform: [{ translateY: listTranslateY.value }],
  }));

  const cancelPendingModeRaf = useCallback(() => {
    if (pendingModeRafRef.current !== null) {
      cancelAnimationFrame(pendingModeRafRef.current);
      pendingModeRafRef.current = null;
    }
  }, []);

  const recoverSortTransition = useCallback(() => {
    cancelPendingModeRaf();
    pendingCommitModeRef.current = null;
    isModeTransitioningRef.current = false;

    const canonicalMode = useAppStore.getState().dictionarySortMode;
    sortModeRef.current = canonicalMode;
    setVisualSortMode(canonicalMode);
    setRenderedSortMode(canonicalMode);

    cancelAnimation(listOpacity);
    cancelAnimation(listTranslateY);
    listOpacity.set(1);
    listTranslateY.set(0);
    setActiveLetter(null);
    onResetListNavigation();
  }, [
    cancelPendingModeRaf,
    listOpacity,
    listTranslateY,
    onResetListNavigation,
  ]);

  useEffect(() => {
    isModeTransitioningRef.current = false;
    listOpacity.set(withTiming(1, { duration: 170, easing: Easing.out(Easing.cubic) }));
    listTranslateY.set(withTiming(0, { duration: 170, easing: Easing.out(Easing.cubic) }));
  }, [renderedSortMode, listOpacity, listTranslateY]);

  useEffect(() => {
    if (pendingCommitModeRef.current === storeSortMode) return;
    cancelPendingModeRaf();
    pendingCommitModeRef.current = null;
    isModeTransitioningRef.current = false;
    sortModeRef.current = storeSortMode;
    setActiveLetter(null);
    setVisualSortMode(storeSortMode);
    setRenderedSortMode(storeSortMode);
    onResetListNavigation();
    cancelAnimation(listOpacity);
    cancelAnimation(listTranslateY);
    listOpacity.set(1);
    listTranslateY.set(0);
  }, [storeSortMode, cancelPendingModeRaf, onResetListNavigation, listOpacity, listTranslateY]);

  useEffect(() => {
    return () => {
      cancelPendingModeRaf();
      cancelAnimation(listOpacity);
      cancelAnimation(listTranslateY);
    };
  }, [cancelPendingModeRaf, listOpacity, listTranslateY]);

  const handleChangeSortMode = useCallback(
    (nextMode: DictionarySortMode) => {
      if (
        nextMode === visualSortMode &&
        (pendingCommitModeRef.current === nextMode || renderedSortMode === nextMode)
      ) {
        return;
      }

      cancelPendingModeRaf();

      if (nextMode === renderedSortMode) {
        pendingCommitModeRef.current = null;
        const persisted = updateUserPreferences({ dictionarySortMode: nextMode });
        if (!persisted) {
          recoverSortTransition();
          return;
        }
        isModeTransitioningRef.current = false;
        sortModeRef.current = nextMode;
        setVisualSortMode(nextMode);
        setActiveLetter(null);
        onResetListNavigation();
        cancelAnimation(listOpacity);
        cancelAnimation(listTranslateY);
        listOpacity.set(1);
        listTranslateY.set(0);
        return;
      }

      pendingCommitModeRef.current = nextMode;
      setVisualSortMode(nextMode);
      isModeTransitioningRef.current = true;
      listOpacity.set(withTiming(0.35, { duration: 80, easing: Easing.out(Easing.quad) }));
      listTranslateY.set(withTiming(6, { duration: 80, easing: Easing.out(Easing.quad) }));

      const persisted = updateUserPreferences({ dictionarySortMode: nextMode });
      if (!persisted) {
        recoverSortTransition();
        return;
      }

      setActiveLetter(null);
      onResetListNavigation();

      pendingModeRafRef.current = requestAnimationFrame(() => {
        pendingModeRafRef.current = null;
        pendingCommitModeRef.current = null;
        startTransition(() => {
          setRenderedSortMode(nextMode);
        });
      });
    },
    [
      visualSortMode,
      renderedSortMode,
      cancelPendingModeRaf,
      recoverSortTransition,
      onResetListNavigation,
      listOpacity,
      listTranslateY,
    ]
  );

  const handleChangeFilter = useCallback(
    (nextFilter: DictionaryFilter): boolean => {
      if (!updateUserPreferences({ dictionaryFilter: nextFilter })) return false;
      flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
      return true;
    },
    [flatListRef]
  );

  const resetFilter = useCallback((): boolean => {
    return updateUserPreferences({ dictionaryFilter: "all" });
  }, []);

  return {
    activeFilter,
    deferredFilter,
    renderedSortMode,
    visualSortMode,
    activeLetter,
    setActiveLetter,
    sortModeRef,
    isModeTransitioningRef,
    listAnimatedStyle,
    handleChangeSortMode,
    handleChangeFilter,
    resetFilter,
  };
}
