module.exports = {
  preset: "jest-expo",
  roots: ["<rootDir>/tests"],
  testMatch: ["**/*.test.ts", "**/*.test.tsx"],
  setupFilesAfterEnv: ["<rootDir>/tests/setup/jest.setup.ts"],
  // CI has no transform cache, so the first render of a suite can take over 5 seconds.
  testTimeout: 15_000,
  moduleNameMapper: {
    "^@suryoye-ui$": "<rootDir>/src/components/suryoye-ui/index.ts",
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg|lucide-react-native|drizzle-orm)",
  ],
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json"],
};
