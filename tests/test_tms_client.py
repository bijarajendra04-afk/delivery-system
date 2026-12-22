import asyncio
import httpx
from backend.config import Settings
from backend.integrations.tms_client import TMSClient, idempotency_key


def make(handler):
    return TMSClient(Settings(tms_base_url="http://tms"), httpx.MockTransport(handler), backoff=0)


def test_pagination():
    def handler(req):
        if "cursor" in req.url.params:
            return httpx.Response(200, json={"data": [{"awb": "B"}]})
        return httpx.Response(200, json={"data": [{"awb": "A"}], "next_cursor": "2"})

    async def run():
        return [e["awb"] async for e in make(handler).iter_ndr_events()]

    assert asyncio.run(run()) == ["A", "B"]


def test_retry_reuses_idempotency_key():
    keys = []

    def handler(req):
        keys.append(req.headers["Idempotency-Key"])
        return httpx.Response(503 if len(keys) == 1 else 200, json={})

    key = idempotency_key("A", "reattempt", {"date": "2026-12-24"})
    asyncio.run(make(handler).reattempt("A", {"date": "2026-12-24"}, key))
    assert keys == [key, key]
