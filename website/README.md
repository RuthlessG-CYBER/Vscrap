# VScrap website

A Next.js showcase website exported as a static site for Cloudflare Workers
Static Assets, deployed with Wrangler. The
Android APK is hosted separately as a GitHub Release asset. The website does
not require the media backend; its interactive app preview uses sample media.

## Local development

Requires Node.js 20.9 or newer. Cloudflare builds use Node.js 22.

```sh
cd website
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3001. Stop the server with Ctrl+C. The website reads
`ANDROID_DOWNLOAD_URL` from `.env.local` and uses it for **Download for Android**.

## 1. Android release download

The configured URL points to the `app-release.apk` asset on release `v1.0.0`:

```text
https://github.com/RuthlessG-CYBER/Vscrap/releases/download/v1.0.0/app-release.apk
```

This is a version-specific URL. When publishing another app version, upload the
APK to its GitHub release, then update `ANDROID_DOWNLOAD_URL` and rebuild the
website. No GitHub token is needed for public downloads.

The APK is not bundled in `public/`: Cloudflare Pages limits individual assets
to 25 MiB, while this APK is approximately 99 MiB.

## 2. Deploy with Wrangler

Wrangler is installed as a development dependency. From the repository root:

```sh
cd website
npm install
cp .env.example .env.local  # Only if .env.local does not already exist.
npm run cf:login
npm run deploy
```

The login command opens Cloudflare's authorization page. After signing in,
`npm run deploy` builds the Next.js static export and publishes `out/` using
`wrangler.jsonc`. Wrangler prints the deployed `https://vscrap.<account>.workers.dev`
URL. If you belong to multiple Cloudflare accounts, select the intended account
when prompted, or set `CLOUDFLARE_ACCOUNT_ID` in your shell environment.

The project name is `vscrap`; change `name` in `wrangler.jsonc` if you need a
different Worker name. The configuration serves assets directly, including the
exported `404.html` for missing pages. No server entry point or Next.js adapter
is required for this static export. GitHub continues to serve the APK.

To validate the build and deployment configuration without publishing:

```sh
npm run deploy:check
```

For future updates, run `npm run deploy` again. To connect a custom domain,
open the deployed Worker in Cloudflare and add a domain under **Settings →
Domains & Routes**.

### Automatic deployments from GitHub

In Cloudflare **Workers & Pages**, create or connect a **Worker** to the GitHub
repository and use:

| Setting                                   | Value                                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------ |
| Repository                                | `RuthlessG-CYBER/Vscrap`                                                             |
| Production branch                         | `master`                                                                             |
| Root directory                            | `website`                                                                            |
| Build command                             | Leave empty; Wrangler's build hook runs `npm run build`                              |
| Deploy command                            | `npm run deploy`                                                                     |
| Build environment: `NODE_VERSION`         | `22`                                                                                 |
| Build environment: `ANDROID_DOWNLOAD_URL` | `https://github.com/RuthlessG-CYBER/Vscrap/releases/download/v1.0.0/app-release.apk` |

Set the download URL as a **build environment variable**, because `.env.local`
is ignored by Git and the link is embedded during the Next.js build. Setting a
runtime Worker variable alone does not update the exported HTML. Do not upload
an APK with the static site or copy it back into `public/`.

`next start` is not supported for static exports. Use `npm run dev` for local
Next.js development. Deploying with Wrangler does not start a local server.

## Configuration and checks

Download URLs must use HTTPS. These variables are read at build time:

- `ANDROID_DOWNLOAD_URL`: public GitHub Release asset URL.
- `IOS_DOWNLOAD_URL`: optional public App Store URL.

If a URL is absent or invalid, the site displays the corresponding unavailable
state. The build does not verify whether a remote asset has been published;
check the release link before deploying. No GitHub token is needed for public
release downloads. Rebuild after changing the URL. This version-specific link remains on `v1.0.0`
until you configure a different release URL.

```sh
npm run lint
npm run typecheck
npm run build
```

Keep release APKs outside `public/`. The root `.gitignore` excludes
`.local-releases/` and `website/public/downloads/*.apk`; the native release
build remains in the mobile project. Removing the previously committed APK
from the current tree does not remove it from existing Git history.

References:

- [GitHub release download links](https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases)
- [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/get-started/)
- [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [Cloudflare Pages file limits](https://developers.cloudflare.com/pages/platform/limits/)
