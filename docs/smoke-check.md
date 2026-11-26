# One-minute check of the hosted FilterBu site

FilterBu's Send reaches a backend that other apps share. **Run this after every backend deploy until judging ends (16 Dec 2026).** If it
fails, fix the backend. This site and this repository stay frozen after 30 Nov.

You need the judges' token. It is never written in this repository.

1. Open `https://filterbu.web.app/` in desktop Chrome, with **F12 > Network** open.
2. In **Settings**, leave the address as `https://filterbu.web.app` and paste the judges' token. Save.
3. Open `https://filterbu.web.app/transactions.html` and click **Use the example business**, then **Check what stays on this computer**.
4. Click **Confirm suggestions**, then **Send to my business**, then **Allow and send**.
5. Expected: the page says how many rows were saved. In Network you see exactly one `POST /api/transactions` to `filterbu.web.app` that answers `200`.
   No request goes to another `*.web.app` site.
6. Click **Send to my business** again. Expected: the rows are replaced, not added twice (the page says they were already there).

If step 5 answers `401`, the token was changed or removed. A `404` or `502` means the backend service was renamed, moved or is down
(the rewrite in `firebase.json` names `contentbu-api` in `us-west1`). A CORS error means the page called another site's address: go back to step 2.
