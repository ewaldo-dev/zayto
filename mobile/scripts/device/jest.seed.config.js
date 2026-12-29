const path = require("node:path");
const baseConfig = require("../../jest.config");

module.exports = {
  ...baseConfig,
  rootDir: path.dirname(require.resolve("../../package.json")),
  roots: ["<rootDir>/scripts/device"],
  testMatch: ["**/*.seed.ts"],
};
