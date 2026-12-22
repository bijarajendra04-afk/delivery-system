import sqlite3
from contextlib import contextmanager
from backend.config import settings

SCHEMA = """
CREATE TABLE IF NOT EXISTS shipments(awb TEXT PRIMARY KEY, ndr_id TEXT, brand TEXT, reason TEXT,
 language TEXT, attempt INTEGER, raw TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS conversations(id INTEGER PRIMARY KEY, awb TEXT REFERENCES shipments(awb),
 state TEXT DEFAULT 'NEW', language TEXT, reminder_sent INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, conversation_id INTEGER REFERENCES conversations(id),
 sender TEXT, body TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS outcomes(id INTEGER PRIMARY KEY, conversation_id INTEGER REFERENCES conversations(id),
 action TEXT, data TEXT, confirmed INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS timeline_events(id INTEGER PRIMARY KEY, awb TEXT, event TEXT, detail TEXT,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS tms_operations(idempotency_key TEXT PRIMARY KEY, awb TEXT, action TEXT,
 payload TEXT, status TEXT, response TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS brand_configs(brand TEXT PRIMARY KEY, config TEXT DEFAULT '{}');
"""


@contextmanager
def connect():
    conn = sqlite3.connect(settings.db_path, timeout=10)
    conn.row_factory = sqlite3.Row
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def init_db():
    with connect() as c:
        c.executescript(SCHEMA)
