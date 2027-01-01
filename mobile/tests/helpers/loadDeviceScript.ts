import { transformSync } from "@babel/core";
import fs from "node:fs";
import path from "node:path";

/** Loads a pure ES module of `scripts/device/`, which Jest does not transform by itself. */
export function loadDeviceScript<T>(file: string): T {
  const scriptPath = path.resolve(__dirname, "../../scripts/device", file);
  const transformed = transformSync(fs.readFileSync(scriptPath, "utf8"), {
    filename: scriptPath,
    babelrc: false,
    configFile: false,
    plugins: ["@babel/plugin-transform-modules-commonjs"],
  });
  const exports = {};
  new Function("exports", transformed?.code ?? "")(exports);
  return exports as T;
}
