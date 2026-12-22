"""Render secret-file discovery and isolated writable cookie-jar tests."""
import os
import stat
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

from yt_dlp.utils import DownloadError

from app.services import extractor


SOCIAL_URL = "https://www.instagram.com/reel/example/"
JSON_ERROR = "ERROR: [Instagram] example: Failed to parse JSON (caused by JSONDecodeError('Expecting value in <!DOCTYPE'))"
COOKIE_TEXT = (
    "# Netscape HTTP Cookie File\n"
    ".instagram.com\tTRUE\t/\tTRUE\t2147483647\tsessionid\tfake-test-value\n"
)


class CookieConfigurationTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.addCleanup(patch.stopall)
        patch.object(extractor, "ROOT", self.root).start()
        patch.dict(os.environ, {"YTDLP_COOKIES_FILE": ""}).start()

    def test_explicit_secret_path_is_used(self):
        secret = self.root / "secret.txt"
        secret.write_text(COOKIE_TEXT)
        with patch.dict(os.environ, {"YTDLP_COOKIES_FILE": str(secret)}):
            self.assertEqual(extractor._base_options(SOCIAL_URL)["cookiefile"], str(secret))

    def test_relative_config_is_resolved_from_backend(self):
        secret = self.root / "session.txt"
        secret.write_text(COOKIE_TEXT)
        with patch.dict(os.environ, {"YTDLP_COOKIES_FILE": "session.txt"}):
            self.assertEqual(extractor._cookiefile_for(SOCIAL_URL), str(secret))

    def test_missing_configured_file_is_reported(self):
        with patch.dict(os.environ, {"YTDLP_COOKIES_FILE": str(self.root / "missing.txt")}):
            with self.assertRaisesRegex(ValueError, "configured.*cookies file is missing"):
                extractor._base_options(SOCIAL_URL)

    def test_render_secret_is_discovered_without_environment_override(self):
        def available(path):
            return str(path) == "/etc/secrets/cookies.txt"
        with patch.object(Path, "is_file", available):
            self.assertEqual(extractor._cookiefile_for(SOCIAL_URL), "/etc/secrets/cookies.txt")

    def test_local_cookie_file_still_works(self):
        secret = self.root / "cookies.txt"
        secret.write_text(COOKIE_TEXT)
        self.assertEqual(extractor._cookiefile_for(SOCIAL_URL), str(secret))

    def test_instagram_non_json_session_retries_with_fresh_public_client(self):
        secret = self.root / "cookies.txt"
        secret.write_text(COOKIE_TEXT)
        calls = []

        def extract(ydl, url, download):
            calls.append((url, download, ydl.params.get("cookiefile"), ydl.params["http_headers"]["User-Agent"]))
            if len(calls) == 1:
                raise DownloadError(JSON_ERROR)
            return {"id": "public"}

        with patch.dict(os.environ, {"YTDLP_USER_AGENT": "test-session-agent"}), \
             patch.object(extractor.yt_dlp.YoutubeDL, "extract_info", extract):
            self.assertEqual(extractor.get_info(SOCIAL_URL), {"id": "public"})
        self.assertEqual(len(calls), 2)
        self.assertEqual(calls[0][3], "test-session-agent")
        self.assertFalse(Path(calls[0][2]).exists())
        self.assertEqual(calls[1][:3], (SOCIAL_URL, False, None))
        self.assertNotEqual(calls[1][3], "test-session-agent")
        self.assertEqual(secret.read_text(), COOKIE_TEXT)

    def test_retry_is_bounded_and_only_for_instagram_session_json_failures(self):
        for url, options, message, attempts in (
            (SOCIAL_URL, {}, JSON_ERROR, 1),
            (SOCIAL_URL, {"cookiefile": "test"}, JSON_ERROR, 2),
            (SOCIAL_URL, {"cookiefile": "test"}, "[Instagram] HTTP Error 429", 1),
            ("https://youtu.be/test", {"cookiefile": "test"}, JSON_ERROR, 1),
        ):
            with self.subTest(url=url, message=message), patch.object(extractor, "_youtube_dl") as client:
                client.return_value.__enter__.return_value.extract_info.side_effect = DownloadError(message)
                with self.assertRaises(DownloadError):
                    extractor._extract_item(url, options, download=True)
                self.assertEqual(client.call_count, attempts)

    def test_cancelled_download_does_not_retry(self):
        event = threading.Event()

        def cancel(*args, **kwargs):
            event.set()
            raise DownloadError(JSON_ERROR)

        with patch.object(extractor, "_youtube_dl") as client:
            client.return_value.__enter__.return_value.extract_info.side_effect = cancel
            with self.assertRaisesRegex(DownloadError, "cancelled"):
                extractor._extract_item(SOCIAL_URL, {"cookiefile": "test"}, download=True, cancel_event=event)
            client.assert_called_once()

    def test_session_cookie_file_is_not_used_for_unrelated_direct_url(self):
        with patch.dict(os.environ, {"YTDLP_COOKIES_FILE": "/missing-private-secret.txt"}):
            self.assertNotIn("cookiefile", extractor._base_options("https://example.com/video.mp4"))

    def test_read_only_source_is_unchanged_and_writable_copy_is_removed(self):
        secret = self.root / "cookies.txt"
        secret.write_text(COOKIE_TEXT)
        secret.chmod(0o444)
        options = {"quiet": True, "cookiefile": str(secret)}
        with extractor._youtube_dl(options) as ydl:
            working = Path(ydl.params["cookiefile"])
            self.assertNotEqual(working, secret)
            self.assertEqual(stat.S_IMODE(working.stat().st_mode), 0o600)
            self.assertEqual(len(list(ydl.cookiejar)), 1)
            # The same save that yt-dlp performs at shutdown must work even
            # though the configured original file is read-only.
            ydl.cookiejar.save()
        self.assertFalse(working.exists())
        self.assertEqual(secret.read_text(), COOKIE_TEXT)
        self.assertEqual(options["cookiefile"], str(secret))

    def test_concurrent_contexts_have_separate_jars(self):
        secret = self.root / "cookies.txt"
        secret.write_text(COOKIE_TEXT)
        options = {"quiet": True, "cookiefile": str(secret)}
        with extractor._youtube_dl(options) as first, extractor._youtube_dl(options) as second:
            self.assertNotEqual(first.params["cookiefile"], second.params["cookiefile"])

    def test_writable_copy_is_cleaned_up_after_extraction_error(self):
        secret = self.root / "cookies.txt"
        secret.write_text(COOKIE_TEXT)
        with self.assertRaisesRegex(RuntimeError, "sample extraction failure"):
            with extractor._youtube_dl({"quiet": True, "cookiefile": str(secret)}) as ydl:
                working = Path(ydl.params["cookiefile"])
                raise RuntimeError("sample extraction failure")
        self.assertFalse(working.exists())
        self.assertEqual(secret.read_text(), COOKIE_TEXT)


if __name__ == "__main__":
    unittest.main()
