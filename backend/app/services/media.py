import re
import shutil
from pathlib import Path

from fastapi import HTTPException
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from app.services import extractor
from app.core.security import is_audio_url


def extractor_error(exc: Exception) -> str:
    message = re.sub(r"\x1b\[[0-?]*[ -/]*[@-~]", "", str(exc)).strip()
    lower = message.lower()
    if "http error 429" in lower or "too many requests" in lower:
        return "The source is rate-limiting this backend. Wait before trying again."
    if extractor.instagram_json_error(message):
        return (
            "Instagram returned a webpage instead of media details. "
            "Check that the reel opens while signed out, then try again later."
        )
    if "[instagram]" in lower and "empty media response" in lower:
        return (
            "Instagram provided no video for this post. Check the link in a signed-out browser. "
            "If the video plays there, Instagram may be limiting this server."
        )
    if "http error 403" in lower or "sign in to confirm" in lower:
        return (
            "The source refused access from this backend. Check that the original post "
            "is public. The platform may also restrict access from this server."
        )
    if "requested format is not available" in lower:
        return "This format is no longer available. Paste the link again and choose another format."
    if "unable to obtain file audio codec" in lower:
        return "No usable audio track was found. The source may only provide silent video."
    if "[Instagram]" in message and "HTTP Error 400" in message:
        return (
            "Instagram rejected the request (HTTP 400). Try the original public reel URL. "
            "Instagram may be restricting access from this backend."
        )
    return re.sub(r"https?://\S+", "[link]", message)


def media_info(url: str, format_id: str | None = None) -> dict:
    info = extractor.get_info(url)
    formats = extractor.app_formats(info)
    has_video = any(
        item.get("vcodec") not in (None, "none")
        for item in info.get("formats", [])
    )
    is_audio = bool(
        (format_id and format_id.startswith("audio:mp3:"))
        or is_audio_url(url)
        or (
            not has_video
            and info.get("ext") in {"mp3", "m4a", "aac", "wav", "ogg", "opus"}
        )
    )
    if is_audio:
        ext, content_type, media_type = "mp3", "audio/mpeg", "audio"
    else:
        ext, content_type, media_type = "mp4", "video/mp4", "video"

    size = info.get("filesize") or info.get("filesize_approx")
    title = extractor.safe_title(info.get("title"))
    return {
        "source": info.get("extractor_key") or info.get("extractor"),
        "title": info.get("title"),
        "contentType": content_type,
        "contentLength": size,
        "sizeEstimated": bool(info.get("filesize_approx") and not info.get("filesize")),
        "mediaType": media_type,
        "filename": f"{title}.{ext}",
        "durationSeconds": info.get("duration"),
        "format": format_id,
        "formats": formats,
        "thumbnail": info.get("thumbnail"),
        "uploader": info.get("uploader"),
    }


def download_response(path: str, media_type: str) -> FileResponse:
    file_path = Path(path)
    if not file_path.is_file():
        raise HTTPException(500, "File was not produced.")
    content_type = "audio/mpeg" if media_type == "audio" else "video/mp4"
    return FileResponse(
        file_path,
        filename=file_path.name,
        media_type=content_type,
        background=BackgroundTask(shutil.rmtree, file_path.parent, True),
    )
