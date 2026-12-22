import logging
import os
import re
import shutil
import tempfile
import threading
import uuid
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlparse

import yt_dlp
from app.core.config import BASE_DIR, DOWNLOAD_ROOT
from app.core.security import ALLOWED_DOMAINS
from app.services.share_links import resolve_share_link
from app.services.video_audio import audio_stream, is_mobile_audio, make_mobile_video, probe_streams

ROOT = BASE_DIR
logger = logging.getLogger(__name__)
_active_downloads: set[threading.Event] = set()
_active_downloads_lock = threading.Lock()


def cancel_active_downloads() -> None:
    """Ask running yt-dlp jobs to stop before the server shuts down."""
    with _active_downloads_lock:
        active = tuple(_active_downloads)
    for cancel_event in active:
        cancel_event.set()


def _download_options(
    url: str,
    folder: Path,
    cancel_event: threading.Event,
    progress_callback=None,
) -> dict:
    options = _base_options(url)

    def report_progress(data: dict) -> None:
        _raise_if_cancelled(cancel_event)
        if progress_callback:
            progress_callback(data)

    options.update({
        "outtmpl": str(folder / "%(title).100B [%(id)s].%(ext)s"),
        "progress_hooks": [report_progress],
    })
    return options


def _raise_if_cancelled(cancel_event: threading.Event) -> None:
    if cancel_event.is_set():
        raise yt_dlp.utils.DownloadError("Download cancelled because the server is shutting down.")


def _register_download(cancel_event: threading.Event) -> None:
    with _active_downloads_lock:
        _active_downloads.add(cancel_event)


def _unregister_download(cancel_event: threading.Event) -> None:
    with _active_downloads_lock:
        _active_downloads.discard(cancel_event)

def _cookiefile_for(url: str) -> str | None:
    host = (urlparse(url).hostname or "").lower().rstrip(".")
    is_social_host = any(
        host == domain or host.endswith("." + domain)
        for domain in ALLOWED_DOMAINS
    )
    if not is_social_host:
        return None
    configured = os.getenv("YTDLP_COOKIES_FILE", "").strip()
    if configured:
        cookie_path = Path(configured).expanduser()
        if not cookie_path.is_absolute():
            cookie_path = ROOT / cookie_path
        if not cookie_path.is_file():
            raise ValueError(
                "The configured cookies file is missing. "
                "Check YTDLP_COOKIES_FILE and the Render Secret Files filename."
            )
        return str(cookie_path)
    for cookie_path in (ROOT / "cookies.txt", Path("/etc/secrets/cookies.txt")):
        if cookie_path.is_file():
            return str(cookie_path)
    return None


@contextmanager
def _youtube_dl(options: dict):
    """Give each extraction a writable cookie jar without modifying secrets."""
    cookiefile = options.get("cookiefile")
    if not cookiefile:
        with yt_dlp.YoutubeDL(options) as ydl:
            yield ydl
        return
    # yt-dlp saves updated cookies when it closes. Render mounts secret files
    # read-only, and concurrent extractions must not write the same cookie jar.
    with tempfile.TemporaryDirectory(prefix="vscrap-cookies-") as temporary:
        writable = Path(temporary) / "cookies.txt"
        try:
            shutil.copyfile(cookiefile, writable)
            writable.chmod(0o600)
        except OSError as exc:
            raise ValueError(
                "The backend could not read its cookies file. "
                "Check the Render Secret Files filename and permissions."
            ) from exc
        with yt_dlp.YoutubeDL({**options, "cookiefile": str(writable)}) as ydl:
            yield ydl


def _base_options(url: str) -> dict:
    options = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "playlist_items": "1",
        "js_runtimes": {"deno": {}, "node": {}},
        "restrictfilenames": True,
        "socket_timeout": 20,
    }
    user_agent = os.getenv("YTDLP_USER_AGENT")
    if user_agent:
        options["http_headers"] = {"User-Agent": user_agent}
    cookiefile = _cookiefile_for(url)
    if cookiefile:
        options["cookiefile"] = cookiefile
    return options


def _single_item(info: dict) -> dict:
    # Some single-post links (e.g. carousels) return a playlist even with
    # noplaylist. Use the same first entry for the preview and the file.
    while info and "entries" in info:
        info = next(iter(info["entries"] or []), None)
    if not info:
        raise ValueError("This link did not provide a downloadable video or audio track.")
    return info


def instagram_json_error(message: str) -> bool:
    lower = message.lower()
    return "[instagram]" in lower and ("failed to parse json" in lower or "jsondecodeerror" in lower)


