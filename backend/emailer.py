import ipaddress
import logging
import os
import re
from html import escape
from html.parser import HTMLParser
from urllib.parse import urlparse

import httpx

logger = logging.getLogger(__name__)

EMAIL_BASE_URL = "https://integrations.emergentagent.com"

_SHORTENERS = ("bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly", "goo.gl", "rebrand.ly")
_CRED_ASK = ("reply with your password", "reply with the code", "send your password", "cvv",
             "send us your password", "enter your password below", "confirm your card number",
             "your full card number", "seed phrase", "recovery phrase", "verify your card",
             "social security number", "confirm your bank details")
_HOSTISH = re.compile(r"\b(?:https?://)?((?:[a-z0-9-]+\.)+[a-z]{2,})", re.I)


def _host_ok(host: str) -> bool:
    if not host or "xn--" in host:
        return False
    try:
        ipaddress.ip_address(host)
        return False
    except ValueError:
        pass
    return not any(host == s or host.endswith("." + s) for s in _SHORTENERS)


def _same_site(shown: str, real: str) -> bool:
    return shown == real or real.endswith("." + shown) or shown.endswith("." + real)


class _EmailScan(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags, self.urls, self.anchors = set(), [], []
        self._href, self._text = None, []

    def handle_starttag(self, tag, attrs):
        self.tags.add(tag.lower())
        self.urls += [v for k, v in attrs if k.lower() in ("href", "src") and v]
        if tag.lower() == "a":
            self._href = dict((k.lower(), v) for k, v in attrs).get("href")
            self._text = []

    def handle_data(self, data):
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self._href is not None:
            self.anchors.append((self._href, "".join(self._text)))
            self._href, self._text = None, []


def _assert_safe_email(subject: str, html: str) -> None:
    scan = _EmailScan()
    scan.feed(html)
    if scan.tags & {"form", "input", "textarea", "select"}:
        raise ValueError("No forms or input fields in email (G2)")
    body = f"{subject}\n{html}".lower()
    for p in _CRED_ASK:
        if p in body:
            raise ValueError(f"Email asks the recipient for credentials: {p!r} (G2)")
    for url in scan.urls:
        low = url.strip().lower()
        if low.startswith(("mailto:", "tel:", "cid:", "#")):
            continue
        if not low.startswith("https://"):
            raise ValueError(f"Email links/assets must be absolute https: {url!r} (G3)")
        host = urlparse(low).hostname or ""
        if not _host_ok(host) or urlparse(low).username is not None:
            raise ValueError(f"Shortened, numeric-host or credential-bearing URL: {url!r} (G3)")
    for href, text in scan.anchors:
        real = urlparse(href.strip().lower()).hostname or ""
        if not real:
            continue
        for m in _HOSTISH.finditer(text):
            if not _same_site(m.group(1).lower(), real):
                raise ValueError(f"Anchor text {m.group(1)!r} != real link host {real!r} (G3)")


async def send_email(*, to: list, subject: str, html: str) -> str:
    """Returns the provider id; raises on failure."""
    if not os.environ.get("EMERGENT_EMAIL_KEY"):
        raise RuntimeError("email key not set")
    _assert_safe_email(subject, html)
    payload = {"to": to, "subject": subject, "html": html, "from_name": os.environ.get("EMAIL_FROM_NAME", "ClinFlow")}
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(f"{EMAIL_BASE_URL}/api/v1/email/send",
                                 headers={"X-Email-Key": os.environ.get("EMERGENT_EMAIL_KEY", "")}, json=payload)
    if resp.status_code >= 400:
        try:
            code = resp.json().get("code", "")
        except ValueError:
            code = ""
        logger.warning("Urgent email not sent (%s %s): %s", resp.status_code, code, resp.text[:300])
        raise RuntimeError(code or f"HTTP {resp.status_code}")
    return resp.json().get("id", "")


def urgent_email_html(enc: dict, reasons: list) -> str:
    p = enc["patient"]
    items = "".join(f"<li>{escape(r)}</li>" for r in reasons)
    brand = escape(os.environ.get("EMAIL_FROM_NAME", "ClinFlow"))
    return (f'<table role="presentation" width="100%"><tr><td style="padding:24px;font-family:Arial,sans-serif;color:#12334A">'
            f'<p style="font-size:12px;letter-spacing:1px;color:#b42318;font-weight:bold">URGENT CLINICIAN REVIEW REQUESTED</p>'
            f'<p>Encounter <strong>{escape(enc["token"])}</strong> - {escape(p["name"])}, {escape(str(p["age"]))} '
            f'{escape(p.get("gender", ""))}, preferred language {escape(p.get("language", ""))}.</p>'
            f'<p>Potentially serious findings were flagged during nurse intake:</p><ul>{items}</ul>'
            f'<p>This has been pinned to the top of the doctor dashboard. Documentation and nurse validation may still be in progress. '
            f'Please sign in to {brand} to review.</p>'
            f'<p style="font-size:12px;color:#667">Sent by {brand}. Flags are decision support only and are not a diagnosis.</p>'
            f'</td></tr></table>')
