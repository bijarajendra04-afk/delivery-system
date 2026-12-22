import asyncio
import hashlib
import json
import random
import time
from collections import deque
import httpx


class TMSError(Exception):
    def __init__(self, message, status=None):
        super().__init__(message)
        self.status = status


class RateLimiter:
    """Sliding window: at most `limit` requests in any `window` seconds (per process)."""

    def __init__(self, limit=30, window=60.0):
        self.limit, self.window = limit, window
        self.calls, self.lock = deque(), asyncio.Lock()

    async def acquire(self):
        async with self.lock:
            while True:
                now = time.monotonic()
                while self.calls and now - self.calls[0] >= self.window:
                    self.calls.popleft()
                if len(self.calls) < self.limit:
                    self.calls.append(now)
                    return
                await asyncio.sleep(self.window - (now - self.calls[0]))


def idempotency_key(awb, action, payload, ndr_id=""):
    """Same logical operation -> same key, so a retry cannot double-book."""
    text = json.dumps([awb, action, payload, ndr_id], sort_keys=True)
    return hashlib.sha256(text.encode()).hexdigest()


class TMSClient:
    def __init__(self, settings, transport=None, max_retries=4, backoff=1.0):
        self.s, self.max_retries, self.backoff = settings, max_retries, backoff
        self.limiter = RateLimiter()
        self.http = httpx.AsyncClient(
            base_url=settings.tms_base_url, timeout=20, transport=transport,
            headers={settings.tms_auth_header: settings.tms_auth_prefix + settings.tms_api_key})

    async def request(self, method, path, **kwargs):
        for attempt in range(self.max_retries + 1):
            await self.limiter.acquire()
            delay = self.backoff * 2 ** attempt + random.random() * self.backoff
            try:
                r = await self.http.request(method, path, **kwargs)
            except httpx.TransportError as e:
                if attempt == self.max_retries:
                    raise TMSError(f"network error: {type(e).__name__}")
            else:
                if r.is_success:
                    return r.json() if r.content else {}
                retryable = r.status_code == 429 or r.status_code >= 500
                if not retryable or attempt == self.max_retries:
                    raise TMSError(f"{method} failed with HTTP {r.status_code}", r.status_code)
                wait = r.headers.get("Retry-After", "")
                if wait.isdigit():
                    delay = max(delay, int(wait))
            await asyncio.sleep(delay)

    async def iter_ndr_events(self):
        cursor, seen = None, set()
        while True:
            params = {"limit": 50}
            if cursor is not None:
                params[self.s.tms_page_param] = cursor
            body = await self.request("GET", self.s.tms_ndr_path, params=params)
            items = body if isinstance(body, list) else next(
                (body[k] for k in ("data", "items", "events", "results") if k in body), None)
            if items is None:
                raise TMSError(f"unknown response shape, keys: {list(body)}")
            for item in items:
                yield item
            cursor = None if isinstance(body, list) else body.get("next_cursor") or body.get("next_page")
            if not cursor or cursor in seen:
                return
            seen.add(cursor)

    async def get_shipment(self, awb):
        return await self.request("GET", self.s.tms_shipment_path.format(awb=awb))

    async def validate_pincode(self, pincode):
        return await self.request("GET", f"/v1/pincodes/{pincode}")

    async def _write(self, awb, action, payload, key):
        return await self.request("POST", f"/v1/shipments/{awb}/{action}",
                                  json=payload, headers={"Idempotency-Key": key})

    async def reattempt(self, awb, payload, key):
        return await self._write(awb, "reattempt", payload, key)

    async def update_address(self, awb, payload, key):
        return await self._write(awb, "address", payload, key)

    async def set_payment_mode(self, awb, payload, key):
        return await self._write(awb, "payment-mode", payload, key)

    async def rto(self, awb, payload, key):
        return await self._write(awb, "rto", payload, key)

    async def opt_out(self, awb, payload, key):
        return await self._write(awb, "opt-out", payload, key)

    async def close(self):
        await self.http.aclose()