def _extract_item(url: str, options: dict, *, download: bool, cancel_event=None) -> tuple[dict, str | None]:
    """Use the same session handling for previews and both download types."""
    completed: list[str] = []
    if download:
        options = {**options, "post_hooks": [completed.append]}

    def run(params: dict):
        if cancel_event is not None:
            _raise_if_cancelled(cancel_event)
        with _youtube_dl(params) as ydl:
            info = _single_item(ydl.extract_info(url, download=download))
            if not download:
                return info, None
            return info, completed[-1] if completed else ydl.prepare_filename(info)

    try:
        return run(options)
    except yt_dlp.utils.DownloadError as exc:
        # Instagram's signed-in endpoint sometimes returns an HTML page with
        # HTTP 200. yt-dlp then stops before trying the public post.
        if (completed or not _is_instagram(url) or not options.get("cookiefile")
                or not instagram_json_error(str(exc))):
            raise
    logger.info("Instagram session returned invalid JSON. Retrying the public post once.")
    public_options = {k: v for k, v in options.items() if k not in {"cookiefile", "http_headers"}}
    return run(public_options)


def get_info(url: str) -> dict:
    url = resolve_share_link(url)
    options = _base_options(url)
    options["skip_download"] = True
    info, _ = _extract_item(url, options, download=False)
    return info


def safe_title(value: str | None) -> str:
    title = re.sub(r'[\x00-\x1f\\/:*?"<>|]+', "-", str(value or "vscrap-media"))
    return title.strip(" .-")[:120] or "vscrap-media"


def app_formats(info: dict) -> list[dict]:
    by_height: dict[int, dict] = {}
    formats = [
        item for item in info.get("formats") or [info]
        if not item.get("has_drm") and item.get("ext") != "mhtml"
    ]
    for item in formats:
        height = item.get("height")
        if not isinstance(height, int) or height <= 0 or item.get("vcodec") == "none":
            continue
        current = by_height.get(height)
        if current is None or (item.get("filesize") or item.get("filesize_approx") or 0) > (
            current.get("filesize") or current.get("filesize_approx") or 0
        ):
            by_height[height] = item

    outputs = []
    silent = all(item.get("acodec") == "none" for item in formats)
    prefix = "video:silent:" if silent else "video:"
    suffix = " · No sound" if silent else ""
    if not by_height and any(
        item.get("vcodec") != "none" and item.get("url") and item.get("ext") in {"mp4", "webm", "mov", "mkv"}
        for item in formats
    ):
        outputs.append({"id": prefix + "best", "kind": "video", "label": "Video" + suffix, "ext": "mp4"})
    for height in sorted(by_height, reverse=True)[:6]:
        outputs.append({
            "id": f"{prefix}{height}",
            "kind": "video",
            "label": f"{height}p{suffix}",
            "ext": "mp4",
            "height": height,
            "filesize": by_height[height].get("filesize") or by_height[height].get("filesize_approx"),
        })
    # Progressive MP4s often have no codec metadata until we inspect the file.
    if any(item.get("acodec") != "none" and (item.get("acodec") or item.get("url"))
           for item in formats):
        for bitrate in (320, 256, 128):
            outputs.append({
                "id": f"audio:mp3:{bitrate}",
                "kind": "audio",
                "label": f"MP3 · {bitrate} kbps",
                "ext": "mp3",
                "bitrate": bitrate,
                "filesize": None,
            })
    return outputs


def _job_dir() -> Path:
    folder = DOWNLOAD_ROOT / str(uuid.uuid4())
    folder.mkdir(parents=True, exist_ok=False)
    return folder


def _resolve_video_format(format_id: str | None) -> str:
    if format_id and format_id.startswith("video:silent:"):
        format_id = format_id.replace("video:silent:", "video:", 1)
    if not format_id or format_id == "video:best":
        # Instagram progressive streams can have unknown codec metadata. The
        # starred selector treats those as already containing audio and can
        # discard a separate audio stream. Prefer an explicit video/audio pair.
        return "bestvideo+bestaudio/best/bestvideo"
    match = re.fullmatch(r"video:(\d{1,5})", format_id)
    if match:
        height = int(match.group(1))
        return f"bestvideo[height<={height}]+bestaudio/best[height<={height}]/best/bestvideo[height<={height}]"
    if re.fullmatch(r"[A-Za-z0-9._-]{1,80}", format_id):
        return f"{format_id}+bestaudio/{format_id}/best"
    raise ValueError("Invalid video format selection.")


def _finish_path(folder: Path, path: str, expected_ext: str) -> str:
    candidate = Path(path)
    if expected_ext and candidate.suffix.lower() != f".{expected_ext}":
        matching = list(folder.glob(f"*.{expected_ext}"))
        if matching:
            candidate = matching[0]
    if not candidate.is_file():
        raise ValueError("Downloaded file is missing.")
    return str(candidate)


def _is_instagram(url: str) -> bool:
    host = (urlparse(url).hostname or "").lower().rstrip(".")
    return host == "instagram.com" or host.endswith(".instagram.com")


def _audio_candidates(info: dict) -> list[dict]:
    """Prefer separate audio, then alternative combined/unknown streams."""
    formats = [
        item for item in reversed(info.get("formats") or [])
        if item.get("url") and item.get("acodec") != "none"
        and not item.get("has_drm") and item.get("format_id") != info.get("format_id")
    ]
    separate = [item for item in formats if item.get("vcodec") == "none"]
    combined = [item for item in formats if item.get("vcodec") != "none"]
    return (separate + combined)[:3]


