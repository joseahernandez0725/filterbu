# FilterBu reference

The details behind the [README](../README.md): what each place receives, the configuration, sending, and how to reuse the core.

## Bank statement: what each place gets

| | Stays on this device | Cloud summary (Gemini, optional) | The owner's business account (**Send to my business**, optional) |
|---|---|---|---|
| Raw description, rows in "Stays on this device", business line, rules, labels, reasons | yes | never | never |
| Rows in "Goes to the cloud", cleaned | yes | yes: date, cleaned description, the owner's share; at most the 400 most recent | yes: at most 500 rows |
| The owner's share of a mixed bill | yes | yes | yes, as signed cents |
| The percentage, the original amount of a mixed bill | yes | never | never |
| Row_Key (a hash of the bank row) | yes | never | yes |

**What the server keeps:** per row, the date, the direction, the share in cents, the cleaned description and the Row_Key, under the business
of the token, plus when it was stored. Sending the same row again replaces it; it never adds a second one. The server checks every row again
and refuses the whole request if one row still holds a private item.

**What the server cannot know:**

- Which rows stayed on the device, or how many there were. It sees only what was sent.
- The percentage, or the original amount of a mixed bill, in clear. **But the Row_Key is a plain hash of the original amount, the date, the
  direction, the cleaned text and a counter.** Someone with the database could test guesses against it and confirm a guess of a mixed bill's
  original amount. A key with a secret kept on the device would hide this, but a cleared browser or a second computer would then make new keys
  and count the same file twice (an open question in the spec).
- That the client built the Row_Key correctly. A wrong key can only create or replace rows of its own business.
- Whether a description holds a name. The code layer removes numbers, emails, phones, accounts and person-to-person payments; it does not
  recognize a person's name or an address inside an ordinary description.

**Not built:** a way to delete what was sent, and a screen that reads the stored rows back.

## Configuration

**`firebase-config.local.json`** (development) and **`firebase-config.production.json`** (the production build). Both git-ignored. A
production build bundles only the fields below and stops if the provider is not `recaptcha-enterprise` (`build/publicConfig.ts`).

| Field | Meaning |
|---|---|
| `firebase.apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId` | The Firebase web app's public config |
| `appCheck.provider` | `debug` (localhost only; refused anywhere else before any request) or `recaptcha-enterprise` (production) |
| `appCheck.siteKey` | The reCAPTCHA Enterprise site key; required with `recaptcha-enterprise` |
| `backendUrl` | The default server address for Send (the owner can change it in Settings). On the hosted site it is the site itself: Hosting forwards `/api/**` to the backend |
| `cloudKeySha256` | The SHA-256 (64 hex characters) of the token that opens the cloud summaries: the page hashes the token pasted in Settings and compares. Required by a production build; with the debug provider and no value, the cloud summaries are open. Never the token itself |

**Remote Config** parameters (all optional; every value is validated and an invalid one gives the code default):

| Parameter | Default in code | Meaning |
|---|---|---|
| `model_name` | `gemini-3.5-flash-lite` | The cloud model |
| `summary_instructions` | the instruction in `src/summary/prompt.ts` | The note summary instruction |
| `cloud_summary_allowed` | `false` | The region switch, for both cloud summaries |

To create the region condition: Firebase console, **Remote Config**, **Add condition**, rule **Country/Region** "is in" the EEA countries (the
27 EU members plus Iceland, Liechtenstein and Norway), Switzerland and the United Kingdom. Give `cloud_summary_allowed` the value `false` for
that condition and `true` as the default value, then publish.

**In the browser** (`localStorage`): `pc.backend` (address), `pc.token` (token; Settings has a Clear button), `pc.cloud` (the answer to the
note's cloud question), `pc.lang` (the language), and for the bank statement `pc.tx.rules` (the owner's rules), `pc.tx.businessLine` (the
line about the business), the two consents `pc.tx.cloudSummary` and `pc.tx.send`, and `pc.tx.mapping.*` (which column of a CSV layout is the date, the description and the amount). No note, no pasted text, no bank row and no verdict is
stored.

## Sending

- **A note** goes to `POST <backend>/api/extension/captures` (ContentBu) with a token labelled `extension`. If the server also judges the text
  personal, it stores nothing.
- **Bank rows** go to `POST <backend>/api/transactions` with the same kind of token, one request, at most 500 rows.

On the hosted site the backend is reached through the site's own `/api/**` rewrite, so the backend needs no CORS entry for it. A copy hosted
elsewhere that calls a backend on another origin needs that origin in the backend's allowed origins.

## Reuse the core in another app

Nothing here depends on a framework or on another repository. To reuse it: `npm install`, create a Firebase project with a web app, enable
Firebase AI Logic with the Gemini Developer API, turn on App Check (debug token for localhost, reCAPTCHA Enterprise for a hosted site), fill
the configuration file, and implement the ports in [`src/ports.ts`](../src/ports.ts) (`SendPort` is the one that knows your backend). The
core ([`src/flow.ts`](../src/flow.ts)) has no framework; [`page/`](../page/) wires it to plain DOM.

## More

- Manual checklists: [`manual-check.md`](manual-check.md) (notes) and [`manual-check-transactions.md`](manual-check-transactions.md).
- The real-model check and evaluation pages: [`check/README.md`](../check/README.md) and [`eval/README.md`](../eval/README.md).
- The one-minute check of the hosted site: [`smoke-check.md`](smoke-check.md).
