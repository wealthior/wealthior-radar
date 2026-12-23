"""A small JSON-over-HTTPS client built on the standard library."""

from __future__ import annotations

import json
from collections.abc import Callable, Mapping
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

MAX_RESPONSE_BYTES = 8_000_000

Transport = Callable[..., Any]


class HttpError(RuntimeError):
    """The request failed or the response was not usable JSON."""


class _NoRedirect(HTTPRedirectHandler):
    """Refuse redirects so credentials never travel to another host."""

    def redirect_request(self, *args: Any, **kwargs: Any) -> None:
        return None


def request_json(
    url: str,
    *,
    body: Mapping[str, Any] | None = None,
    headers: Mapping[str, str] | None = None,
    timeout: float = 30,
) -> Any:
    """Send a GET, or a POST when ``body`` is given, and decode the JSON response."""
    if not url.startswith("https://"):
        raise HttpError("Only HTTPS endpoints are allowed")
    data = None if body is None else json.dumps(body).encode()
    request = Request(url, data=data, method="GET" if data is None else "POST")
    request.add_header("Accept", "application/json")
    request.add_header("User-Agent", "wealthior-radar-collector")
    if data is not None:
        request.add_header("Content-Type", "application/json")
    for name, value in (headers or {}).items():
        request.add_header(name, value)
    try:
        with build_opener(_NoRedirect()).open(request, timeout=timeout) as response:
            payload = response.read(MAX_RESPONSE_BYTES + 1)
    except HTTPError as error:
        raise HttpError(f"HTTP {error.code} from {request.host}") from error
    except (URLError, TimeoutError, OSError) as error:
        raise HttpError(f"{request.host} is unreachable: {error}") from error
    if len(payload) > MAX_RESPONSE_BYTES:
        raise HttpError(f"Response from {request.host} exceeds the size limit")
    try:
        return json.loads(payload)
    except ValueError as error:
        raise HttpError(f"{request.host} did not return JSON") from error
