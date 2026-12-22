import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from backend.config import settings
from backend.database.db import connect, init_db
from backend.integrations.tms_client import TMSClient, TMSError
from backend.services.ingest import sync_events

client = TMSClient(settings)
sync_lock = asyncio.Lock()
FIELDS = "awb, ndr_id, brand, reason, language, attempt, updated_at"  # no raw PII


async def run_sync():
    async with sync_lock:
        return await sync_events(client)


async def poll():
    while True:
        try:
            await run_sync()
        except Exception as e:
            logging.error("poll failed: %s", type(e).__name__)
        await asyncio.sleep(settings.poll_seconds)


@asynccontextmanager
async def lifespan(app):
    init_db()
    task = asyncio.create_task(poll()) if settings.poll_seconds > 0 else None
    yield
    if task:
        task.cancel()
    await client.close()


app = FastAPI(title="Dellivery NDR Rescue", lifespan=lifespan)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/sync")
async def sync():
    try:
        return await run_sync()
    except TMSError as e:
        raise HTTPException(502, str(e))


@app.get("/api/shipments")
def shipments(limit: int = 50, offset: int = 0):
    with connect() as c:
        rows = c.execute(f"SELECT {FIELDS} FROM shipments ORDER BY awb LIMIT ? OFFSET ?",
                         (min(max(limit, 1), 200), max(offset, 0))).fetchall()
    return [dict(r) for r in rows]


@app.get("/api/shipments/{awb}")
def shipment(awb: str):
    with connect() as c:
        row = c.execute(f"SELECT {FIELDS} FROM shipments WHERE awb=?", (awb,)).fetchone()
    if not row:
        raise HTTPException(404, "not found")
    return dict(row)
