"""Put ndr_events.jsonl and sample_conversations.jsonl in data/, then run this."""
import json
from collections import Counter
from pathlib import Path


def flatten(d, prefix=""):
    for k, v in d.items():
        if isinstance(v, dict):
            yield from flatten(v, f"{prefix}{k}.")
        else:
            yield prefix + k, v


for path in sorted(Path("data").glob("*.jsonl")):
    rows = [dict(flatten(json.loads(x))) for x in path.read_text(encoding="utf-8").splitlines() if x.strip()]
    print(f"\n== {path.name}: {len(rows)} records")
    for key in sorted({k for r in rows for k in r}):
        values = [r.get(key) for r in rows]
        missing = sum(v in (None, "", []) for v in values)
        counts = Counter(str(v) for v in values if v not in (None, "", []))
        print(f"{key}: missing={missing}, distinct={len(counts)}")
        if len(counts) <= 15:  # only categories; avoids printing PII
            print("   ", dict(counts.most_common()))
