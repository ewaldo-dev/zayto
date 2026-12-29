# DevOps, CI/CD & Hybrid Release Pipeline

Zayto uses a **Hybrid €0/month CI/CD architecture**:
- **CI (`ci.yml`):** Fast quality gates on GitHub Actions `ubuntu-latest` for both `mobile/` (`check:arch`, ESLint, `format:check`, `typecheck`, Jest) and `scraper/` (Ruff lint + Bandit `S` security rules + Ruff format + `pytest`) on every PR and push to `main`.
- **Auto-Fix (`autofix.yml`):** Automatically runs `eslint --fix` and `ruff check --fix` + `ruff format` on same-repo PRs and pushes any fixes back to the PR branch.
- **Security (`security.yml`):** Cross-language SAST (Semgrep OSS), secret scanning (Gitleaks OSS), and dependency auditing (`npm audit` + `pip-audit`) on every PR, push to `main`, and weekly schedule.
- **CD Preview (`cd-preview.yml`):** On-demand (`workflow_dispatch`) standalone offline Android Preview APK built via `expo prebuild` + Gradle on `ubuntu-latest` (zero automatic build overhead on normal `main` merges).
- **CD Play Internal (`cd-play-internal.yml`):** On-demand (`workflow_dispatch` on `main`, `production` environment) signed offline Play Store `.aab` uploaded strictly as a private GitHub Actions Artifact (no public GitHub Release or Git tag). Shares `.github/actions/android-signed-build` with `release.yml`.
- **Release (`release.yml`):** Triggered by semantic version tags (`v*.*.*`):
  - **Pre-release tags (`v1.0.0-beta.1`):** Runs in the isolated `preview` GitHub Environment (without production keystore secrets or `SENTRY_AUTH_TOKEN`), publishes a debug-signed standalone offline Android `.apk` as a GitHub Pre-release via `.github/actions/android-signed-build` (`signing_mode: debug`), and skips EAS iOS to preserve free credits.
  - **Production tags (`v1.0.0`):** Verifies `origin/main` ancestry in `verify-meta` and runs `verify-mobile` + `verify-scraper` in parallel before entering the `production` GitHub Environment, requires production keystore secrets, builds a signed offline Android `.apk` + Play Store `.aab` + `SHA256SUMS.txt` on GitHub Releases, and optionally triggers an **EAS Free** iOS production build when `EXPO_TOKEN` is set.

```mermaid
flowchart LR
    PR["Pull Request / Push -> main"] --> CI["ci.yml (mobile-ci + scraper-ci)"]
    MAN["Manual (Run workflow)"] --> CD["cd-preview.yml -> Preview APK Artifact"]
    MAN --> PLAY["cd-play-internal.yml -> Private Signed AAB Artifact"]
    BETA["Tag v1.0.0-beta.1"] --> REL["release.yml (parallel verify gates)"]
    PROD["Tag v1.0.0"] --> REL
    REL -->|"preview env"| R_PRE["android-prerelease: Debug Offline APK (no prod secrets)"]
    REL -->|"production env (main)"| R_AND["android-release: Signed Offline APK (+ Play AAB)"]
    PLAY -->|"shared action (release)"| ACT[".github/actions/android-signed-build"]
    R_PRE -->|"shared action (debug)"| ACT
    R_AND -->|"shared action (release)"| ACT
    REL -->|"production env (main)"| R_IOS["ios-eas-release (EAS Free, production tags only)"]
    R_PRE --> GH_REL["GitHub Release (1-tap Android APK download)"]
    R_AND --> GH_REL
```

---

## 1. Branch Protection Setup (`main`)

A ready-to-import GitHub Ruleset is stored at [`.github/rulesets/main-protection.json`](../.github/rulesets/main-protection.json).

1. Open **GitHub Repository -> Settings -> Rules -> Rulesets**.
2. Click **New ruleset -> Import a ruleset** and select `.github/rulesets/main-protection.json`.
3. Click **Create**.

Enforced rules on `main`:
- Pull request required before merging (no direct pushes).
- Required passing checks: `mobile-ci` and `scraper-ci` (branch must be up to date with `main`).
- Force-push and branch deletion blocked.

> [!NOTE]
> GitHub Rulesets are free on public repositories. Private repositories require GitHub Pro.

---

## 2. One-Time Android Release Signing Setup

