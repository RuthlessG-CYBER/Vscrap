"""Offline regressions for Instagram-like split streams and audio validation."""
import copy
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import yt_dlp

from app.services import extractor


FORMATS = [
    {"format_id": "audio", "ext": "m4a", "vcodec": "none", "acodec": "aac"},
    {"format_id": "video", "ext": "mp4", "height": 720, "vcodec": "h264", "acodec": "none"},
    {"format_id": "progressive", "ext": "mp4", "height": 1080, "vcodec": "unknown", "acodec": "unknown"},
]


def select(format_id=None):
    formats = [{**f, "url": f"https://example.com/{f['format_id']}"} for f in FORMATS]
    with yt_dlp.YoutubeDL({"quiet": True}) as ydl:
        selector = ydl.build_format_selector(extractor._resolve_video_format(format_id))
        return ydl._select_formats(formats, selector)[0]


class FormatSelectionTests(unittest.TestCase):
    def test_unknown_progressive_does_not_discard_separate_audio(self):
        self.assertEqual(select()["format_id"], "video+audio")

    def test_requested_height_keeps_audio(self):
        self.assertEqual(select("video:720")["format_id"], "video+audio")

    def test_audio_available_but_missing_in_file_is_rejected(self):
        result = subprocess.CompletedProcess([], 0, '{"streams": []}', "")
        with patch.object(extractor.subprocess, "run", return_value=result):
            with self.assertRaisesRegex(ValueError, "missing its audio"):
                extractor._verify_video_audio("sample.mp4", {"formats": FORMATS})

    def test_genuinely_silent_source_is_allowed(self):
        with patch.object(extractor.subprocess, "run") as probe:
            extractor._verify_video_audio("sample.mp4", {"acodec": "none"})
            probe.assert_not_called()

    def test_missing_ffprobe_is_actionable(self):
        with patch.object(extractor.subprocess, "run", side_effect=FileNotFoundError):
            with self.assertRaisesRegex(ValueError, "needs ffprobe"):
                extractor._verify_video_audio("sample.mp4", {"formats": FORMATS})


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "ffmpeg/ffprobe required")
class MergedVideoTests(unittest.TestCase):
    def test_actual_downloader_merges_audio_and_returns_final_file(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            video = root / "video.mp4"
            audio = root / "audio.m4a"
            subprocess.run([
                "ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=size=64x64:rate=10",
                "-t", "0.5", "-an", "-c:v", "mpeg4", str(video),
            ], check=True)
            subprocess.run([
                "ffmpeg", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=440",
                "-t", "0.5", "-c:a", "aac", str(audio),
            ], check=True)
            info = {"id": "offline", "title": "Offline audio regression", "formats": [
                {**FORMATS[0], "url": audio.as_uri()},
                {**FORMATS[1], "url": video.as_uri()},
                # Higher resolution with unknown codecs models Instagram's
                # misleading progressive metadata; the actual file is silent.
                {**FORMATS[2], "url": video.as_uri()},
            ]}
            original_ydl = yt_dlp.YoutubeDL

            class LocalMediaDownloader(original_ydl):
                def __init__(self, params):
                    super().__init__({**params, "enable_file_urls": True})

                def extract_info(self, url, download=True):
                    return self.process_ie_result(copy.deepcopy(info), download=download)

            with patch.object(extractor, "DOWNLOAD_ROOT", root / "downloads"), \
                 patch.object(extractor, "_base_options", return_value={"quiet": True, "noprogress": True}), \
                 patch.object(extractor.yt_dlp, "YoutubeDL", LocalMediaDownloader):
                output = extractor.download_video("https://www.instagram.com/reel/offline/")
            result = subprocess.run([
                "ffprobe", "-v", "error", "-show_entries", "stream=codec_type",
                "-of", "json", output,
            ], check=True, capture_output=True, text=True)
            streams = json.loads(result.stdout)["streams"]
            self.assertEqual({s["codec_type"] for s in streams}, {"video", "audio"})
            self.assertTrue(Path(output).is_file())


if __name__ == "__main__":
    unittest.main()
