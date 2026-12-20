"""Inspect actual media streams and produce mobile-compatible MP4 audio."""
import json
import subprocess
import tempfile
import threading
import time
from pathlib import Path


def probe_streams(path: str) -> list[dict]:
    try:
        result = subprocess.run(
            [
                "ffprobe", "-v", "error", "-show_entries",
                "stream=index,codec_type,codec_name,profile,channels,sample_rate",
                "-of", "json", path,
            ],
            check=True, capture_output=True, text=True, timeout=30,
        )
        data = json.loads(result.stdout)
        streams = data.get("streams") if isinstance(data, dict) else None
        if not isinstance(streams, list):
            raise ValueError("Invalid stream information.")
        return streams
    except FileNotFoundError as exc:
        raise ValueError("The backend needs ffprobe (included with ffmpeg) to verify video audio.") from exc
    except (subprocess.SubprocessError, ValueError) as exc:
        raise ValueError("The backend could not verify the downloaded video's audio.") from exc


def audio_stream(streams: list[dict]) -> dict | None:
    return next((stream for stream in streams if stream.get("codec_type") == "audio"), None)


def is_mobile_audio(path: str, stream: dict) -> bool:
    return (
        Path(path).suffix.lower() == ".mp4"
        and stream.get("codec_name") == "aac"
        and stream.get("profile") == "LC"
        and 0 < int(stream.get("channels") or 0) <= 2
        and str(stream.get("sample_rate")) in {"44100", "48000"}
    )


def make_mobile_video(video: str, audio: str | None, cancel_event: threading.Event) -> str:
    """Copy the picture, encode AAC-LC, and check the completed output."""
    target = Path(video).with_name(Path(video).stem + ".audio-fixed.mp4")
    command = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", video]
    if audio is not None:
        command.extend(["-i", audio])
    command.extend([
        "-map", "0:v:0", "-map", "1:a:0" if audio is not None else "0:a:0",
        "-c:v", "copy", "-c:a", "aac", "-profile:a", "aac_low",
        "-b:a", "192k", "-ac", "2", "-ar", "48000",
        "-disposition:a:0", "default", "-movflags", "+faststart", str(target),
    ])
    if cancel_event.is_set():
        raise ValueError("Download cancelled.")
    try:
        # A file rather than an unread PIPE prevents ffmpeg errors from filling
        # a pipe while this thread waits for cancellation or completion.
        with tempfile.TemporaryFile() as errors:
            try:
                process = subprocess.Popen(command, stdout=subprocess.DEVNULL, stderr=errors)
            except FileNotFoundError as exc:
                raise ValueError("The backend needs ffmpeg to prepare video audio.") from exc
            try:
                deadline = time.monotonic() + 600
                while process.poll() is None:
                    if cancel_event.wait(0.2):
                        raise ValueError("Download cancelled.")
                    if time.monotonic() > deadline:
                        raise ValueError("Video audio preparation timed out. Please try a shorter video.")
                if process.returncode:
                    raise ValueError("The backend could not merge or convert this video's audio.")
            finally:
                if process.poll() is None:
                    process.kill()
                process.wait()
        streams = probe_streams(str(target))
        stream = audio_stream(streams)
        if not any(s.get("codec_type") == "video" for s in streams) or not stream or not is_mobile_audio(str(target), stream):
            raise ValueError("The prepared video is missing compatible audio; the file was not delivered.")
        return str(target)
    except BaseException:
        target.unlink(missing_ok=True)
        raise