`cd-preview.yml` works immediately with zero secrets (debug-signed standalone APK). For `cd-play-internal.yml` and `release.yml` to build signed production APKs and Google Play AABs, generate one upload keystore locally and store it in the **`production` GitHub Environment** secrets:

### Generate the Keystore (Windows PowerShell)
```powershell
keytool -genkeypair -v -storetype PKCS12 `
  -keystore zayto-release.keystore `
  -alias zayto-upload `
  -keyalg RSA -keysize 2048 -validity 10000
```

### Encode to Base64 (Windows PowerShell)
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("zayto-release.keystore")) | Set-Clipboard
```

> [!CAUTION]
> Keep `zayto-release.keystore` backed up securely outside the repository (it is gitignored via `*.keystore`). Losing it prevents publishing updates to an existing Google Play listing.

### Required GitHub Environment Secrets (`production`)
Add these under **Settings -> Environments -> `production` -> Environment secrets** (or repository secrets if not scoped to an environment; `EXPO_PUBLIC_SENTRY_DSN` may also be added to `preview`):

| Secret Name | Required For | Value |
| :--- | :--- | :--- |
| `ANDROID_KEYSTORE_BASE64` | `cd-play-internal.yml`, `release.yml` (Android) | Base64 output from the PowerShell command above |
| `ANDROID_KEYSTORE_PASSWORD` | `cd-play-internal.yml`, `release.yml` (Android) | Keystore password chosen during `keytool` |
| `ANDROID_KEY_ALIAS` | `cd-play-internal.yml`, `release.yml` (Android) | Key alias (e.g. `zayto-upload`) |
| `ANDROID_KEY_PASSWORD` | `cd-play-internal.yml`, `release.yml` (Android) | Key password (same as keystore password for PKCS12) |
| `EXPO_PUBLIC_SENTRY_DSN` | `cd-play-internal.yml`, `release.yml` (optional) | Sentry client DSN embedded at build time |
| `SENTRY_AUTH_TOKEN` | `cd-play-internal.yml`, `release.yml` (optional) | Sentry auth token for release sourcemap upload |
| `SENTRY_ORG` | `cd-play-internal.yml`, `release.yml` (optional) | Sentry organization slug |
| `SENTRY_PROJECT` | `cd-play-internal.yml`, `release.yml` (optional) | Sentry project slug |
| `EXPO_TOKEN` | `release.yml` (iOS, optional) | Expo access token from `expo.dev/accounts/[user]/settings/access-tokens` |

---

### Signing Keys and Update Paths

| Build | Signing key | In-place update to v1.0.0 |
|---|---|---|
| GitHub beta APK (`v*-beta.*`) | Debug | No: export, uninstall, install, import. `beta.9` and older have no export; update them to a newer beta APK first |
| Play test and Play production | Play App Signing key (upload signed with the release keystore) | Yes, within Google Play |
| GitHub v1.0.0 APK | Release keystore | Only between GitHub release APKs, unless its SHA-256 matches the Play App Signing key |

Compare the SHA-256 of the Play App Signing key (Play Console) with the release keystore before announcing v1.0.0. Current testers use the Google Play test track and need no reinstall.

**Before v1.0.0:** export from the Play test build, reinstall it from Google Play, and import the file. Only when another GitHub beta APK is published: also export from that debug-signed APK, import into a release-signed build, and state the uninstall requirement in its release notes.

### Google Play Declarations for Progress Backup

- **Permissions:** none added. The system file picker needs no storage permission; keep `READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE` in `blockedPermissions`.
- **Data safety:** keep the existing answers (Sentry crash data and voluntary feedback only). Saved files and OS backups go to a location or cloud account the learner controls, never to Zayto. Google's form help does not mention Auto Backup explicitly, so this is our interpretation.
- **Privacy policy:** publish version 1.5 on GitHub Pages before rolling out the build.

---

## 3. Cutting a Release

1. Ensure `main` is green in `ci.yml`.
2. Create and push a semantic version tag:
   ```bash
   git checkout main
   git pull
   git tag v1.0.0
   git push origin v1.0.0
   ```
3. `release.yml` automatically:
   - Re-runs `mobile-ci` and `scraper-ci`.
   - Syncs `app.json` version (`1.0.0`) and monotonic `versionCode` (UTC minutes since 2024-01-01, shared across `cd-play-internal.yml` and `release.yml` so Play Store tracks never collide).
   - Builds `zayto-v1.0.0.apk` (standalone offline install) and `zayto-v1.0.0.aab` (Google Play) on `ubuntu-latest`.
   - Publishes a **GitHub Release** with auto-generated release notes and `SHA256SUMS.txt`.
   - Triggers `eas build --platform ios --profile production` on the EAS Free tier if `EXPO_TOKEN` is configured (otherwise skips cleanly).

