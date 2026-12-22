# VScrap Backend

FastAPI backend for VScrap. `yt-dlp` resolves supported social share URLs and
downloads video or audio; ffmpeg merges/transcodes media. Direct media file URLs
are accepted for common image, video, and audio extensions. Use it only for
content you own or are authorized to download.

## Code layout

- `main.py`: stable Uvicorn entry point (`uvicorn main:app`).
- `app/main.py`: FastAPI app factory, middleware, and lifecycle.
- `app/api/`: route handlers and request schemas.
- `app/core/`: environment configuration and URL safety checks.
- `app/services/extractor.py`: yt-dlp options, extraction, format selection,
  and temporary file creation.
- `app/services/download_jobs.py`: job state, progress, cancellation, and cleanup.
- `app/services/media.py`: media metadata shaping and file responses.
- `downloader.py`: small compatibility re-export for older scripts.

## Deploy on Render

1. Push the repository to GitHub.
2. In Render, select **New > Blueprint** and choose this repository.
3. Select `backend/render.yaml` as the blueprint file if Render does not find it
   automatically. The blueprint builds `backend/Dockerfile` and checks `/health`.
4. After deployment, copy the service's HTTPS URL into the app's existing
   **Settings > Backend URL** field.

No Cobalt service is needed. Render's free plan may spin down while idle; its
first request after idle can take longer. Its local download directory is
ephemeral, and completed files are deleted after they are sent or after 15
minutes.

## Run locally

```bash
python -m venv .venv
. .venv/bin/activate
pip install --pre -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 3000
```

