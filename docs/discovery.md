# Discovery note: Dellivery NDR Rescue

## Problem
Dellivery ships for 2,000 D2C brands. About 18% of cash-on-delivery shipments fail on the first attempt (NDR). Each return to origin (RTO) costs the brand ₹150 to ₹200 in two-way freight, and brands are leaving over RTO rates.

## Users
- **Customer:** wants to fix a failed delivery quickly, in their own language.
- **NDR desk (40 people, Gurugram):** needs to see every chat and step in.
- **Ops head:** needs to know how many shipments were rescued and at what cost.
- **Brands:** want fewer returns and no unapproved promises.

## Today's process
The desk calls customers from a spreadsheet. They reach about 35%, usually after the courier has already marked the shipment for return.

## Success metrics (4 weeks)
| Metric | Target |
|---|---|
| RTO rate on pilot brands | from 31% to below 24% |
| Re-attempt success | above 70% |
| Median time to resolve | under 2 hours |
| First contact after failure | within 30 minutes |
| AI and messaging cost per rescued shipment | at most ₹10, or explained to finance |

## Scope
Chat in English, Hinglish, Hindi and Tamil; re-attempt (today to 3 days ahead, no Sunday, three slots); address correction with pincode check; switch to prepaid; RTO confirmation; STOP; TMS write-back; ops console with human takeover.

## Not in scope
Real WhatsApp integration (a web chat stands in), refunds, discounts, voice calls, per-brand settings, cost tracking.

## Key decisions
- Rules read common replies; AI is used only when they do not understand. This keeps cost and data exposure low.
- Nothing except STOP is written without the customer confirming.
- Writes carry an idempotency key so a retry cannot book twice.

## Risks
| Risk | Handling | Still open |
|---|---|---|
| Wrong reschedule | Confirm with YES before writing; timeline records it | Desk must correct it by hand |
| Double booking | Idempotency key | Not tested against forced failures live |
| TMS errors and 30/min limit | Retries with backoff, spaced calls | Many chats will queue |
| Message misunderstood | AI fallback, human takeover | No automatic alert to the desk |
| Personal data reaching AI | Phone, pincode and common address formats masked | Names and unusual addresses may pass |
| Data loss | Saved to a file | Free hosting can erase it; needs a database |

## Week 1 of a real rollout
Contact and reply rate, wrong bookings (checked by sampling chats), share handed to the desk, STOP rate, re-attempt success, time to resolve.
