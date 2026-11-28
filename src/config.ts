/** The module's configuration: the owner's Firebase web config plus App Check, the backend address and the cloud key's hash. */
import { normalizeCloudKey } from "./privacy/cloudKey";

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface PrivateCaptureConfig {
  firebase: FirebaseWebConfig;
  appCheck: { provider: "debug" | "recaptcha-enterprise"; siteKey: string };
  backendUrl: string;
  /** SHA-256 (64 hex) of the judges' token that opens the cloud summaries, or "" (see `privacy/cloudKey.ts`). Never the token. */
  cloudKeySha256: string;
}

export type ConfigResult = { ok: true; config: PrivateCaptureConfig } | { ok: false; reason: string };

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/**
 * Validates the object read from `firebase-config.local.json`. A missing or empty value gives a plain "not configured" result,
 * never an exception, so the page keeps working in basic mode.
 */
export function parseConfig(raw: unknown): ConfigResult {
  const r = (raw ?? {}) as Record<string, any>;
  const f = (r.firebase ?? {}) as Record<string, unknown>;
  const firebase: FirebaseWebConfig = {
    apiKey: str(f.apiKey),
    authDomain: str(f.authDomain),
    projectId: str(f.projectId),
    storageBucket: str(f.storageBucket),
    messagingSenderId: str(f.messagingSenderId),
    appId: str(f.appId),
  };
  if (!firebase.apiKey || !firebase.projectId || !firebase.appId) {
    return { ok: false, reason: "This copy has no Firebase setup, so the on-device model is not used." };
  }
  const provider = str(r.appCheck?.provider) || "debug";
  if (provider !== "debug" && provider !== "recaptcha-enterprise") {
    return { ok: false, reason: "The App Check provider in the configuration is not one this page knows." };
  }
  const backendUrl = str(r.backendUrl);
  if (backendUrl && !/^https?:\/\//i.test(backendUrl)) {
    return { ok: false, reason: "The backend address in the configuration must start with http or https." };
  }
  return { ok: true, config: { firebase, appCheck: { provider, siteKey: str(r.appCheck?.siteKey) }, backendUrl, cloudKeySha256: normalizeCloudKey(r.cloudKeySha256) } };
}