Install ffmpeg (including ffprobe) for merging, conversion and output checks.
Use Node.js 24 on the backend host for YouTube. The Dockerfile includes both.
The [yt-dlp runtime guide](https://github.com/yt-dlp/yt-dlp/wiki/EJS) explains
the JavaScript runtime and EJS dependency. The pinned yt-dlp package installs
EJS through its default extras and includes curl-cffi for supported extractors.

## Check a share link

Use the original public post, reel, Short or video URL. The app also accepts a
caption containing a single URL. The API takes the URL alone. Facebook
`/share/`, `fb.watch` and Instagram `/share/` links are resolved without session
cookies. The resolver checks up to four redirects or canonical links within
the same platform. If a short link requires sign-in, try the full public post URL.
For a multi-video post the backend requests the first entry only.

With the server running locally, set `MEDIA_URL` to a public video you have
permission to save, then run

```bash
curl -sS http://localhost:3000/api/download/formats \
  -H 'Content-Type: application/json' \
  -d "{\"url\":\"$MEDIA_URL\"}"
```

A successful response lists the available format IDs. Use an ID from that
response in `/api/download/jobs`. The app reuses the preview title and duration
to avoid an extra metadata request. Jobs resolve fresh media URLs. The backend
verifies each MP3 with ffprobe. If a source omits codec metadata, an MP3 option
may appear before the backend can verify that a usable audio track exists.

A healthy server can still receive a refusal from a platform. Check the same
link from the deployed backend. A private post, rate limit, unavailable
soundtrack or hosting-network restriction can prevent a download. Keep session
files private. Anyone who can call this API can request downloads using its
configured session, so keep session-enabled deployments access-controlled.

If Instagram returns HTML instead of JSON during extraction with a cookie
file, VScrap retries once with a fresh public client, without the saved
cookies or custom User-Agent. This applies to previews, video and MP3 jobs.
If the public request also returns no media, check the link in a signed-out
browser. A successful browser check does not guarantee availability from the
server's network. The backend never changes the original cookie file.

## Routes

The app keeps using these routes:

- `GET /health`
- `POST /api/download/formats` with `{ "url": "..." }`
- `POST /api/download/info` with `{ "url": "...", "format": "video:720" }`
- `POST /api/download/jobs` with `{ "url": "...", "format": "video:720" }`
- `GET /api/download/jobs/{job_id}` for live preparation progress
- `GET /api/download/jobs/{job_id}/file` to transfer the completed file
- `DELETE /api/download/jobs/{job_id}` to cancel a job

For compatibility with the supplied FastAPI sample, these routes are also
available:

- `POST /info` with `{ "url": "..." }`
- `POST /download/video` with `{ "url": "...", "format_id": "..." }`
- `POST /download/audio` with `{ "url": "..." }`

The app polls the job endpoint while yt-dlp prepares the media, then downloads
the completed file into the phone's local document storage. The backend keeps
only a temporary working copy and removes it after the phone receives the file
or when the temporary file expires.

## Configuration

- Local optional settings live in `backend/.env`; it is loaded at startup and
  ignored by Git. `PORT` defaults to `8000` when running Uvicorn directly, while
  the documented local command uses port `3000` for the app.
- `ALLOWED_ORIGINS`: comma-separated browser origins; native React Native
  requests do not send an Origin header.
- `YTDLP_COOKIES_FILE`: optional path to a Netscape-format session cookie file.
  On Render, add a Secret File named `cookies.txt` and set this variable to
  `/etc/secrets/cookies.txt`. Without an override, the backend checks local
  `backend/cookies.txt`, then `/etc/secrets/cookies.txt`. An explicitly configured
  file that is missing causes a configuration error rather than silently
  continuing without cookies. Never commit session cookies or expose them in
  the app. Each yt-dlp call uses an isolated temporary copy with mode `0600`,
  so read-only Render secrets are never modified. The copy is deleted after
  extraction, including when extraction fails.
- `YTDLP_USER_AGENT`: optional full browser User-Agent from the same browser
  session used to export the cookies. Add it to `.env` if needed. Instagram may
  reject extraction even when a cookie file is present.

The backend validates URL schemes, social hostnames, and public DNS results;
direct URLs must use a common media file extension. Temporary files are cleaned
up after transfer or expiry. No maximum download size is configured.

## Video audio checks

The backend probes the actual downloaded file with ffprobe, including streams
whose codec metadata is unknown. If the selected video has no audio, it tries
up to three audio or alternate combined streams advertised by the same source
and merges a usable audio track into the original picture. It does not fetch
unrelated music or synthesize missing audio.

Nonstandard audio is converted to stereo AAC-LC at 48 kHz in an MP4 container
for phone player compatibility. The video track is copied without re-encoding;
already compatible AAC-LC files avoid another conversion. Conversion has a
10-minute timeout and stops when a download is cancelled. The completed file
is probed again before the job can be marked successful.

If all available streams are explicitly silent, the app marks the video
**No sound** and omits MP3 options. Instagram requires a labeled selection
such as `video:silent:720` to deliver a silent file. Ordinary Instagram video
requests fail if no usable audio can be recovered. The backend cannot recreate
a soundtrack the platform does not provide.

Run the offline regression suite from `backend/` with the virtual environment
activated:

```bash
python -m unittest discover -s tests -v
```

The integration tests generate local video and tone fixtures and require
ffmpeg/ffprobe. They check split-stream recovery, unknown metadata, codec
conversion, decoded audio samples, and cleanup after failed downloads. Tests
do not contact Instagram or use platform cookies.

Redeploy the Docker image and rebuild the app to pick up the new share-link
defaults. Older APKs can add the relevant domains under **Allowed Domains**.
The tests use local fixtures and cannot establish whether a specific public
post includes audio.

## API error messages

HTTP errors include both FastAPI's `detail` field and a readable `error` field
for existing VScrap APKs. Validation errors keep their structured `detail`
list and provide a readable summary in `error`. The status code is unchanged.
For example, a 422 extraction failure reports why the source could not be
read instead of the app displaying only `HTTP 422`. Redeploy the backend to
apply this compatibility fix; no APK rebuild is required.

## Updating yt-dlp

The backend uses yt-dlp's nightly channel for current extractor fixes. With the
backend virtual environment activated:

```bash
python -m pip install --upgrade --pre "yt-dlp[default,curl-cffi]"
python -m yt_dlp --version
python -m unittest discover -s tests -v
```

After validating an update, set the yt-dlp version in `requirements.txt` to the
installed package version, commit the dependency change, and redeploy Render.
This keeps the local environment and Docker deployment on the same tested
release. Updating the local virtual environment alone does not update Render.
