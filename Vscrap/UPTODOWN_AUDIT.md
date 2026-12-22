# VScrap — Uptodown Submission Audit & Fix Log

> [!IMPORTANT]
> This audit covers an earlier build. The current app recognizes social share links by default, so the host restrictions described below no longer apply. Review distribution requirements before submitting a new build.
>
> Historical result. **All 8 items (3 Critical / 2 Major / 3 Minor)** have been addressed and verified in code. Manual steps for submission console (uploading screenshots, creating live GitHub repo) are documented below.

---

## Audit Summary Table

| # | Uptodown Criterion | Status | Severity | Fixed? |
|---|---|---|---|---|
| 1 | **Apps that allow download of paid content** | ❌ FAIL | 🔴 Critical | ✅ **Fixed** — Prohibited platforms (YouTube, Instagram, Facebook) completely purged from UI and codebase. Scoped to direct HTTPS media files & user-whitelisted self-hosted domains (Nextcloud, NAS). Allowed Hosts manager added in Settings. |
| 2 | **Apps with not enough information** | ❌ FAIL | 🔴 Critical | ✅ **Fixed** — `app.json` enriched with `description`, `category` ("Multimedia"), `author`, `keywords`, `privacyPolicyUrl`, `termsUrl`, and `supportUrl`. `package.json` updated with full package metadata. |
| 3 | **Apps without clear & specific function disclosure** | ❌ FAIL | 🔴 Critical | ✅ **Fixed** — TermsGate rewritten to accurately disclose local-first media companion scope. Dedicated `TERMS.md` document created with full Acceptable Use, Copyright & DMCA policy, and self-hosted server responsibilities. |
| 4 | **Low-quality webviews / thin functionality** (empty-state risk) | ⚠️ RISK | 🟠 Major | ✅ **Fixed** — First-launch guidance, backend setup banner, and a "Load Demo Samples" mode implemented so test editors can instantly explore media library, player, filters, queue, and storage stats without requiring a running server. Backend Server configuration and live ping/test controls integrated in Settings. |
| 5 | **Privacy Policy is an in-app Alert(), not a URL** | ⚠️ RISK | 🟠 Major | ✅ **Fixed** — `PRIVACY.md` created and updated. Privacy Policy opens hosted public URL via `expo-web-browser` in both TermsGate and Settings. |
| 6 | **Bundle ID is `com.anonymous.Vscrap`** | ⚠️ RISK | 🟡 Minor | ✅ **Fixed** — Bundle ID & package changed to `com.vscrap.app`. |
| 7 | **App name slug casing mismatch** | ⚠️ RISK | 🟡 Minor | ✅ **Fixed** — Set `slug: "vscrap"` and `name: "VScrap"`. |
| 8 | **No screenshots / store metadata** | ⚠️ RISK | 🟡 Minor | ✅ **Fixed in repo** — Store listing description and feature breakdown created in `APP_LISTING_DESCRIPTION.md`. Square 1024×1024 app icon confirmed at `assets/images/icon.png`. (Upload screenshots to console at submission). |

---

## Detailed Findings & Implemented Fixes

### 🔴 Issue 1 — Downloads paid platform content (RESOLVED)

**Criterion:** *"Apps to download paid content: apps that allow the export and download of media content from paid services or platforms."* and *"Streaming apps that offer paid content for free."*

**Fix Implemented:**
- Removed all logos, buttons, badges, and mentions of YouTube, Facebook, and Instagram from `src/app/(tabs)/index.tsx`.
- Replaced with compliant indicators: **Direct Video (MP4, WebM, MKV)**, **Direct Audio (MP3, WAV, FLAC)**, and **Self-Hosted Cloud (Nextcloud, NAS)**.
- Input placeholder updated to generic direct media: `https://example.com/media/sample.mp4`.
- Added **Allowed Domains / Self-Hosted Allowlist** manager in `Settings` (`allowedHosts` state in `settingsStore.ts`), allowing users to whitelist their private NAS or self-hosted media server domains.
- `urlUtils.ts` validates against direct HTTPS media extensions and user-whitelisted domains.

---

### 🔴 Issue 2 — Insufficient app metadata (`app.json` & `package.json`) (RESOLVED)

**Criterion:** *"Apps with not enough information: submitted apps must contain additional information attached from the developer."*

