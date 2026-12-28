// Tracks the latest published privacy/terms version on the public site.
export const LEGAL_VERSION = "1.3";

export const LEGAL_URLS = {
  privacyPolicy: "https://ewaldo-dev.github.io/zayto/privacy/",
  termsOfUse: "https://ewaldo-dev.github.io/zayto/voorwaarden/",
  support: "https://ewaldo-dev.github.io/zayto/support/",
} as const;

export const SOURCE_URLS = {
  aramaicOnlineProject:
    "https://www.geschkult.fu-berlin.de/e/semiarab/semitistik/forschung/abgeschlossene-forschungsprojekte/aramaic-online-project/aop.html",
  ccBy40Nl: "https://creativecommons.org/licenses/by/4.0/deed.nl",
  githubRepo: "https://github.com/ewaldo-dev/zayto",
} as const;

export const STORE_REVIEW_CONFIG = {
  androidPackageId: "com.zayto.app",
  appleAppStoreId: null as string | null,
} as const;
