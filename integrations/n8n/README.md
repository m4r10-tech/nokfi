# n8n-nodes-nokfi

This is an n8n community node for [Nokfi](https://nokfi.app): the AI for small-business documents and finance.

- **Issue invoices** in your name: gap-free numbering, VAT, IRPF withholding and equivalence surcharge computed by Nokfi, added to your books, with PDF, e-invoice (UBL 2.5, Facturae, Factur-X) and the VERI*FACTU record. Rectify, cancel, mark as paid or rejected, and download them.
- **Save supplier invoices**: the attachments of an email go in, and each invoice is read, checked and saved in your books with its document.
- **Quotes from draft to invoice**: create, send with a link to accept online (and a deposit), convert to an invoice. Also recurring invoices, unpaid invoices and payment reminders.
- **Extract invoices** from PDFs, images or text and get the same JSON every time, with **validation done by Nokfi, not by the AI**: totals (base + VAT − withholding = total), Spanish NIF/CIF/NIE check digits, dates and usual VAT rates.
- **Run financial analyses** (sales, cash, stock, purchases, profit, two-period comparison, document folders) and get a structured report: summary, key figures, priorities and an action plan.
- **Spanish tax tools without AI** (no quota): validate NIF/NIE/CIF, VAT with the equivalence surcharge, IRPF withholding, Modelo 130 and the tax calendar.
- **Nokfi Trigger**: 36 events, such as a customer accepting a quote, an invoice being paid or overdue, cash running low or a tax deadline getting near. Signed webhooks, registered automatically.
- **The owner decides**: what needs their approval waits for it, without breaking the workflow.
- **Check your usage** (plan, daily credits, credits used today and credit pack balance; 1 credit = 1 AI analysis or invoice reading).

Data is processed by AI providers that do not train on it. Documents read with Invoice › Extract are not stored. The ones uploaded with Ledger Entry › Save Supplier Invoices or Attach File are: encrypted, for up to 15 months or until you delete them.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Approvals](#when-the-owner-must-approve) · [Trigger](#nokfi-trigger) · [Examples](#examples) · [Without installing anything](#without-installing-anything) · [Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation and install `n8n-nodes-nokfi`.

## Credentials

1. Sign in to Nokfi and open **Developers → Keys**.
2. Create a key. Name it after the client or workflow: Nokfi shows the usage of each key separately.
   - **Live keys** (`nk_live_…`, Pro and Max plans) work with your data and use your quota.
   - **Test keys** (`nk_test_…`, every plan) validate input the same way and return realistic sample data, without using quota. Test mode is separate from live: a test key never sees your real analyses, customers, books or webhooks. Build and test with them, then switch.
3. In n8n, create a **Nokfi API** credential and paste the key. Leave the base URL as `https://nokfi.app`.

The credential test calls `GET /api/v1/usage`.

## Operations

| Resource | Operation | What it does |
|---|---|---|
| Invoice | Issue | Issues an invoice: customer from your address book (ID), typed in (saved to the address book) or none (simplified invoice, up to 400 € VAT included); one or more lines; optional withholding, equivalence surcharge, exemption, dates, series and language. Returns the invoice with its number and totals. *Send to the Customer* also emails it. If the email fails, the invoice is already issued: the item has `sent: false` and `send_error`. |
| Invoice | Rectify | Corrective invoice for the difference (lines usually with a negative quantity) and a reason. |
| Invoice | Cancel | Cancels an invoice issued by mistake: kept as cancelled, out of your books, with its VERI*FACTU cancellation record. |
| Invoice | Set Status | Rejected (with reason) or accepted again; paid (with date) or unpaid. |
| Invoice | Get / Get Many | An invoice with lines, events and VERI*FACTU record; or the list, with date, status, paid and search filters. |
| Invoice | Send | Emails an issued invoice (PDF), with the e-invoice attached if you want. |
| Invoice | Get Receivables | Who owes you money, most overdue first, and whether a reminder can be sent now. |
| Invoice | Send Payment Reminder | Emails the customer a reminder: three at most, 14 days apart. |
| Invoice | Download | PDF or e-invoice (UBL 2.5, Facturae 3.2.2, Factur-X, CII) into a binary field, ready to attach to an email. |
| Invoice | Extract | Reads up to 5 documents per request (PDF, JPG, PNG, WebP or text). Use `*` as the binary field to send every attachment of the item. Outputs one item per invoice (or one item with all of them). |
| Ledger Entry | **Save Supplier Invoices** | Every file of the item (`*` for all the attachments) is uploaded, read and saved as an expense with its document. One item per invoice: `{ saved, reason, message, ledger_entry_id, file_name, party_name, invoice_number, invoice_date, total, warnings }`. What is not an invoice, does not add up, is repeated or cannot be read is not saved, and `reason` says why. |
| Ledger Entry | Create / Get / Update / Mark as Paid | One income or expense of your books. |
| Ledger Entry | Get Many | Searches the books, or adds them up (*Output: Totals*). |
| Ledger Entry | Attach File / Download File | The document of an entry. |
| Quote | Create / Get / Get Many / Download | Draft quotes, with what the customer did online, and their PDF. |
| Quote | Send | Emails it. *Let the Customer Accept Online* adds a link and, if you want, a deposit. |
| Quote | Set Status / Convert to Invoice | Open, accepted or rejected; or issues its invoice, only once. |
| Recurring Invoice | Get Many / Create / Update | Invoices that repeat every few months. The owner always approves them. |
| Business | Get Briefing / Get Spendable Money | Cash, taxes, who owes money and what matters today; or what is free to spend. |
| Business | Check Before Acting | Before paying, issuing, saving or claiming: changed bank account, repeated invoice, new supplier, low cash. Answers `allow`, `warn` or `block` with its reasons. |
| Business | Get Quarter Status / Ask Supplier for an Invoice | What is missing to close a quarter, and an email to the supplier of a payment without invoice. |
| Approval | Get | What the owner decided about a pending action, and its result. It can wait up to 60 minutes. |
| Event | Get Many | What happened in the account. With *Only New Since the Last Execution*, a Schedule Trigger replaces the Nokfi Trigger where n8n cannot receive webhooks. |
| Analysis | Create | Runs an analysis. For spreadsheets, "All Input Items as Rows" sends the whole input (e.g. a Google Sheets node) as one table. |
| Analysis | Get / Get Many | Reads reports you already have. |
| Analysis | Rename / Delete | Changes the title of a saved report, or deletes it with its action plan (the credit is not returned). With a test key they return "not found". |
| Customer | Get / Update | One customer. Changing their name, tax ID or email always needs the owner's approval. |
| Customer | Get Many / Create | Lists or searches your address book, or adds a customer (with a test key the list is empty and a new customer is only validated). |
| Job | Get | Status and result of a background job (*Run in Background*), kept 24 h. |
| Tax | Validate Tax ID | NIF, NIE or CIF check digit, entity type and EU VAT number. |
| Tax | Calculate VAT | VAT with or without VAT included, plus the equivalence surcharge. |
| Tax | Calculate Withholding | IRPF withholding (professional 15 %, new professional 7 %, rental 19 %…) and the invoice total. |
| Tax | Estimate Modelo 130 | From your year-to-date figures or from your Nokfi ledger. |
| Tax | Get Quarter Summary | VAT (303) and IRPF (130) of a quarter from your Nokfi ledger. |
| Tax | Get Fiscal Calendar | Upcoming deadlines (303, 130, 111, 115, 390…) with days left, one item each. |
| Usage | Get | Plan, daily quota and analyses used today. |

Issuing and managing invoices uses no AI and no quota; your issuer details (legal name, tax ID, address) are filled in once in the Nokfi app. Issued invoices are never edited: rectify or cancel them. With a test key, invoices are test documents (`TEST-` numbering) that never reach your books or the tax agency. Every Issue and Rectify request carries an `Idempotency-Key` (set your own, e.g. the order ID, in *Additional Fields*): for **30 days** the same key returns the same invoice instead of issuing a new one; after that it can be used again.

Every invoice extraction and every analysis uses **1 analysis from your daily quota** (the same quota as the web app); the tax tools use none. Save Supplier Invoices uses 1 for every 5 files, and e-invoices (XML) are read without AI and use none. Maximum 120 requests per minute per key. Requests carry an `Idempotency-Key`, so n8n's *Retry On Fail* never charges twice (keys last 24 h; errors are not stored, so a retry after an error really runs). A rate-limited request (429) is repeated once if Nokfi asks to wait up to 60 seconds.

Lists have **Return All** and **Limit**. Errors show Nokfi's message, its code and the field, if there is one; with *Continue On Fail*, the new operations also put `error_code` and `field` in the item.

**Run in Background**: Invoice › Extract and Analysis › Create can return a job right away (`?async=true`). Pair it with the Nokfi Trigger (*Job Completed*) or Job › Get to get the result.

### When the owner must approve

Nokfi does not let an API key do everything alone: depending on the permissions of the key (**Developers → Agents**), the owner gets an email and decides. When they say yes, **Nokfi does it by itself**: do not send it again. *If the Owner Must Approve* says what the node does meanwhile:

| Option | What comes out |
|---|---|
| Return It as Pending (default in the operations new in 0.5.0) | An item `{ owner_approval: "pending", approval_id, approve_url, expires_at, message }`, and the workflow goes on. |
| Wait for the Answer | Waits up to 60 minutes (10 by default). Approved: the normal result. Rejected: an error. No answer in time: the pending item. |
| Stop With an Error (default in the operations that already existed) | An error with the link to approve it. |

Save Supplier Invoices asks once for up to 20 invoices, not once per invoice. To ask later, use Approval › Get with the `approval_id`.

### Nokfi Trigger

Choose the events and activate the workflow: the trigger registers its webhook in Nokfi (you'll see it in **Developers → Webhooks**) and deletes it when you deactivate the workflow. Every request is checked against the `Nokfi-Signature` HMAC; unsigned or old requests get a 401. Your n8n instance must be reachable on a public https URL. If Nokfi disabled the webhook after too many failed deliveries, or you changed the events, the trigger reactivates and updates it the next time the workflow is activated. **Only Live Events** is on by default; a webhook created with a test key only receives test events, so turn it off while you build with a test key.

**Only Changes Made By** keeps the events caused by the owner, a customer, an automation or an API key or AI. If your workflow changes something in Nokfi and also listens to it, leave *API Key or AI* out: otherwise it would start itself again and again. Events that do not say who did it always pass.

| Event | `type` | When |
|---|---|---|
| Agent: Approval Decided | `agent.approval_decided` | The owner approved or rejected something an API key or an AI asked for. |
| Agent: Approval Requested | `agent.approval_requested` | An API key or an AI needs the approval of the owner. |
| Agent: Entries Added | `agent.entry_added` | An API key or an AI added entries to the books. |
| Analysis: Completed | `analysis.completed` | A report finished (from the API or the web app). |
| Cash: Low | `cash.low` | The 90-day forecast goes below the safety cushion (once a day). |
| Customer: Created | `customer.created` | A new customer in the address book. |
| Customer: Deleted | `customer.deleted` | A customer was deleted from the address book. |
| Customer: Updated | `customer.updated` | The details of a customer changed (with the fields that changed). |
| Fiscal: Deadline Near | `fiscal.deadline` | A tax deadline (303, 130, 111…) is 7 days or 1 day away. |
| Invoice: Cancelled | `invoice.cancelled` | An issued invoice was cancelled. |
| Invoice: Issued | `invoice.issued` | An invoice was issued (from the API, the MCP or the web app). |
| Invoice: Overdue | `invoice.overdue` | An unpaid invoice is past its due date (once per invoice). |
| Invoice: Paid | `invoice.paid` | An invoice was marked as paid. |
| Invoice: Rejected | `invoice.rejected` | The customer rejected an invoice (with the reason). |
| Invoice: Rejection Undone | `invoice.accepted` | A rejection was undone: the invoice is accepted again. |
| Invoice: Reminder Sent | `invoice.reminder_sent` | A payment reminder was emailed to the customer. |
| Invoice: Sent | `invoice.sent` | An invoice was emailed to the customer. |
| Invoice: Unpaid | `invoice.unpaid` | A payment was undone. |
| Job: Completed | `job.completed` | An async job (?async=true) finished; the result is included. |
| Job: Failed | `job.failed` | An async job failed. |
| Leak: Detected | `leak.detected` | This month there is a repeated charge or a price increase. |
| Ledger: Entries Added | `ledger.entries_created` | New income or expenses in the books, once per batch. |
| Ledger: Entry Deleted | `ledger.entry_deleted` | An entry was deleted from the books. |
| Ledger: Entry Updated | `ledger.entry_updated` | An entry changed (with the fields that changed). |
| Quota: Threshold Reached | `quota.threshold` | You reached 80 % or 100 % of today’s quota. |
| Quote: Accepted | `quote.accepted` | The customer accepted a quote online, or it was marked as accepted. |
| Quote: Created | `quote.created` | A new quote, not sent yet. |
| Quote: Declined | `quote.declined` | A quote was rejected. |
| Quote: Deposit Paid | `quote.deposit_paid` | The deposit of a quote was paid. |
| Quote: Invoiced | `quote.invoiced` | A quote became an invoice. |
| Quote: Price Proposed | `quote.proposal` | The customer proposed another price. |
| Quote: Sent | `quote.sent` | A quote was emailed to the customer. |
| Quote: Viewed | `quote.viewed` | The customer opened the link of a quote for the first time. |
| Quote: Withdrawn | `quote.withdrawn` | A consumer withdrew in time after accepting. |
| VERI*FACTU: Record Accepted | `verifactu.accepted` | The Spanish tax agency accepted an invoice record (status may be accepted_errors). |
| VERI*FACTU: Record Rejected | `verifactu.rejected` | The Spanish tax agency rejected an invoice record (with the error code). |

### Invoice output

```json
{
  "file_name": "invoice.pdf",
  "issuer_name": "Talleres Ruiz SL", "issuer_nif": "B12345674",
  "invoice_number": "F-2026-017", "invoice_date": "2026-09-14",
  "base": 1000, "vat_rate": 21, "vat_amount": 210, "irpf_amount": 0, "total": 1210,
  "checks": { "totals_ok": true, "nif_valid": true, "recipient_nif_valid": null, "date_valid": true, "vat_rate_valid": true },
  "warnings": []
}
```

Documents that cannot be read come out as items with `is_invoice: false` and an `error` code (`pdf_scanned`, `unsupported_type`, `file_too_large`…). Scanned PDFs must be sent as images.

## Examples

- **Supplier invoices to your books**: Gmail Trigger (download attachments) → Nokfi (Ledger Entry › Save Supplier Invoices) → IF `saved` is false → an email to yourself with `reason`.
- **A customer accepts a quote**: Nokfi Trigger (Quote: Accepted) → create the project in your tool.
- **Invoices from email to a spreadsheet**: Gmail Trigger (download attachments) → Nokfi (Invoice › Extract, binary field `*`) → IF `checks.totals_ok` → Google Sheets (append row).
- **Weekly sales report**: Schedule Trigger → Google Sheets (read) → Nokfi (Analysis › Create, Sales, All Input Items as Rows) → Send Email with `{{ $json.report.summary }}`.
- **Tax deadline reminder to Slack**: Nokfi Trigger (Fiscal: Deadline Near) → Slack with `{{ $json.data.models.join(', ') }} due on {{ $json.data.date }}`.
- **Background invoice batch**: Nokfi (Invoice › Extract, Run in Background) in one workflow, Nokfi Trigger (Job: Completed) → Google Sheets in another.
- **Invoice every paid order**: Shopify/WooCommerce Trigger (order paid) → Nokfi (Invoice › Issue, Send to the Customer, Idempotency Key `{{ $json.id }}`) → Nokfi (Invoice › Set Status, Paid).
- **Chase rejected invoices**: Nokfi Trigger (Invoice: Rejected) → Slack with `{{ $json.data.number }}: {{ $json.data.reason }}`.
- **AI Agent tool**: the node can be used as a tool by n8n's AI Agent.

## Without installing anything

- **Templates**: Nokfi has six ready-made workflows in **Developers → Templates**, in six languages. They use the HTTP Request node with a Bearer Auth credential: supplier invoices from email to your books, an online sale invoiced, paid and sent, news to Telegram, invoices to Google Sheets, a monthly summary and a weekly cash report.
- **MCP Client**: n8n already has this node, and Nokfi has an MCP server with 57 tools. Endpoint `https://nokfi.app/api/mcp`, Server Transport *HTTP Streamable*, Authentication *Bearer Auth* with your `nk_live_…` key. Choose a tool and fill in its fields, or connect *MCP Client Tool* to an AI Agent. Add `?tools=invoices,quotes` to the endpoint to show only some groups of tools.

## Resources

- [Nokfi API documentation](https://nokfi.app/api-docs)
- [OpenAPI specification](https://nokfi.app/api/v1/openapi.json)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)

## Source and publishing

The source of truth for this node is the Nokfi repository, folder `integrations/n8n/`:
every change is made and reviewed there first, together with the API change it needs.
The [`n8n-nodes-nokfi`](https://github.com/m4r10-tech/n8n-nodes-nokfi) repository is the
copy that gets published (n8n requires publishing from GitHub Actions with npm provenance).
To sync it, copy everything from `integrations/n8n/` into that repository except
`node_modules/`, `dist/`, `.git/`, `.github/`, `.gitignore` and `.prettierrc.js` (those only
exist there), run `npm run lint` and `npm run build`, and commit. Pushing a `vX.Y.Z` tag
there publishes that version to npm. Never edit the published copy directly.

## Compatibility

Built with `@n8n/node-cli` and tested with n8n 1.x. No runtime dependencies.

## License

[MIT](LICENSE.md)
