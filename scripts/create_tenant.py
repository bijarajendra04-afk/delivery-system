"""Usage: python scripts/create_tenant.py https://sandbox-url '{"name":"my-team"}'
Check the sandbox docs for the required body. The response contains your key: keep it private."""
import sys
import httpx

body = sys.argv[2] if len(sys.argv) > 2 else "{}"
r = httpx.post(sys.argv[1].rstrip("/") + "/v1/sandbox/tenants", content=body,
               headers={"Content-Type": "application/json"}, timeout=20)
print(r.status_code, r.text)
