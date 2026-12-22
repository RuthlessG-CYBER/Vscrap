"""Resolve opaque Meta share tokens before choosing a yt-dlp extractor."""
import os
from html.parser import HTMLParser
from http.client import HTTPException, HTTPSConnection
from urllib.parse import urljoin, urlsplit

from app.core.security import is_allowed


class _CanonicalLink(HTMLParser):
    url = None

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == "link" and fields.get("rel") == "canonical":
            self.url = fields.get("href")
        elif tag == "meta" and fields.get("property") == "og:url" and not self.url:
            self.url = fields.get("content")


def _destination(url: str) -> str | None:
    # No automatic redirects or session cookies. Check every hop before fetching it.
    parsed = urlsplit(url)
    connection = HTTPSConnection(parsed.hostname, timeout=8)
    try:
        target = parsed.path or "/"
        if parsed.query:
            target += "?" + parsed.query
        connection.request("GET", target, headers={
            "Accept": "text/html",
            "User-Agent": os.getenv("YTDLP_USER_AGENT") or "VScrap/1.0",
        })
        with connection.getresponse() as response:
            if response.status in (301, 302, 303, 307, 308):
                return response.getheader("Location")
            if response.status == 200:
                parser = _CanonicalLink()
                parser.feed(response.read(256 * 1024).decode("utf-8", errors="ignore"))
                return parser.url
    except (HTTPException, OSError) as exc:
        raise ValueError("Could not reach the share link. Try the original post URL.") from exc
    finally:
        connection.close()
    return None


def _platform(host: str) -> str | None:
    for domain in ("instagram.com", "facebook.com", "fb.watch"):
        if host == domain or host.endswith("." + domain):
            return "Instagram" if domain == "instagram.com" else "Facebook"
    return None


def resolve_share_link(url: str) -> str:
    parsed = urlsplit(url)
    platform = _platform(parsed.hostname or "")
    if not platform:
        return url
    seen = set()
    while parsed.path.startswith("/share/") or (parsed.hostname or "").endswith("fb.watch"):
        if url in seen or len(seen) >= 4:
            raise ValueError(f"Could not resolve this {platform} link. Paste the original post URL.")
        seen.add(url)
        if parsed.scheme != "https" or parsed.port not in (None, 443) or not is_allowed(url):
            raise ValueError("Use a public HTTPS share link.")
        destination = _destination(url)
        if not destination:
            raise ValueError(f"{platform} did not return a post. Paste the original public video or reel URL.")
        url = urljoin(url, destination)
        parsed = urlsplit(url)
        if (parsed.scheme != "https" or parsed.port not in (None, 443)
                or _platform(parsed.hostname or "") != platform or not is_allowed(url)):
            raise ValueError("The share link redirected outside the supported platform.")
        if parsed.path.startswith(("/login", "/accounts/login", "/checkpoint")):
            raise ValueError(f"{platform} requires sign-in. Use a publicly accessible video link.")
    return url
