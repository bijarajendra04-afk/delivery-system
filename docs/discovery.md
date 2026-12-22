# Discovery note
Source: project plan. Verify against client_brief.md, kickoff_transcript.md and README.md.

## Users
Customers with a failed delivery; operations staff (Ritu, Fatima).
## Current manual process
TODO: take from the transcript.
## Business problems
Failed deliveries turning into RTO (baseline 31%).
## Success metrics (four-week rollout targets)
RTO below 24%; re-attempt success above 70%; median resolution under 2 h; AI cost per rescued shipment ₹10 or less, or explained to finance.
## Scope
Five NDR reasons; English, Hinglish, Hindi, Tamil; web chat; ops console; TMS write-back.
## Non-scope (for now)
WhatsApp Business, voice calls, multi-agent setup, advanced analytics.
## Constraints
Poll the TMS (webhook drops events); 50 events per page; 30 requests/min per key; idempotency keys; validate pincodes; one reminder, then human takeover; no messages after STOP.
## Risks
Duplicate writes after lost responses; wrong reschedule from a bad extraction; PII leaking to logs or the LLM; missing language (613 of 2,000).
