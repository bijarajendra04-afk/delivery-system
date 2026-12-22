# Dellivery NDR Rescue: Day 1
## Setup
    python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    cp .env.example .env
## Run
1. `python scripts/create_tenant.py <sandbox-url>`, then put the URL and key in `.env`.
2. Check every ASSUMPTION below against the sandbox docs.
3. `python -m pytest`
4. `uvicorn backend.main:app --reload`, open http://127.0.0.1:8000/docs and call `POST /api/sync`.
5. `python scripts/dataset_analysis.py` (files in `data/`).

## Assumptions to verify
- Auth is `Authorization: Bearer <key>`; idempotency header is `Idempotency-Key`.
- NDR list path, shipment path and `cursor` / `next_cursor` pagination.
- All write actions use POST.
- Event field names (see `services/ingest.py`).

A full sync of 2,000 events needs 40 requests, so it takes just over a minute under the rate limit.

## Known limitations
Rate limit is per process (run one worker); write-backs are not yet logged to `tms_operations` (Day 2); no API auth yet, so do not deploy publicly.