### Building a Play Internal AAB (`cd-play-internal.yml`)

1. Open **GitHub Actions -> CD Play Internal (Signed AAB) -> Run workflow** on `main` (or any commit that is an ancestor of `origin/main`).
2. Leave `version` empty to automatically use `expo.version` from `mobile/app.json`, or enter a strict semver override (e.g. `1.0.0`).
3. Leave `version_code` empty to auto-generate monotonic UTC minutes since `2024-01-01`, or supply an explicit positive integer (`1..2100000000`).
4. Once `verify-meta`, `verify-mobile`, `verify-scraper`, and `android-play-internal` complete, download `zayto-play-internal-aab-<version>-<versionCode>` (containing the signed `.aab` and `SHA256SUMS.txt`, retained for 14 days) from the workflow run artifacts.

---

## 4. Offline Scope of Release Builds

Standalone Android APK/AAB builds are **100% offline out of the box** (airplane-mode ready, no Expo Go or Metro):
- **App bundle & fonts:** Full React Native JS bundle + Noto Sans & Noto Sans Syriac Western (Serto) fonts.
- **Database:** `mobile/assets/database/surayt.db` (24 lessons across Part 1 & Part 2, 3,732 words, 1,222 verb conjugations, 147 sentences, 31 alphabet letters, 20 vowels, 37 grammar sections, 24 culture notes, 10 Qëryono reading texts, 201 exercises) imported via `expo-sqlite` (`PRAGMA user_version = 2`, `content_version = 3`).
- **Pronunciation Audio (2,655 verified MP3s, ~114 MB):** Staged dynamically during CI via `scraper/bundle_offline_audio.py` (cached by `hashFiles('scraper/surayt_seed.json')`, 0 MB of MP3s committed in Git) into `mobile/android/app/src/main/assets/audio/` with a generated `bundledAudioManifest.json`. `suraytAudio` plays `asset:///audio/<filename>.mp3` directly on Android standalone builds and seamlessly falls back to remote URLs (and `audioAltUrl`) in Expo Go / web.

---

## 5. Docker & DevContainer (Local CI Parity)

Zayto ships slim multi-stage Dockerfiles (`mobile/Dockerfile`, `scraper/Dockerfile`), `docker-compose.yml`, and a unified `.devcontainer/` (Node 22, Python 3.11, `uv`, `sqlite3`, `gh` CLI, OpenJDK 17) matching the exact GitHub Actions `ubuntu-latest` runtime versions.

### Run CI Checks Locally Inside Linux Containers
```bash
# Validate Compose syntax
docker compose config --quiet

# Run mobile architecture guard + typecheck + Jest in Linux (node:22-bookworm-slim)
docker compose --profile test run --rm --build mobile-test

# Run scraper pytest suite in Linux (python:3.11-slim + uv)
docker compose --profile test run --rm --build scraper-test
```

### Run Expo Metro in Docker
```bash
# Optional: set REACT_NATIVE_PACKAGER_HOSTNAME=<your-LAN-IP> in .env for Expo Go on a physical phone
docker compose up --build mobile
```

### DevContainer
Open the repository root in VS Code / Antigravity (with Dev Containers extension) or GitHub Codespaces and select **Reopen in Container**. `postCreateCommand` automatically installs both `mobile` (`npm ci`) and `scraper` (`uv venv` + `requirements.txt`).

---

## 6. Static Legal & Support Site (`site/`)

The bilingual static website in `site/` (Dutch + English overview, support FAQ, GDPR privacy policy, and terms of use) is deployed automatically to GitHub Pages via `.github/workflows/pages.yml` on pushes to `main`.

### Pending Website Follow-ups
Keep internal follow-up items here rather than inside public HTML comments:
- **Voluntary donations notice (`site/voorwaarden/index.html` and `site/en/terms/index.html`, Section 2):** Add a voluntary donations paragraph and non-ANBI tax notice once a donation website is active.
- **Supported devices list (`site/support/index.html` and `site/en/support/index.html`):** Android smartphones and Android tablets are listed as supported; update the FAQ entry once iPhone (iOS) and iPad releases are live.


