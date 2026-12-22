# VScrap

VScrap is a mobile media companion with an Expo / React Native app, a Python
FastAPI backend, and a Next.js showcase website where visitors can download the
Android release APK.

Paste a supported media link, choose an available format, track downloads, and
browse saved files in your local library. No end-user account is required.
Only download media you own or have permission to save.

## Features

- **Media downloads:** direct HTTPS media files and supported share links, with
  available video and audio format options.
- **Download queue:** progress tracking and controls for managing transfers.
- **Local library:** search, filter, open, and share downloaded media, with an
  option to save completed downloads to the device gallery.
- **Preferences:** light, dark, and system appearance, download settings, and a
  configurable backend URL.
- **Showcase website:** responsive landing page, interactive sample app preview,
  feature highlights, FAQs, and Android APK downloads.

The app accepts public HTTPS share links from YouTube (including youtu.be),
Instagram, Facebook (including fb.watch), TikTok, X and Twitter. Paste one link
or a caption containing one link. Choose a video resolution or MP3 bitrate.
If the source only offers silent video, the app labels it **No sound**.
Availability depends on the post and the backend's network.

Redeploy the backend and rebuild the mobile app for these defaults. On an older
APK, add each domain you need under **Settings → Allowed Domains** and set the
updated **Backend URL**. See the [backend setup and link checks](backend/README.md).

## Project layout

```text
.
├── Vscrap/                 Expo / React Native mobile app
│   ├── src/                Screens, components, stores, and services
│   └── assets/             App icons and artwork
├── backend/                FastAPI API and media processing
│   ├── app/                Routes, configuration, and download services
│   ├── Dockerfile          Backend container with ffmpeg
│   └── render.yaml         Render deployment blueprint
├── website/                Next.js showcase and app download website
│   ├── app/                Landing page, layout, and styles
│   ├── components/         Interactive sample app preview
│   └── public/             Static icons and artwork
└── docs/                   Local notes (excluded from Git)
```

Directory names are case-sensitive: the mobile project is `Vscrap/`.

## Run locally

You can run the showcase website on its own. Media downloads inside the mobile
app require a running backend.

### Showcase website

Use Node.js 20.9 or newer and npm:

```bash
cd website
npm install
npm run dev
```

