# Dellivery NDR Rescue
Chat agent that rescues failed cash-on-delivery shipments and writes the result back to the TMS.

**Live:** https://delivery-system-2663.onrender.com/ (ops console: `/ops.html`)

## How it works
NDR event → agent (`src/agent.js`) → web chat → TMS write-back (`src/tms.js`) → ops console (`src/ops.js`).
Rules read replies first. If they fail, `src/ai.js` asks an AI model (Groq, `openai/gpt-oss-20b`) for the meaning only.

## Run
Needs Node 20.12+. `npm install`, copy `.env.example` to `.env`, then `npm start`.

| Variable | Purpose |
|---|---|
| `ENABLE_EVAL` | `true` enables the chat and test hooks |
| `OPS_TOKEN` | Ops console password |
| `AI_API_KEY` | Optional; without it only rules are used |
| `TMS_URL` | TMS address |
| `POLL_KEY` | Optional; picks up new NDRs automatically |

## Test
`npm test` (agent, AI fallback, retries, pagination and masking, with fakes).
`node eval/run.js <sample_conversations.jsonl>`: 300/300 on the pilot samples. The rules were tuned on these, so expect lower on new messages.

## Known limits
- Set `MONGODB_URI` to keep data in MongoDB; otherwise a local file is used.
- With `POLL_KEY` set, at most `POLL_LIMIT` (25) chats are opened automatically.
- Rate limiting has no automated test.
- One reminder per silence, logged and shown in the web chat.
- Per-brand settings are in `config/brands.json`. AI cost is an estimate. No voice call.
