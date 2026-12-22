"""Exercise real ASGI responses without a server or extra HTTP-client dependency."""
import asyncio
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException
from app.main import create_app


class ApiErrorTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.app = create_app()

    async def request(self, path, payload=None, method="POST", raw_body=None):
        body = raw_body if raw_body is not None else json.dumps(payload).encode()
        messages = []

        async def receive():
            return {"type": "http.request", "body": body, "more_body": False}

        async def send(message):
            messages.append(message)

        scope = {
            "type": "http", "asgi": {"version": "3.0", "spec_version": "2.4"}, "http_version": "1.1",
            "method": method, "scheme": "https", "path": path, "raw_path": path.encode(),
            "root_path": "", "query_string": b"", "headers": [(b"content-type", b"application/json")],
            "client": ("127.0.0.1", 10000), "server": ("testserver", 443),
        }
        await self.app(scope, receive, send)
        status = next(m["status"] for m in messages if m["type"] == "http.response.start")
        headers = dict(next(m["headers"] for m in messages if m["type"] == "http.response.start"))
        data = b"".join(m.get("body", b"") for m in messages if m["type"] == "http.response.body")
        if data and b"application/json" in headers.get(b"content-type", b""):
            return status, json.loads(data), headers
        return status, data or None, headers

    async def test_share_preview_audio_job_and_file_cleanup(self):
        url = "https://youtu.be/example"
        metadata = {"title": "Sample/test", "formats": [
            {"height": 720, "url": "https://cdn.example/test.mp4"},
        ]}
        with tempfile.TemporaryDirectory() as tmp, \
             patch("app.api.routes.is_allowed", return_value=True), \
             patch("app.api.routes.extractor.get_info", return_value=metadata), \
             patch("app.api.routes.extractor.download_audio") as download:
            path = Path(tmp) / "job" / "test.mp3"
            path.parent.mkdir()
            path.write_bytes(b"audio content")
            download.return_value = str(path)
            status, preview, _ = await self.request("/api/download/formats", {"url": url})
            self.assertEqual(status, 200)
            self.assertEqual(preview["fileStem"], "Sample-test")
            self.assertNotIn("cdn.example", json.dumps(preview))
            audio = next(item["id"] for item in preview["formats"] if item["kind"] == "audio")
            status, job, _ = await self.request("/api/download/jobs", {"url": url, "format": audio})
            self.assertEqual(status, 200)
            job_path = "/api/download/jobs/" + job["jobId"]
            for _ in range(100):
                _, state, _ = await self.request(job_path, method="GET")
                if state["status"] in {"completed", "failed"}:
                    break
                await asyncio.sleep(0.01)
            self.assertEqual(state["status"], "completed")
            self.assertEqual(download.call_args.args[:2], (url, audio))
            status, data, headers = await self.request(job_path + "/file", method="GET")
            self.assertEqual((status, data, headers[b"content-type"]), (200, b"audio content", b"audio/mpeg"))
            self.assertFalse(path.parent.exists())

    async def test_instagram_extraction_failure_is_visible_to_existing_apk(self):
        with patch("app.api.routes.is_allowed", return_value=True), \
             patch("app.api.routes.extractor.get_info", side_effect=ValueError("Instagram rejected this session")):
            status, data, _ = await self.request("/api/download/formats", {"url": "https://instagram.com/reel/example/"})
        self.assertEqual(status, 422)
        self.assertEqual(data["error"], "Could not read this link: Instagram rejected this session")
        self.assertEqual(data["error"], data["detail"])

    async def test_instagram_html_or_empty_response_has_no_extractor_diagnostics(self):
        for reason in ("Failed to parse JSON (caused by JSONDecodeError('<!DOCTYPE'))",
                       "Instagram sent an empty media response."):
            failure = ValueError(f"ERROR: [Instagram] example: {reason} please report this issue using yt-dlp -U")
            with self.subTest(reason=reason), patch("app.api.routes.is_allowed", return_value=True), \
                    patch("app.api.routes.extractor.get_info", side_effect=failure):
                status, data, _ = await self.request("/api/download/formats", {"url": "https://instagram.com/reel/example/"})
                self.assertEqual(status, 422)
                self.assertIn("Instagram", data["error"])
                self.assertNotIn("yt-dlp", data["error"])
                self.assertNotIn("DOCTYPE", data["error"])
                self.assertEqual(data["error"], data["detail"])

    async def test_info_extraction_failure_keeps_detail_and_error(self):
        with patch("app.api.routes.is_allowed", return_value=True), \
             patch("app.api.routes.media_info", side_effect=ValueError("The configured cookies file is missing")):
            status, data, _ = await self.request("/api/download/info", {"url": "https://instagram.com/reel/example/"})
        self.assertEqual(status, 422)
        self.assertIn("cookies file is missing", data["error"])
        self.assertEqual(data["error"], data["detail"])

    async def test_missing_url_is_an_actionable_validation_error(self):
        status, data, _ = await self.request("/api/download/formats", {})
        self.assertEqual(status, 422)
        self.assertIn("url", data["error"])
        self.assertIn("Field required", data["error"])
        self.assertIsInstance(data["detail"], list)

    async def test_malformed_json_has_a_readable_error(self):
        status, data, _ = await self.request("/api/download/info", raw_body=b"{")
        self.assertEqual(status, 422)
        self.assertIn("JSON", data["error"])

    async def test_method_error_preserves_allow_header(self):
        status, data, headers = await self.request("/health", method="POST")
        self.assertEqual(status, 405)
        self.assertIn("Method Not Allowed", data["error"])
        self.assertIn(b"allow", headers)

    async def test_missing_route_has_a_readable_error(self):
        status, data, _ = await self.request("/missing", method="GET")
        self.assertEqual(status, 404)
        self.assertEqual(data["error"], "Not Found")

    async def test_successful_response_is_unchanged(self):
        status, data, _ = await self.request("/health", method="GET")
        self.assertEqual(status, 200)
        self.assertEqual(data["status"], "ok")
        self.assertNotIn("error", data)

    async def test_bodyless_http_error_has_no_body(self):
        @self.app.get("/bodyless")
        async def bodyless():
            raise HTTPException(304)
        status, data, _ = await self.request("/bodyless", method="GET")
        self.assertEqual(status, 304)
        self.assertIsNone(data)
