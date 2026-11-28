/**
 * The cloud key: a cloud summary costs the owner money, so on the hosted page it is open only to someone who pasted the judges' token
 * in Settings (`pc.token`, the same token Send uses). The page never holds the token itself: the configuration carries only its SHA-256
 * (`cloudKeySha256`, 64 hex characters), and the token typed in Settings is hashed and compared in this browser.
 *
 * This is a lock for ordinary visitors, not a server-side wall: the call to Gemini leaves from the browser (Firebase AI Logic), so a
 * daily quota on the Gemini API in Google Cloud is the hard limit. Without a key in the configuration the cloud is open only with the
 * debug App Check provider (localhost); with the production provider it stays closed for everyone (fails closed).
 */
import type { StoragePort } from "../ports";
import { readToken } from "../settings";

export const CLOUD_KEY_PATTERN = /^[0-9a-f]{64}$/;

/** The configured hash, lowercased, or "" when it is missing or not 64 hex characters. */
export function normalizeCloudKey(value: unknown): string {
  const v = typeof value === "string" ? value.trim().toLowerCase() : "";
  return CLOUD_KEY_PATTERN.test(v) ? v : "";
}

/** SHA-256 of the UTF-8 text, as 64 lowercase hex characters. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export interface CloudKeyOptions {
  /** The configured hash (already normalized), or "". */
  expectedSha256: string;
  /** The App Check provider of this copy: only "debug" (localhost) opens the cloud without a key. */
  provider: string;
  storage: StoragePort;
  digest?: (text: string) => Promise<string>;
}

/** True when this browser may make a cloud summary call. It reads the token at call time, so pasting it in Settings is enough. */
export function createCloudKeyCheck(options: CloudKeyOptions): () => Promise<boolean> {
  const digest = options.digest ?? sha256Hex;
  return async () => {
    if (!options.expectedSha256) return options.provider === "debug";
    const token = readToken(options.storage).trim();
    if (!token) return false;
    try {
      return (await digest(token)) === options.expectedSha256;
    } catch {
      return false; // no Web Crypto (an insecure context): closed
    }
  };
}