def _recover_video_audio(url: str, info: dict, folder: Path, cancel_event, progress_callback) -> str | None:
    for index, candidate in enumerate(_audio_candidates(info)):
        _raise_if_cancelled(cancel_event)
        candidate_folder = folder / "audio-recovery" / str(index)
        candidate_folder.mkdir(parents=True)
        options = _download_options(url, candidate_folder, cancel_event, progress_callback)
        completed: list[str] = []
        # Reuse the extractor's available formats. Do not guess CDN URLs, fetch
        # unrelated music, or repeat the Instagram page extraction.
        options.update({"format": lambda context: iter(context["formats"]), "post_hooks": [completed.append]})
        metadata = {
            key: info[key] for key in ("id", "title", "http_headers", "webpage_url", "extractor", "extractor_key")
            if key in info
        }
        metadata["formats"] = [dict(candidate)]
        try:
            with _youtube_dl(options) as ydl:
                recovered = ydl.process_ie_result(metadata, download=True)
                path = completed[-1] if completed else ydl.prepare_filename(recovered)
            if audio_stream(probe_streams(path)):
                return path
        except (yt_dlp.utils.DownloadError, ValueError):
            # An expired/unavailable alternative need not prevent trying the
            # remaining formats. Do not log signed URLs or session information.
            _raise_if_cancelled(cancel_event)
    return None


def _prepare_video_audio(path: str, info: dict, url: str, folder: Path, cancel_event,
                         progress_callback=None, *, allow_silent=False) -> str:
    streams = probe_streams(path)
    if not any(stream.get("codec_type") == "video" for stream in streams):
        raise ValueError("The downloaded file does not contain a video track.")
    stream = audio_stream(streams)
    if stream:
        logger.info("Downloaded audio codec=%s profile=%s", stream.get("codec_name"), stream.get("profile"))
        return path if is_mobile_audio(path, stream) else make_mobile_video(path, None, cancel_event)

    formats = info.get("formats") or [info]
    # Instagram may withhold music. Only allow its explicitly silent formats
    # when the caller selected a "No sound" option.
    if (allow_silent or not _is_instagram(url)) and all(item.get("acodec") == "none" for item in formats):
        return path
    logger.warning("Downloaded video has no audio stream; checking source alternatives")
    recovered = _recover_video_audio(url, info, folder, cancel_event, progress_callback)
    if recovered:
        return make_mobile_video(path, recovered, cancel_event)
    if _is_instagram(url):
        raise ValueError(
            "Instagram did not provide a downloadable audio track for this video. "
            "No silent file was saved. Audio can be unavailable even when it plays in Instagram."
        )
    raise ValueError("The source did not provide a usable audio track; the file was not delivered.")


def download_video(url: str, format_id: str | None = None, progress_callback=None, cancel_event=None) -> str:
    folder = _job_dir()
    cancel_event = cancel_event or threading.Event()
    _register_download(cancel_event)
    try:
        _raise_if_cancelled(cancel_event)
        url = resolve_share_link(url)
        options = _download_options(url, folder, cancel_event, progress_callback)
        options.update({
            "format": _resolve_video_format(format_id),
            "merge_output_format": "mp4",
        })
        info, path = _extract_item(url, options, download=True, cancel_event=cancel_event)
        path = _finish_path(folder, path, "mp4")
        path = _prepare_video_audio(
            path, info, url, folder, cancel_event, progress_callback,
            allow_silent=(format_id or "").startswith("video:silent:"),
        )
        _raise_if_cancelled(cancel_event)
        return path
    except BaseException:
        shutil.rmtree(folder, ignore_errors=True)
        raise
    finally:
        _unregister_download(cancel_event)


def download_audio(url: str, format_id: str | None = None, progress_callback=None, cancel_event=None) -> str:
    folder = _job_dir()
    cancel_event = cancel_event or threading.Event()
    _register_download(cancel_event)
    bitrate = "192"
    match = re.fullmatch(r"audio:mp3:(\d{2,3})", format_id or "")
    if match:
        bitrate = str(min((64, 96, 128, 192, 256, 320), key=lambda item: abs(item - int(match.group(1)))))
    try:
        _raise_if_cancelled(cancel_event)
        url = resolve_share_link(url)
        options = _download_options(url, folder, cancel_event, progress_callback)
        options.update({
            "format": "bestaudio/best",
            "postprocessors": [{
                "key": "FFmpegExtractAudio",
                "preferredcodec": "mp3",
                "preferredquality": bitrate,
            }],
        })
        _, output = _extract_item(url, options, download=True, cancel_event=cancel_event)
        path = _finish_path(folder, output, "mp3")
        stream = audio_stream(probe_streams(path))
        if not stream or stream.get("codec_name") != "mp3":
            raise ValueError("The source did not provide usable audio for MP3 conversion.")
        _raise_if_cancelled(cancel_event)
        return path
    except BaseException:
        shutil.rmtree(folder, ignore_errors=True)
        raise
    finally:
        _unregister_download(cancel_event)
