import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function stageWithNpm(mobileRoot) {
  execSync("npm run stage:audio", { cwd: mobileRoot, stdio: "inherit" });
}

/**
 * Returns a function that empties the manifest. The old time stays, because `run` refuses an APK
 * that is older than the code. The line endings stay, because git compares the file size first.
 */
function createManifestReset(manifestPath) {
  const modifiedAt = fs.statSync(manifestPath).mtime;
  const lineEnding = fs.readFileSync(manifestPath, "utf8").includes("\r\n") ? "\r\n" : "\n";
  const emptyManifest = `${JSON.stringify({ bundled: false, files: [] }, null, 2)}\n`;
  return () => {
    fs.writeFileSync(manifestPath, emptyManifest.replaceAll("\n", lineEnding), "utf8");
    fs.utimesSync(manifestPath, modifiedAt, modifiedAt);
  };
}

/**
 * Runs `build` with every clip in the APK, or without any. The bundle needs a filled
 * `bundledAudioManifest.json`, but git tracks the empty one, so it is always put back: also after
 * a failure or Ctrl+C, and by the next build when the window was closed halfway.
 */
export function withStagedAudio({ mobileRoot, audio, stage = stageWithNpm }, build) {
  const manifestPath = path.join(mobileRoot, "src", "engine", "bundledAudioManifest.json");
  const clipsDir = path.join(mobileRoot, "android", "app", "src", "main", "assets", "audio");
  const resetManifest = createManifestReset(manifestPath);
  // Ctrl+C also reaches the child process: that one stops, and this one still restores.
  const surviveInterrupt = () => {};
  process.on("SIGINT", surviveInterrupt);
  try {
    if (audio) {
      console.log("[build] Do not commit now: bundledAudioManifest.json is changed until the end.");
      stage(mobileRoot);
    } else {
      resetManifest();
      fs.rmSync(clipsDir, { recursive: true, force: true });
    }
    return build();
  } finally {
    resetManifest();
    process.off("SIGINT", surviveInterrupt);
  }
}

const audioInfoPath = (apkPath) => `${apkPath}.json`;

/** Remembers next to the APK whether it has clips, so `run` can refuse before it boots. */
export function writeApkAudioInfo(apkPath, audio) {
  fs.writeFileSync(audioInfoPath(apkPath), `${JSON.stringify({ audio })}\n`, "utf8");
}

/** An APK without this information counts as one without audio. */
export function apkHasAudio(apkPath) {
  const infoPath = audioInfoPath(apkPath);
  return fs.existsSync(infoPath) && JSON.parse(fs.readFileSync(infoPath, "utf8")).audio === true;
}
