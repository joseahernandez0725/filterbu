// Entry of the transactions page (development: /page/transactions.html; hosted: /private-capture/transactions.html). It is a second
// entry of the production build (vite.page.config.ts), so it reads the same filtered production configuration as the capture page. The
// fakes below run only in `vite --mode fakes`: in a production build `import.meta.env.MODE` is "production" and the branch is dropped.
import { parseConfig } from "../src/config";
import { createFirebaseTransactionDevice } from "../src/firebase/transactionDevice";
import { createFirebaseCloudSummary } from "../src/firebase/cloudSummary";
import { createFirebaseRemote } from "../src/firebase/remoteConfig";
import { createCloudKeyCheck } from "../src/privacy/cloudKey";
import type { CloudSummaryPort, RemotePort, TransactionModelPort } from "../src/ports";
import { browserStorage, readBackend, readToken } from "../src/settings";
import { createTransactionSendClient, type TransactionSendPort } from "../src/transactions/sendClient";
import { mountTransactions } from "./transactions";
import "./styles.css";

// The owner's real Firebase configuration (git-ignored). Missing is fine: the page then checks with simple rules.
const files = import.meta.glob("../firebase-config.local.json", { eager: true, import: "default" }) as Record<string, unknown>;
const parsed = parseConfig(Object.values(files)[0]);
const storage = browserStorage();

async function start(): Promise<void> {
  const params = new URLSearchParams(location.search);
  let model: TransactionModelPort | null = null;
  let cloud: CloudSummaryPort | null = null;
  let remote: RemotePort | null = null;
  let send: TransactionSendPort | null = null;
  let cloudKey: (() => Promise<boolean>) | undefined;
  if (import.meta.env.MODE === "fakes" && params.has("fakes")) {
    const fakes = await import("./txFakes");
    model = fakes.fakeTransactionModel(params.get("fakes"));
    ({ cloud, remote } = fakes.fakeCloudSummary(params.get("fakes")));
    send = fakes.fakeTransactionSend(params.get("fakes"));
  } else if (parsed.ok) {
    model = createFirebaseTransactionDevice(parsed.config);
    // Nothing is loaded or requested here: Firebase, App Check and Remote Config start only when the owner asks for the summary.
    cloud = createFirebaseCloudSummary(parsed.config);
    remote = createFirebaseRemote(parsed.config);
    // The cloud costs the owner money: only the judges' token (pasted in Settings) opens it on the hosted page.
    cloudKey = createCloudKeyCheck({ expectedSha256: parsed.config.cloudKeySha256, provider: parsed.config.appCheck.provider, storage });
  }
  // The send client reads the server address and the token of the capture page's settings at send time; it works with no Firebase setup.
  if (!send) send = createTransactionSendClient({ backendUrl: () => readBackend(storage, parsed.ok ? parsed.config.backendUrl : ""), token: () => readToken(storage) });
  mountTransactions(document.getElementById("app")!, { storage, model, cloud, remote, send, cloudKey });
}
void start();
