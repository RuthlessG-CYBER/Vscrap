"""Offline regressions for missing Instagram audio and phone playback codecs."""
import array
import copy
import shutil
import subprocess
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

import yt_dlp
from app.services import extractor, video_audio

ORIGINAL_YDL = yt_dlp.YoutubeDL
AUDIO = {"format_id": "audio", "ext": "m4a", "vcodec": "none", "acodec": "aac"}
VIDEO = {"format_id": "video", "ext": "mp4", "height": 720, "vcodec": "h264", "acodec": "none"}
UNKNOWN = {"format_id": "progressive", "ext": "mp4", "height": 1080, "vcodec": "unknown", "acodec": "unknown"}


class FormatSelectionTests(unittest.TestCase):
    def test_separate_streams_are_selected_for_default_and_height(self):
        formats = [{**f, "url": f"https://example.com/{f['format_id']}"} for f in (AUDIO, VIDEO, UNKNOWN)]
        with ORIGINAL_YDL({"quiet": True}) as ydl:
            for format_id in (None, "video:720"):
                with self.subTest(format_id=format_id):
                    selected = ydl._select_formats(formats, ydl.build_format_selector(extractor._resolve_video_format(format_id)))
                    self.assertEqual(selected[0]["format_id"], "video+audio")

    def test_unknown_metadata_is_still_probed(self):
        with patch.object(extractor, "probe_streams", return_value=[{"codec_type": "video"}]) as probe, \
             patch.object(extractor, "_recover_video_audio", return_value=None):
            with self.assertRaisesRegex(ValueError, "Instagram did not provide"):
                extractor._prepare_video_audio("sample.mp4", {"acodec": "unknown"}, "https://instagram.com/reel/test/", Path("."), threading.Event())
            probe.assert_called_once_with("sample.mp4")

    def test_explicitly_silent_non_instagram_source_is_allowed(self):
        with patch.object(extractor, "probe_streams", return_value=[{"codec_type": "video"}]):
            self.assertEqual(extractor._prepare_video_audio(
                "sample.mp4", {"acodec": "none"}, "https://example.com/sample.mp4", Path("."), threading.Event(),
            ), "sample.mp4")

    def test_missing_ffprobe_is_actionable(self):
        with patch.object(video_audio.subprocess, "run", side_effect=FileNotFoundError):
            with self.assertRaisesRegex(ValueError, "needs ffprobe"):
                video_audio.probe_streams("sample.mp4")

    def test_cancelled_conversion_does_not_launch_ffmpeg(self):
        cancel = threading.Event()
        cancel.set()
        with patch.object(video_audio.subprocess, "Popen") as process:
            with self.assertRaisesRegex(ValueError, "cancelled"):
                video_audio.make_mobile_video("sample.mp4", None, cancel)
            process.assert_not_called()


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "ffmpeg/ffprobe required")
class VideoAudioIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixtures = tempfile.TemporaryDirectory()
        cls.root = Path(cls.fixtures.name)
        cls.video = cls.root / "video.mp4"
        cls.audio = cls.root / "audio.m4a"
        cls.combined = cls.root / "combined.mp4"
        cls.opus = cls.root / "opus.mp4"
        cls.ffmpeg(["-f", "lavfi", "-i", "color=size=64x64:rate=10", "-t", "0.5", "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", str(cls.video)])
        cls.ffmpeg(["-f", "lavfi", "-i", "sine=frequency=440", "-t", "0.5", "-c:a", "aac", str(cls.audio)])
        cls.ffmpeg(["-i", str(cls.video), "-i", str(cls.audio), "-c", "copy", str(cls.combined)])
        cls.ffmpeg(["-i", str(cls.video), "-f", "lavfi", "-i", "sine=frequency=440", "-t", "0.5", "-c:v", "copy", "-c:a", "libopus", str(cls.opus)])

    @classmethod
    def tearDownClass(cls):
        cls.fixtures.cleanup()

    @staticmethod
    def ffmpeg(args):
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", *args], check=True, capture_output=True)

    def setUp(self):
        self.job_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.job_dir.cleanup)
        self.download_root = Path(self.job_dir.name) / "downloads"

    def download(self, formats, format_id=None, *, expired_session=False):
        info = {"id": "offline", "title": "Offline audio regression", "formats": formats}
        options = {"quiet": True, "noprogress": True}
        if expired_session:
            secret = Path(self.job_dir.name) / "cookies.txt"
            secret.write_text("# Netscape HTTP Cookie File\n")
            options["cookiefile"] = str(secret)

        class LocalMediaDownloader(ORIGINAL_YDL):
            def __init__(self, params):
                super().__init__({**params, "enable_file_urls": True})

            def extract_info(self, url, download=True):
                if self.params.get("cookiefile"):
                    raise yt_dlp.utils.DownloadError(
                        "ERROR: [Instagram] offline: Failed to parse JSON (caused by JSONDecodeError('<!DOCTYPE'))"
                    )
                return self.process_ie_result(copy.deepcopy(info), download=download)

        with patch.object(extractor, "DOWNLOAD_ROOT", self.download_root), \
             patch.object(extractor, "_base_options", return_value=options), \
             patch.object(extractor.yt_dlp, "YoutubeDL", LocalMediaDownloader):
            download = extractor.download_audio if (format_id or "").startswith("audio:") else extractor.download_video
            return download("https://www.instagram.com/reel/offline/", format_id)

    def test_instagram_session_html_falls_back_for_both_outputs(self):
        formats = [{**UNKNOWN, "url": self.combined.as_uri()}]
        video = self.download(formats, "video:1080", expired_session=True)
        self.assert_audible_aac(video)
        audio = self.download(formats, "audio:mp3:128", expired_session=True)
        self.assertTrue(audio.endswith(".mp3"))
        self.assert_audible(audio)

    def test_mp3_from_combined_or_separate_track(self):
        for source in (
            {"url": self.combined.as_uri(), "ext": "mp4", "height": 720},
            {**AUDIO, "url": self.audio.as_uri()},
        ):
            with self.subTest(source=source):
                path = self.download([source], "audio:mp3:128")
                self.assertTrue(path.endswith(".mp3"))
                streams = video_audio.probe_streams(path)
                self.assertEqual([item["codec_name"] for item in streams], ["mp3"])
                self.assert_audible(path)

    def test_explicit_silent_selection_is_required_on_instagram(self):
        formats = [{**VIDEO, "url": self.video.as_uri()}]
        with self.assertRaisesRegex(ValueError, "Instagram did not provide"):
            self.download(formats)
        path = self.download(formats, "video:silent:720")
        self.assertEqual([s["codec_type"] for s in video_audio.probe_streams(path)], ["video"])

    def assert_audible_aac(self, path):
        streams = video_audio.probe_streams(path)
        self.assertIn("video", {stream["codec_type"] for stream in streams})
        stream = video_audio.audio_stream(streams)
        self.assertIsNotNone(stream)
        self.assertTrue(video_audio.is_mobile_audio(path, stream))
        self.assert_audible(path)

    def assert_audible(self, path):
        # Decode samples to verify that the track actually carries sound.
        result = subprocess.run([
            "ffmpeg", "-nostdin", "-v", "error", "-i", path, "-map", "0:a:0",
            "-t", "0.4", "-ac", "1", "-f", "s16le", "-",
        ], check=True, capture_output=True)
        samples = array.array("h", result.stdout)
        self.assertGreater(len(samples), 100)
        self.assertGreater(max(abs(sample) for sample in samples), 100)

    def test_explicit_video_and_audio_are_merged(self):
        path = self.download([{**AUDIO, "url": self.audio.as_uri()}, {**VIDEO, "url": self.video.as_uri()}, {**UNKNOWN, "url": self.video.as_uri()}])
        self.assert_audible_aac(path)

    def test_unknown_video_only_recovers_separate_audio(self):
        path = self.download([{**AUDIO, "url": self.audio.as_uri()}, {**UNKNOWN, "url": self.video.as_uri()}])
        self.assert_audible_aac(path)

    def test_explicit_format_id_recovers_discarded_audio(self):
        path = self.download([{**AUDIO, "url": self.audio.as_uri()}, {**UNKNOWN, "url": self.video.as_uri()}], "progressive")
        self.assert_audible_aac(path)

    def test_unknown_alternative_with_sound_is_recovered(self):
        path = self.download([{**UNKNOWN, "format_id": "alternative", "height": 720, "url": self.combined.as_uri()}, {**UNKNOWN, "url": self.video.as_uri()}])
        self.assert_audible_aac(path)

    def test_opus_is_converted_to_aac_lc(self):
        path = self.download([{**UNKNOWN, "vcodec": "h264", "acodec": "opus", "url": self.opus.as_uri()}])
        self.assert_audible_aac(path)
        self.assertTrue(path.endswith(".audio-fixed.mp4"))

    def test_compatible_aac_is_not_transcoded(self):
        with patch.object(extractor, "make_mobile_video", side_effect=AssertionError("Unnecessary conversion")):
            path = self.download([{**UNKNOWN, "url": self.combined.as_uri()}])
        self.assert_audible_aac(path)

    def test_silent_instagram_source_is_rejected_and_cleaned_up(self):
        with self.assertRaisesRegex(ValueError, "Instagram did not provide a downloadable audio"):
            self.download([{**UNKNOWN, "url": self.video.as_uri()}])
        self.assertEqual(list(self.download_root.iterdir()), [])

    def test_silent_unknown_alternatives_are_not_delivered(self):
        with self.assertRaisesRegex(ValueError, "Instagram did not provide"):
            self.download([{**UNKNOWN, "format_id": "alternative", "height": 720, "url": self.video.as_uri()}, {**UNKNOWN, "url": self.video.as_uri()}])
        self.assertEqual(list(self.download_root.iterdir()), [])


if __name__ == "__main__":
    unittest.main()
