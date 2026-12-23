import {
  isAllowedRemoteAudioUrl,
  isDevLocalAudioEnabled,
  isRemoteAudioFallbackAllowed,
  resolveAudioCacheKey,
  resolveDevLocalAudioUrl,
  sanitizeCacheKey,
} from "../../../src/engine/audio";

describe("SuraytAudioManager security helpers", () => {
  describe("isAllowedRemoteAudioUrl", () => {
    it("allows HTTPS URLs on textbook.surayt.com", () => {
      expect(isAllowedRemoteAudioUrl("https://textbook.surayt.com/files/14260.mp3")).toBe(true);
    });

    it("rejects cleartext HTTP, arbitrary hosts, userinfo, and non-URLs", () => {
      expect(isAllowedRemoteAudioUrl("http://textbook.surayt.com/files/14260.mp3")).toBe(false);
      expect(isAllowedRemoteAudioUrl("https://evil.example/files/14260.mp3")).toBe(false);
      expect(isAllowedRemoteAudioUrl("https://textbook.surayt.com.evil.example/a.mp3")).toBe(false);
      expect(isAllowedRemoteAudioUrl("https://user:pass@textbook.surayt.com/files/1.mp3")).toBe(
        false
      );
      expect(isAllowedRemoteAudioUrl("javascript:alert(1)")).toBe(false);
      expect(isAllowedRemoteAudioUrl("")).toBe(false);
    });
  });

  describe("isRemoteAudioFallbackAllowed", () => {
    it("allows remote fallback in dev builds and blocks it in production builds", () => {
      expect(isRemoteAudioFallbackAllowed(true)).toBe(true);
      expect(isRemoteAudioFallbackAllowed(false)).toBe(false);
    });
  });

  describe("isDevLocalAudioEnabled", () => {
    it("enables local dev audio only for truthy flag values", () => {
      expect(isDevLocalAudioEnabled("1")).toBe(true);
      expect(isDevLocalAudioEnabled("true")).toBe(true);
      expect(isDevLocalAudioEnabled("TRUE")).toBe(true);
      expect(isDevLocalAudioEnabled("yes")).toBe(true);
      expect(isDevLocalAudioEnabled(undefined)).toBe(false);
      expect(isDevLocalAudioEnabled("")).toBe(false);
      expect(isDevLocalAudioEnabled("0")).toBe(false);
      expect(isDevLocalAudioEnabled("false")).toBe(false);
      expect(isDevLocalAudioEnabled("no")).toBe(false);
    });
  });

  describe("resolveDevLocalAudioUrl", () => {
    it("builds a local dev server URL from Metro hostUri only in dev builds when enabled", () => {
      expect(
        resolveDevLocalAudioUrl(
          "https://textbook.surayt.com/files/14186.mp3",
          "192.168.1.42:8081",
          true,
          true
        )
      ).toBe("http://192.168.1.42:8765/14186.mp3");
      expect(
        resolveDevLocalAudioUrl(
          "https://textbook.surayt.com/files/14186.mp3",
          "192.168.1.42:8081",
          false,
          true
        )
      ).toBeNull();
      expect(
        resolveDevLocalAudioUrl(
          "https://textbook.surayt.com/files/14186.mp3",
          "192.168.1.42:8081",
          true,
          false
        )
      ).toBeNull();
    });

    it("accepts valid IPv4 and hostname hostUri values", () => {
      expect(
        resolveDevLocalAudioUrl(
          "https://textbook.surayt.com/files/14186.mp3",
          "localhost:8081",
          true,
          true
        )
      ).toBe("http://localhost:8765/14186.mp3");
    });

    it("rejects missing hostUri, invalid hostnames, non-allowlisted URLs, and unsafe stems", () => {
      expect(
        resolveDevLocalAudioUrl("https://textbook.surayt.com/files/14186.mp3", null, true, true)
      ).toBeNull();
      expect(
        resolveDevLocalAudioUrl(
          "https://textbook.surayt.com/files/14186.mp3",
          "bad host:8081",
          true,
          true
        )
      ).toBeNull();
      expect(
        resolveDevLocalAudioUrl(
          "https://textbook.surayt.com/files/14186.mp3",
          "..:8081",
          true,
          true
        )
      ).toBeNull();
      expect(
        resolveDevLocalAudioUrl(
          "https://textbook.surayt.com/files/14186.mp3",
          "-bad:8081",
          true,
          true
        )
      ).toBeNull();
      expect(
        resolveDevLocalAudioUrl(
          "https://textbook.surayt.com/files/14186.mp3",
          "host..name:8081",
          true,
          true
        )
      ).toBeNull();
      expect(
        resolveDevLocalAudioUrl(
          "https://evil.example/files/14186.mp3",
          "192.168.1.42:8081",
          true,
          true
        )
      ).toBeNull();
      expect(
        resolveDevLocalAudioUrl(
          "http://textbook.surayt.com/files/14186.mp3",
          "192.168.1.42:8081",
          true,
          true
        )
      ).toBeNull();
      expect(
        resolveDevLocalAudioUrl(
          "https://textbook.surayt.com/files/..%2F..%2Fsecret.mp3",
          "192.168.1.42:8081",
          true,
          true
        )
      ).toBeNull();
      expect(
        resolveDevLocalAudioUrl(
          "https://textbook.surayt.com/audio",
          "192.168.1.42:8081",
          true,
          true
        )
      ).toBeNull();
    });
  });

  describe("sanitizeCacheKey", () => {
    it("accepts alphanumeric, dash, and underscore keys", () => {
      expect(sanitizeCacheKey("word_123-alt")).toBe("word_123-alt");
    });

    it("rejects path traversal, slashes, backslashes, and empty keys", () => {
      expect(sanitizeCacheKey("../escape")).toBeNull();
      expect(sanitizeCacheKey("sub/dir")).toBeNull();
      expect(sanitizeCacheKey("sub\\dir")).toBeNull();
      expect(sanitizeCacheKey("a.mp3")).toBeNull();
      expect(sanitizeCacheKey("")).toBeNull();
    });
  });

  describe("resolveAudioCacheKey", () => {
    it("derives URL-scoped cache keys so different MP3s never collide under one UI slot", () => {
      const baytoKey = resolveAudioCacheKey(
        "intro_alpha_03_v_ex",
        "https://textbook.surayt.com/files/14260.mp3"
      );
      const villaKey = resolveAudioCacheKey(
        "intro_alpha_03_v_ex",
        "https://textbook.surayt.com/files/15946.mp3"
      );
      expect(baytoKey).toBe("url_14260");
      expect(villaKey).toBe("url_15946");
      expect(baytoKey).not.toBe(villaKey);
    });

    it("falls back to sanitized item key when URL has no canonical .mp3 filename", () => {
      expect(resolveAudioCacheKey("word_123", "https://textbook.surayt.com/audio")).toBe(
        "word_123"
      );
      expect(resolveAudioCacheKey("../bad", "https://textbook.surayt.com/audio")).toBeNull();
    });
  });
});
