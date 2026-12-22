import unittest
from unittest.mock import patch

from app.services import extractor, share_links


class ShareLinkTests(unittest.TestCase):
    def setUp(self):
        dns = patch("app.core.security.socket.getaddrinfo", return_value=[(0, 0, 0, "", ("8.8.8.8", 0))])
        dns.start()
        self.addCleanup(dns.stop)

    def test_canonical_urls_need_no_extra_fetch(self):
        with patch.object(share_links, "_destination") as fetch:
            for url in ("https://youtu.be/abc?si=xyz", "https://www.instagram.com/reel/test/",
                        "https://m.facebook.com/watch/?v=1234"):
                self.assertEqual(share_links.resolve_share_link(url), url)
            fetch.assert_not_called()

    def test_facebook_chain_preserves_query(self):
        final = "https://www.facebook.com/watch/?v=123&ref=share"
        with patch.object(share_links, "_destination", side_effect=[
            "https://www.facebook.com/share/v/xyz/", "/watch/?v=123&ref=share",
        ]):
            self.assertEqual(share_links.resolve_share_link("https://fb.watch/abc/"), final)

    def test_instagram_html_canonical(self):
        with patch.object(share_links, "HTTPSConnection") as client:
            response = client.return_value.getresponse.return_value.__enter__.return_value
            response.status = 200
            response.read.return_value = b'<meta property="og:url" content="/reel/abc/">'
            self.assertEqual(share_links.resolve_share_link("https://www.instagram.com/share/reel/token/"),
                             "https://www.instagram.com/reel/abc/")

    def test_invalid_redirect_is_never_followed(self):
        url = "https://www.facebook.com/share/r/code/"
        for target in ("https://localhost/x.mp4", "//facebook.com.evil.example/reel/1",
                       "https://user@facebook.com/reel/1", "/login/?next=test", url,
                       "http://facebook.com/reel/1", "https://facebook.com:8888/share/r/1"):
            with self.subTest(target=target), patch.object(share_links, "_destination", return_value=target) as fetch:
                with self.assertRaises(ValueError):
                    share_links.resolve_share_link(url)
                fetch.assert_called_once_with(url)

    def test_first_item_only(self):
        self.assertEqual(extractor._single_item({"entries": [{"id": 1}, {"id": 2}]}), {"id": 1})
        with self.assertRaisesRegex(ValueError, "downloadable"):
            extractor._single_item({"entries": []})

    def test_unknown_codecs_allow_mp3_and_video(self):
        formats = extractor.app_formats({"formats": [{"url": "https://example.com/a.mp4", "height": 720}]})
        self.assertEqual([item["id"] for item in formats], [
            "video:720", "audio:mp3:320", "audio:mp3:256", "audio:mp3:128",
        ])

    def test_explicitly_silent_video_does_not_offer_mp3(self):
        formats = extractor.app_formats({"formats": [
            {"url": "https://example.com/a.mp4", "height": 720, "acodec": "none"},
            {"height": 1080, "has_drm": True, "acodec": "aac"},
        ]})
        self.assertEqual([item["id"] for item in formats], ["video:silent:720"])
        self.assertIn("No sound", formats[0]["label"])
