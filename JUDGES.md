# For judges

**In one sentence:** FilterBu uses on-device AI to separate personal from business data. Business data goes to a more powerful cloud model
for analysis; personal data never leaves.

**Why:** the author works as a bookkeeper for small businesses, and their bank statements mix the home loan with the workshop rent.
Sorting them is still the bookkeeper's job; FilterBu does it with an AI on their own computer, so only the business part reaches the
cloud. It is the piece that separates business from personal in AgentBu, the skeleton we plan to build new apps for small businesses
on (README → "Where it fits").

| | |
|---|---|
| Live demo | https://filterbu.web.app (notes) · https://filterbu.web.app/transactions.html (bank statement) |
| Video | https://youtu.be/Uqej3goeaBc (under 3 minutes) |
| Platform | Web / Chrome |
| Where Firebase AI Logic is called | [`src/firebase/models.ts`](src/firebase/models.ts) |
| Accounts, keys or tokens needed | **None** to try the filter, the on-device summaries and the bank statement. The cloud summaries and Send need the judges' token (section 3) |

---

## 1. Two-minute test (any browser, nothing to install)

1. Open https://filterbu.web.app and the **Network** panel (F12 → Network) **before** doing anything.
2. Paste *"My doctor changed my medication again."* and click **Check**.
   - Expected: "Kept on this computer and dropped. Nothing was sent." The counter of dropped texts goes up by one.
   - **No new request appears in Network.**
3. Paste *"Customers ask about permit costs before they sign a contract."* and click **Check**.
   - Expected: it is kept as business. If your computer has no on-device model, the note keeps your original text and says the cloud
     summary is open only to the judges (with the judges' token in Settings, it first asks *"Summarize in the cloud?"*).
   - You reach **Review the note**, with the line "Checked by simple rules on this computer". Still no request.
4. Open https://filterbu.web.app/transactions.html and click **Use the example business** (one invented year of a fictional business, 414 rows),
   then **Continue** and **Check what stays on this computer**.
   - Expected: two boxes with the counts and two columns, **Stays on this device** and **Goes to the cloud**. Health spending and payments
     between people stay on the device. What the rules suggest as business waits in **To confirm** until you confirm it.

**What this proves:** a personal text makes no request, even in a browser without the model.

## 2. Five-minute test, with the on-device model

You need desktop Chrome with Gemini Nano (Windows 10/11, macOS 13+, Linux or Chromebook Plus; 22 GB free; a GPU with more than 4 GB, or a
CPU with 16 GB of RAM). On Android, iOS and other browsers the basic mode runs.

1. If the strip says the model can be downloaded, click **Download the on-device model**.
2. Repeat steps 2 and 3. Now the line says **"Checked by the model on this computer"**, and the on-device model writes the summary, with no network.
3. On the bank statement, click **Check what stays on this computer**. The model **only suggests**: what it proposes as business waits in
   **To confirm** until you confirm it. **Confirm suggestions** confirms them all at once.
4. Optional: paste the judges' token in **Settings** (section 3), then **Summarize my business column**. After its own consent, Gemini in the cloud reads only the rows in **Goes to the cloud**. In
   Network you see one Firebase AI request, and its text holds only those rows, cleaned.

## 3. What the demo does not cover, and why

- **Send** needs a token for the owner's business account. Without a token nothing can be sent, and that is by design: a note can be copied.
  To try Send, use the judges' token given in the Devpost testing instructions: paste it in **Settings** on https://filterbu.web.app. It
  only writes to the fictional demo business.
- **A cloud summary** runs only with the judges' token in **Settings**, only after you say yes, and only where the region allows it (it is
  off in the EEA, Switzerland and the UK, by Remote Config). A cloud call costs the owner money, so the hosted page keeps it closed to other
  visitors; the page holds only the token's SHA-256, never the token. The note summary goes to the cloud only when your computer has no
  on-device model.

---

## 4. Where each criterion is

| Criterion | What to look at | Where |
|---|---|---|
| **Technological Implementation** | Three Firebase AI Logic modes, each with a reason: `ONLY_ON_DEVICE` for the filter and the bank rows, **with no cloud fallback**; `PREFER_ON_DEVICE` with `inCloudParams` for a note summary, only with consent; `ONLY_IN_CLOUD` for the summary of rows the owner already put in the cloud column. One file builds every model and a test enforces it. App Check before every cloud call; Remote Config as the region switch; a strict CSP on Hosting. Privacy promises H1 to H8 as property tests. | README → "Hybrid inference", [`src/firebase/models.ts`](src/firebase/models.ts), [`tests/`](tests/) |
| **Design** | A whole product, not a proof of concept, for the owner or their bookkeeper: paste → filter → summarize → review → send or copy; and the bank statement with two columns, confirmations and mixed bills. The bank-statement screen in English and Spanish; the filter reads both languages. It works without the model and says so on screen. | The demo, the README screenshots |
| **Potential Impact** | A real bookkeeping problem: many owners mix personal and business spending in the same bank account, and a whole statement handed to a cloud AI takes the personal part with it. Measured with the real model: **0 requests, 0 planted items in any outbound text, 0 rows sent without an owner action**, in two runs of 205 rows. | README → "Measured, with its limits", [`docs/eval-transactions-real.md`](docs/eval-transactions-real.md) |
| **Quality of the Idea** | Two models, each where it makes sense: the device model separates, the cloud model analyses. The device is not there to save cost: **it is the privacy barrier.** The on-device model filters *before* anything exists to send, and on the bank statement it only suggests; the decision belongs to the owner and to code. | README → "Hybrid inference", "The non-obvious decision" |

---

## 5. What we measured, and what we did not

| | Run 1 | Run 2 |
|---|---|---|
| Network requests | 0 | 0 |
| Planted items in outbound text | 0 | 0 |
| Personal rows suggested as business (of 67) | 14 | 8 |
| Business rows recognized (of 96) | 77% | 77% |
| Owner clicks, 97 merchants | 35 | 30 |

**One machine, one run each**, with a set that was also used to tune the rules. They show the size of the effect, not a rate. The model is
wrong sometimes (8 of 67); that is why it only suggests.

---

## 6. What is new

All the code in this repository was written between **14 and 30 November 2026**, within the contest period; the git history keeps the real
dates. ContentBu, the app that receives the notes, started on 6 November in another repository; its base, AgentBu, stores the rows sent
with "Send to my business". **Neither is included here.** Detail by date:
README → "What was built during the contest".

---

## 7. Testing instructions (for the Devpost form)

> No login required. Open https://filterbu.web.app in any browser with the Network panel open. Paste "My doctor changed my medication again."
> and click Check: it is dropped on your computer and no request is made. Paste "Customers ask about permit costs before they sign a
> contract." and click Check: it becomes a note to review. For the bank statement, open https://filterbu.web.app/transactions.html and click
> "Use the example business" (an invented year of a fictional business). With desktop Chrome and Gemini Nano, the same steps run on the
> on-device model. To try the cloud summaries and Send, paste this judges' token in Settings: [TOKEN, only in this Devpost field]. Full guide:
> https://github.com/joseahernandez0725/filterbu/blob/main/JUDGES.md
