# Changelog

## 0.5.0

Workflows saved with 0.4.0 make the same requests and return the same data.

- New **Ledger Entry** resource, with **Save Supplier Invoices**: the attachments of an email are uploaded, read, checked and saved in your books with their document, one item out per invoice. Also Create, Get, Get Many (or totals), Update, Mark as Paid, Attach File and Download File.
- New **Quote** resource: Create, Get, Get Many, Send (with a link to accept online and a deposit), Set Status, Convert to Invoice and Download.
- New **Recurring Invoice**, **Business** (briefing, spendable money, check before acting, quarter status, ask a supplier for an invoice), **Approval** and **Event** resources.
- Invoice: **Send**, **Get Receivables** and **Send Payment Reminder**; *Send to the Customer* in Issue; *Paid* filter in Get Many. Customer: **Get** and **Update**.
- **If the Owner Must Approve** in every operation that asks for it: return the item as pending, wait for the answer (up to 60 minutes) or stop with an error. The operations that already existed still stop with an error by default, now with the link to approve.
- Nokfi Trigger: all **36 events** (13 before), grouped by name, and **Only Changes Made By** so that a workflow that writes to Nokfi does not start itself.
- **Return All** in every list. It is on by default in Customer › Get Many, which already returned all of them.
- A rate-limited request (429) waits up to 60 s, as Nokfi says, and is repeated once.
- Errors show Nokfi's message, code and field.
- Fixed: Analysis › Create failed with "Could not get parameter" for every type other than Spreadsheet, and *Data (JSON)* was not shown.

API changes since 0.4.0 (they need no new node version):

- `POST /invoices`, `/rectify` and the `issue_invoice` tool accept `taxes: [{ vat_rate, vat_amount }]`, the VAT of each rate at most €0.01 away from base x rate, so that the invoice of a VAT-inclusive sale totals exactly what was paid. An invoice that cannot be issued answers its error before asking the owner. The online shop template uses it: it no longer stops on totals that rounded VAT cannot reach.
- Cancelling an invoice that does not exist, or setting its status, answers `404 not_found` at once instead of asking the owner first. The call log no longer counts the wait for the owner as response time.
- Also in MCP server 2.0.0: protocol 2026-07-28, next to the previous versions, which do not change. In apps that can open links, the owner's approval opens from the chat and the same call returns the result. For everyone else (REST and n8n included), `owner_approval_required` adds `approve_url`, a page where the signed-in owner decides, and `get_approval` accepts `wait_seconds` (up to 45) to wait for the answer in one call. `/api/mcp?tools=invoices,quotes` shows only some groups of tools; `read`, only those that do not write.
- Also in MCP server 2.0.0: 17 new webhook events (invoices sent, payment reminders, every step of a quote, books and customers), each with `source`: `owner`, `agent`, `automation` or `customer`. Webhooks subscribed to `*` get them too; the existing 19 do not change. If a workflow writes to Nokfi and also listens to it, skip events with `source: agent` to avoid loops. New `GET /events` to poll without a webhook, and the `whats_new` tool. 57 tools.
- Also in MCP server 2.0.0: quotes from draft to invoice (`/quotes`, with a link for the customer to accept them and a deposit), who owes money and payment reminders (`/receivables`), what is missing to close the quarter (`/quarter`) and recurring invoices (`/recurring`). `POST /invoices` accepts `send: true` to issue and email with one approval. An email address written by an AI needs the owner's approval the first time something is sent there. 56 tools.
- MCP server 2.0.0 and new REST routes: search the books with totals and correct an entry (`/ledger`), record a received invoice with its document (`POST /files`, then `file_id` in `/invoices/extract` and `/ledger`), read and change customers (`/customers/{id}`), and email an issued invoice (`/invoices/{id}/send`). `GET /invoices` accepts `paid`. Writes ask the owner like the agent tools; everything that existed before answers the same. 44 tools.
- MCP server 1.7.0: agent permit. When the owner turns it on for a key, the agent takes an exam (`start_exam`, `submit_exam`), then asks for everything, and earns room to act alone as the owner agrees with it. Until it passes, tools that write answer `403 agent_exam_required`. Off by default: nothing changes for other keys. 36 tools.
- MCP server 1.6.0: when the owner approves an agent request, Nokfi now does it right away (repeating the call returns the result, never a duplicate). New `get_approval` tool; the `agent.approval_decided` webhook adds `executed` and `error`. 34 tools.
- MCP server 1.5.0: OAuth 2.1 sign-in for MCP clients (no API key needed), and two new tools, `verify_passport` and `list_passports` (signed financial passport; also `POST /api/v1/passports/verify` and `GET /api/v1/passports`). 33 tools.
- Ledger: expenses accept `vat_period` (`2026-Q2`, the quarter to deduct their VAT in, from the invoice quarter up to the current one), and `POST /api/ledger` and the `add_ledger_entries` agent tool return `late_vat` for expenses from a quarter whose VAT return is already due. `GET /api/ledger?from&to` also returns `vat_moved_in`. MCP server 1.4.1.
- AI analyses are now called **credits** (1 credit = 1 AI analysis or invoice reading). Usage › Get also returns `daily_credits`, `daily_credits_used`, `daily_credits_left`, `pack_credits` and `credits_available`; `daily_quota` and `used_today` are kept. Credit packs (one-off, never expire) are used once the daily credits run out and share the balance with the web app.

