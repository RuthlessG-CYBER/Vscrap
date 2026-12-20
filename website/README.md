# VScrap website

A standalone Next.js App Router website for the VScrap mobile app. Requires Node.js 20.9 or newer.

```sh
cd website
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3001. This port avoids the mobile backend’s default port.

## Enable app downloads

Set `ANDROID_DOWNLOAD_URL` in `.env.local` (or your deployment’s environment) to the public HTTPS URL of your Android APK. Alternatively place the actual APK at `public/downloads/vscrap.apk`. The download button appears when either is available. The release APK is included at `public/downloads/vscrap.apk`, so Android downloads work without environment configuration. Replace that file when publishing a new app release. If neither a local APK nor a hosted URL is available, the site shows the pending release state and links to GitHub releases. External URLs must use HTTPS. For a download hosted on another domain, configure that host’s Content-Disposition header if you want to force a file download.

Optionally set `IOS_DOWNLOAD_URL` to a public HTTPS App Store URL. Rebuild and redeploy after changing download settings or adding an APK; the homepage is rendered at build time. APK files in public/ are shipped with the deployment, so use an external download host if your provider has upload limits.

## Check and deploy

```sh
npm run lint
npm run typecheck
npm run build
npm start
```

Deploy `website/` as the project root on a Next.js hosting provider. No connection to the media backend is needed for the showcase website. The illustrated app preview uses sample media and does not start actual media downloads.
