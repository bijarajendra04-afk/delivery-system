import json
from backend.database.db import connect


def pick(event, *names):
    """First present field, also looking inside a nested 'shipment' object."""
    for source in (event, event.get("shipment") or {}):
        for n in names:
            if source.get(n) not in (None, ""):
                return source[n]
    return None


def save_event(conn, e):
    awb = pick(e, "awb", "awb_number")
    if not awb:
        return False
    ndr_id = pick(e, "ndr_id", "event_id", "id")
    old = conn.execute("SELECT ndr_id FROM shipments WHERE awb=?", (awb,)).fetchone()
    conn.execute(
        """INSERT INTO shipments(awb,ndr_id,brand,reason,language,attempt,raw) VALUES(?,?,?,?,?,?,?)
        ON CONFLICT(awb) DO UPDATE SET ndr_id=excluded.ndr_id, brand=excluded.brand, reason=excluded.reason,
        language=excluded.language, attempt=excluded.attempt, raw=excluded.raw, updated_at=CURRENT_TIMESTAMP""",
        (awb, ndr_id, pick(e, "brand", "brand_name"), pick(e, "reason_code", "failure_reason", "reason"),
         pick(e, "preferred_language", "language"), pick(e, "attempt_number", "attempt"), json.dumps(e)))
    if old is None or old["ndr_id"] != ndr_id:
        conn.execute("INSERT INTO timeline_events(awb,event,detail) VALUES(?,?,?)", (awb, "NDR_RECEIVED", ndr_id))
    return True


async def sync_events(client):
    saved = skipped = 0
    async for event in client.iter_ndr_events():
        with connect() as conn:  # commit per event; a failed sync keeps what it fetched
            if save_event(conn, event):
                saved += 1
            else:
                skipped += 1
    return {"saved": saved, "skipped": skipped}