Open [http://localhost:3001](http://localhost:3001). The website runs on port
`3001`, leaving port `3000` available for the backend. Its interactive preview
uses sample media rather than making requests to the backend.

### Backend

Use Python 3.12, Node.js 24 and ffmpeg with ffprobe. From the repository root, run

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install --pre -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 3000
```

Check [http://localhost:3000/health](http://localhost:3000/health) for service
status. FastAPI's interactive API documentation is available at
[http://localhost:3000/docs](http://localhost:3000/docs).

The local command explicitly selects port `3000`. The Docker deployment uses
`PORT` when supplied and otherwise listens on `8000`.

### Mobile app

In another terminal, from the repository root:

```bash
cd Vscrap
npm install
npm start
```

Open the app on your device or emulator and set **Settings → Backend URL** to
an address it can reach:

| Device                                | Local backend address                |
| ------------------------------------- | ------------------------------------ |
| Physical phone on the same network    | `http://<your-computer-LAN-IP>:3000` |
| Android emulator                      | `http://10.0.2.2:3000`               |
| iOS simulator on the backend computer | `http://localhost:3000`              |

For production builds, set `EXPO_PUBLIC_API_URL` to the deployed backend's HTTPS
URL before building, or enter the URL in the app's settings after installation.

## Android app downloads

The website links to the APK hosted on **GitHub Releases**, while **Cloudflare
Workers Static Assets** hosts the static showcase. The approximately 99 MiB APK is kept outside
the static website deployment.

The configured download is the `app-release.apk` asset on release `v1.0.0`:

```text
https://github.com/RuthlessG-CYBER/Vscrap/releases/download/v1.0.0/app-release.apk
```

Copy `website/.env.example` to `website/.env.local` for local development, or
set the following in Cloudflare's build environment:

```dotenv
ANDROID_DOWNLOAD_URL=https://github.com/RuthlessG-CYBER/Vscrap/releases/download/v1.0.0/app-release.apk
# Optional: set this when a public App Store release is available.
IOS_DOWNLOAD_URL=
```

The website reads this environment variable at build time and uses it for
**Download for Android**. If no valid HTTPS URL is configured, it shows the
pending release state. The link is pinned to `v1.0.0`; after publishing a new
GitHub Release, update the URL and rebuild the website.

Open the downloaded APK on an Android device and follow the installation
prompts. Configure **Settings → Backend URL** if the build has no server
address. Release artifacts are preserved locally in the ignored
`.local-releases/` folder rather than bundled with the website.

## Configuration

Local backend settings belong in `backend/.env`; local website settings belong
in `website/.env.local`.

| Setting                | Component                 | Purpose                                         |
| ---------------------- | ------------------------- | ----------------------------------------------- |
| `EXPO_PUBLIC_API_URL`  | Mobile app                | Backend base URL embedded at build time         |
| `ALLOWED_ORIGINS`      | Backend                   | Comma-separated browser origins allowed by CORS |
| `YTDLP_COOKIES_FILE` | Backend | Optional cookie jar path; use `/etc/secrets/cookies.txt` for a Render Secret File |
| `YTDLP_USER_AGENT`     | Backend                   | Optional browser User-Agent for extraction      |
| `PORT`                 | Backend Docker deployment | HTTP port; defaults to `8000`                   |
| `ANDROID_DOWNLOAD_URL` | Website                   | Public HTTPS GitHub Release APK URL             |
| `IOS_DOWNLOAD_URL`     | Website                   | Optional public HTTPS App Store URL             |

Set `YTDLP_COOKIES_FILE` to a Netscape-format session cookie file. Without an
override, the backend checks `backend/cookies.txt`, then Render's
`/etc/secrets/cookies.txt`. On Render, add a Secret File named `cookies.txt` and
set `YTDLP_COOKIES_FILE=/etc/secrets/cookies.txt`. Each extraction uses a private
writable copy, leaving the original secret unchanged. Keep cookies and credentials out of source control. These
cookies are used by the backend extractor, not as an end-user login system.
The `.gitignore` excludes cookies, local environment files, dependencies,
generated build output, and local notes.

## API

The mobile app creates a preparation job, polls its progress, then transfers
the finished media file to the device.

| Method   | Path                               | Purpose                                                                   |
| -------- | ---------------------------------- | ------------------------------------------------------------------------- |
| `GET`    | `/health`                          | Service status (`/` is also supported)                                    |
| `POST`   | `/api/download/formats`            | List available video and audio formats                                    |
| `POST`   | `/api/download/info`               | Read media metadata                                                       |
| `POST`   | `/api/download/jobs`               | Create a media preparation job                                            |
| `GET`    | `/api/download/jobs/{job_id}`      | Check job status and progress                                             |
| `GET`    | `/api/download/jobs/{job_id}/file` | Transfer a completed file                                                 |
| `DELETE` | `/api/download/jobs/{job_id}`      | Cancel a job                                                              |
| `GET`    | `/api/download/stream`             | Compatibility download using `url` and optional `format` query parameters |

The formats endpoint accepts `{ "url": "https://your-media-host.example/video.mp4" }`.
The info and job creation endpoints also accept an optional `format`, such as
`"video:720"`. Use a format returned for the source URL.

Temporary backend files are removed after delivery or expiry; the configured
expiry is 15 minutes. See [backend documentation](backend/README.md) for the
compatibility routes and implementation details.

## Production deployment

### Backend on Render

The existing [Render blueprint](backend/render.yaml) builds
[`backend/Dockerfile`](backend/Dockerfile), which installs Python dependencies
alongside Node.js 24 and ffmpeg, then runs Uvicorn. Import the repository as a Render Blueprint and
select `backend/render.yaml` when prompted for its location. The health check
uses `/health`.

Use the deployed HTTPS service URL in the mobile app. Configure
`ALLOWED_ORIGINS` if a browser client needs API access. Backend temporary files
are ephemeral; downloaded files are kept by the mobile app on the device.

### Showcase website with Wrangler

The repository includes `website/wrangler.jsonc`, configured to deploy the
Next.js static export with Cloudflare Workers Static Assets. From the
repository root:

```bash
cd website
npm install
cp .env.example .env.local  # Only if .env.local does not already exist.
npm run cf:login
npm run deploy
```

Wrangler's build hook runs `npm run build` before uploading `website/out/`.
The APK download URL is read from `.env.local` at build time. Wrangler prints
the deployed `https://vscrap.<account>.workers.dev` address. To check the build
and deployment configuration without publishing, run `npm run deploy:check`.

For automatic GitHub deployments, connect the Worker to this repository with
production branch `master`, root directory `website`, deploy command
`npm run deploy`, and no separate build command (Wrangler handles it). Set
`NODE_VERSION=22` and `ANDROID_DOWNLOAD_URL` in the build environment; local
`.env.local` files are not committed to Git.

Use `npm run dev` for local development; static exports do not use `next start`.
GitHub serves the release APK, so the website needs neither R2 nor a running
media backend.

See [website documentation](website/README.md) for the complete Wrangler setup,
and [backend documentation](backend/README.md) for backend setup details.
