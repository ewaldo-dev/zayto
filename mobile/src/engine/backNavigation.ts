import type { Href, useRouter } from "expo-router";

export type BackNavigationRouter = Pick<
  ReturnType<typeof useRouter>,
  "canGoBack" | "back" | "replace"
>;

/**
 * Navigates back when history exists, otherwise replaces the current route
 * with a typed fallback href so deep links never leave the user stranded.
 */
export function navigateBackOrReplace(router: BackNavigationRouter, fallback: Href): void {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace(fallback);
}
