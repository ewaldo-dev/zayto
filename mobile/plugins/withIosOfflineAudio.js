const fs = require("fs");
const path = require("path");
const { withXcodeProject, WarningAggregator } = require("expo/config-plugins");

const AUDIO_DIR_NAME = "audio";

/**
 * Expo config plugin that registers a staged iOS offline audio folder reference
 * (`ios/audio`) in Xcode's Copy Bundle Resources phase.
 *
 * Using a folder reference avoids bloating the Metro JS bundle and avoids adding
 * thousands of individual MP3 entries to `project.pbxproj`. Safely no-ops when
 * `ios/audio` has not been staged (for example, local dev or Android-only builds).
 *
 * Known limitation: `mobile/ios/` is gitignored and wiped by `prebuild --clean`,
 * so EAS cloud builds will not include `ios/audio` until build-time staging is added.
 */
function withIosOfflineAudio(config) {
  return withXcodeProject(config, (modConfig) => {
    const projectRoot = modConfig.modRequest.projectRoot;
    const iosAudioDir = path.join(projectRoot, "ios", AUDIO_DIR_NAME);

    if (!fs.existsSync(iosAudioDir)) {
      return modConfig;
    }

    const xcodeProject = modConfig.modResults;
    const hasAudioRef = xcodeProject.hasFile(AUDIO_DIR_NAME);
    if (hasAudioRef) {
      return modConfig;
    }

    const firstTarget = xcodeProject.getFirstTarget();
    const targetUuid = firstTarget ? firstTarget.uuid : undefined;
    const firstProject = xcodeProject.getFirstProject();
    const groupKey = firstProject?.firstProject?.mainGroup;

    if (targetUuid && groupKey) {
      xcodeProject.addResourceFile(
        AUDIO_DIR_NAME,
        {
          lastKnownFileType: "folder",
          target: targetUuid,
        },
        groupKey
      );
    } else {
      WarningAggregator.addWarningIOS(
        "withIosOfflineAudio",
        "ios/audio exists but no Xcode target or main group was found; offline audio is not bundled."
      );
    }

    return modConfig;
  });
}

module.exports = withIosOfflineAudio;
