const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Ensure .db (for surayt.db), .mp3, .ttf, and .wasm are recognized as bundle assets
config.resolver.assetExts.push("db", "mp3", "ttf", "wasm");

// EXPO_PUBLIC_APP_ENV is inlined into the bundle, so each release channel needs its own cache.
config.cacheVersion = `${config.cacheVersion ?? ""}:${process.env.EXPO_PUBLIC_APP_ENV ?? ""}`;

module.exports = config;