## 0.4.0

- Analysis › **Rename** (new title, 1–120 characters) and **Delete** (the analysis and its action plan; the credit is not returned). With a test key they return "not found" and never touch real data.
- New **Customer** resource: Get Many (list or search your address book) and Create.
- New **Job** resource: Get the status and result of a background job (*Run in Background*).
- New **Tax › Get Quarter Summary**: VAT (303) and IRPF (130) of a quarter from your Nokfi ledger.
- Tax: the **5 %** VAT rate option is gone (it is no longer a Spanish VAT rate; the API rejects it), and the equivalence surcharge description lists 5.2 / 1.4 / 0.5 %.
- Invoice › Issue: the **Idempotency Key** lasts **30 days** (the description used to say "always"; before, the API kept it 24 h).
- Nokfi Trigger: **Only Live Events** is now **on by default** (workflows that relied on the old default receive no test events; turn it off while building with a test key). A webhook created with a test key only receives test events.
- Nokfi Trigger: the saved webhook is only forgotten when Nokfi answers 404 (a 429 or a network error no longer creates a second, orphaned webhook), and a webhook disabled after too many failed deliveries, or with different events, is reactivated and updated on activation. Deleting an already deleted webhook no longer fails.
- API behaviour this release relies on: test keys no longer see live data, 429 responses carry `Retry-After`, and errors are not stored by `Idempotency-Key`.

## 0.3.0

- **Issue invoices** from n8n (Invoice › Issue): Nokfi numbers them without gaps, computes VAT per rate, IRPF withholding and the equivalence surcharge, adds them to your books and creates the VERI*FACTU record. Customer from your address book, typed in, or none (simplified invoice).
- Invoice › **Rectify**, **Cancel**, **Set Status** (rejected/accepted, paid/unpaid), **Get**, **Get Many** and **Download** (PDF, UBL 2.5, Facturae 3.2.2, Factur-X or CII as binary data).
- Optional **Idempotency Key** (e.g. the order ID) so the same order never produces two invoices, even across executions.
- With a test key (`nk_test_…`) invoices are test documents (TEST- numbering) that never reach your books or the tax agency.
- Nokfi Trigger: new events Invoice Issued, Cancelled, Paid, Unpaid, Rejected, Rejection Undone, and VERI*FACTU Record Accepted / Rejected.
- Invoice › Extract reads **e-invoices** exactly, without AI and without using quota: Facturae 3.2.x (.xml/.xsig), UBL 2.x, CII and Factur-X/ZUGFeRD PDFs (`source_format` in the output, `ai_used: false`).

## 0.2.0

- New **Nokfi Trigger** node: starts a workflow on Analysis Completed, Job Completed, Job Failed, Quota Threshold (80 % / 100 %) or Fiscal Deadline (7 days and 1 day before). Registers and deletes its webhook automatically and verifies the `Nokfi-Signature` HMAC.
- New **Tax** resource (no AI, no quota): Validate Tax ID (NIF/NIE/CIF), Calculate VAT (with equivalence surcharge), Calculate Withholding (IRPF), Estimate Modelo 130, Get Fiscal Calendar.
- **Run in Background** option for Invoice › Extract and Analysis › Create (returns a job).
- Every POST sends an `Idempotency-Key`, so *Retry On Fail* never charges twice.
- Credential accepts test keys (`nk_test_…`) on every plan.

## 0.1.2

- Node categories: Finance & Accounting and Analytics (supported by n8n).

## 0.1.1

- First release published from GitHub Actions with npm provenance.
- Smaller package: build info file excluded.

## 0.1.0

- First release: Nokfi API credential; Invoice › Extract (PDF, image or text, with deterministic checks), Analysis › Create / Get / Get Many, Usage › Get. Usable as an AI Agent tool.