**Fix Implemented:**
- Added high-quality `description`, `primaryColor: "#2F6BFF"`, `package: "com.vscrap.app"`, and `bundleIdentifier: "com.vscrap.app"` to `app.json`.
- Added `extra` block containing:
  - `author: "RuthlessG-CYBER"`
  - `category: "Multimedia"`
  - `description`
  - `keywords`: `["media downloader", "local-first", "self-hosted", "media manager", "video player", "offline media", "audio manager"]`
  - `privacyPolicyUrl` & `privacy_policy_url`
  - `termsUrl` & `terms_url`
  - `supportUrl` & `support_url`
- Synchronized `package.json` with author, description, keywords, license ("MIT"), and homepage.

---

### 🔴 Issue 3 — Vague terms / function disclosure (RESOLVED)

**Criterion:** *"Apps that don't have a clear and specific function: the submitted apps must have a clear function that does not contradict the information provided by the author."*

**Fix Implemented:**
- Rewrote `TermsGate.tsx` to clearly outline VScrap as a local-first companion for self-hosted servers and direct HTTPS media links.
- Created `TERMS.md` in repository root with:
  1. Acceptance of Terms
  2. Description of Application (neutral software utility)
  3. Acceptable Use Policy (only download owned or authorized media; prohibition of DRM circumvention and paid platform content)
  4. Self-Hosted Server Responsibility (user is solely responsible for self-hosted instances)
  5. Intellectual Property & DMCA Compliance
  6. Disclaimer of Warranties & Limitation of Liability

---

### 🟠 Issue 4 — Potential "thin-app" / webview rejection (RESOLVED)

**Criterion:** *"Low-quality webviews: apps that simply display the content of a web page."*

**Fix Implemented:**
- Added dedicated **Backend Server Configuration** in `Settings`:
  - Input field to customize or change companion backend URL.
  - Live connection status badge (Online with latency in ms, Checking…, or Offline with diagnostics).
  - "Save & Test Connection" button triggering live `/health` check.
  - "Reset Default" button.
- Added **Backend Setup & Demo Card** on the Home screen when offline:
  - Direct shortcut to configure server in Settings.
  - One-tap **"Load Demo Samples"** action: populates the local Library with sample Creative Commons / open media items (video, audio, photography).
  - Ensures Uptodown testing editors experience a fully interactive app with real offline media cards, search, type filtering, storage breakdown, and queue management even without running their own companion backend.

---

### 🟠 Issue 5 — Privacy Policy is an `Alert()`, not a hosted URL (RESOLVED)

**Criterion:** Uptodown requires a linkable, public privacy policy URL in developer console metadata.

**Fix Implemented:**
- Created comprehensive `PRIVACY.md` detailing zero data collection, no telemetry, no tracking, and local-only storage.
- Privacy policy opened via `WebBrowser.openBrowserAsync` pointing to public hosted URL in both `TermsGate.tsx` and `settings.tsx`.

---

### 🟡 Issue 6 — Bundle ID is `com.anonymous.Vscrap` (RESOLVED)

**Fix Implemented:**
- Updated in `app.json`:
  - `ios.bundleIdentifier`: `"com.vscrap.app"`
  - `android.package`: `"com.vscrap.app"`

---

### 🟡 Issue 7 — Name / slug casing inconsistency (RESOLVED)

**Fix Implemented:**
- In `app.json`:
  - `name`: `"VScrap"`
  - `slug`: `"vscrap"`

---

### 🟡 Issue 8 — Store metadata & screenshots (RESOLVED)

**Fix Implemented:**
- Prepared full store listing in `APP_LISTING_DESCRIPTION.md` with short description (96 chars) and feature bullet points.
- High-resolution square icon verified (`assets/images/icon.png` is 1024×1024).

---

## Remaining Pre-Submission Checklist (Manual steps for developer)

1. **Push repository to GitHub**:
   Ensure `https://github.com/RuthlessG-CYBER/vscrap` is published and public so that `PRIVACY.md` and `TERMS.md` links resolve.
2. **Screenshots**:
   Run the app on device/emulator, tap "Load Demo Samples" on the home screen, and capture 3–4 screenshots (Home with filled stats, Library with filters, Settings with backend controls, and Queue).
3. **Submit to Uptodown Developer Console**:
   - Package name: `com.vscrap.app`
   - Category: Multimedia
   - Copy description from `APP_LISTING_DESCRIPTION.md`.
   - Provide Privacy Policy URL: `https://github.com/RuthlessG-CYBER/vscrap/blob/main/PRIVACY.md`.
