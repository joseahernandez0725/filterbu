// @vitest-environment node
// The cloud key: on the hosted page a cloud summary (which costs the owner money) is open only to the judges' token pasted in Settings.
// The page holds only the token's SHA-256. Fakes only: no live call, no Firebase, no network.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseConfig } from "../src/config";
import { createCloudKeyCheck, normalizeCloudKey, sha256Hex } from "../src/privacy/cloudKey";
import { TOKEN_KEY } from "../src/settings";
import { summarize, type SummaryDeps } from "../src/summary/summarize";
import { applyDecisions, type LabeledRow } from "../src/transactions/columns";
import { prepareRows } from "../src/transactions/rows";
import type { Decision } from "../src/transactions/router";
import { summarizeBusinessColumn, writeSummaryConsent } from "../src/transactions/summary";
import type { ParsedRow, Raw } from "../src/transactions/types";
import { FakeCloudSummary, FakeRemote, FakeSummaryModel, ManualClock, MemoryStorage } from "./fakes";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const JUDGES = "fictional-judges-token-for-tests";
const ABC = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"; // SHA-256("abc"), the standard test vector

async function check(opts: { hash?: string; provider?: string; token?: string | null }) {
  const storage = new MemoryStorage();
  if (opts.token != null) storage.set(TOKEN_KEY, opts.token);
  const expectedSha256 = opts.hash === undefined ? await sha256Hex(JUDGES) : opts.hash;
  return { storage, ok: createCloudKeyCheck({ expectedSha256, provider: opts.provider ?? "recaptcha-enterprise", storage }) };
}

describe("the hash and the configured value", () => {
  it("hashes UTF-8 text to 64 lowercase hex characters", async () => {
    expect(await sha256Hex("abc")).toBe(ABC);
  });
  it("keeps only a 64-hex value, lowercased", () => {
    expect(normalizeCloudKey(ABC.toUpperCase())).toBe(ABC);
    expect(normalizeCloudKey(` ${ABC} `)).toBe(ABC);
    for (const bad of [undefined, null, 42, "", ABC.slice(1), `${ABC}0`, "z".repeat(64), JUDGES]) expect(normalizeCloudKey(bad)).toBe("");
  });
  it("parseConfig carries the hash and never a token", () => {
    const base = { firebase: { apiKey: "k", projectId: "p", appId: "a" }, appCheck: { provider: "debug" } };
    const ok = parseConfig({ ...base, cloudKeySha256: ABC });
    expect(ok.ok && ok.config.cloudKeySha256).toBe(ABC);
    const none = parseConfig(base);
    expect(none.ok && none.config.cloudKeySha256).toBe("");
  });
});

describe("the check", () => {
  it("opens only for the judges' token (spaces around it are ignored), read at call time", async () => {
    const t = await check({ token: null });
    expect(await t.ok()).toBe(false); // no token
    t.storage.set(TOKEN_KEY, "some-other-token");
    expect(await t.ok()).toBe(false); // a wrong token
    t.storage.set(TOKEN_KEY, `  ${JUDGES}\n`);
    expect(await t.ok()).toBe(true); // pasted in Settings: open without a reload
    t.storage.remove(TOKEN_KEY);
    expect(await t.ok()).toBe(false);
  });
  it("without a configured hash: open only with the debug provider (localhost), closed in production", async () => {
    expect(await (await check({ hash: "", provider: "debug", token: null })).ok()).toBe(true);
    expect(await (await check({ hash: "", provider: "recaptcha-enterprise", token: JUDGES })).ok()).toBe(false);
  });
  it("a hash that cannot be computed (no Web Crypto) keeps it closed", async () => {
    const storage = new MemoryStorage();
    storage.set(TOKEN_KEY, JUDGES);
    const ok = createCloudKeyCheck({ expectedSha256: ABC, provider: "recaptcha-enterprise", storage, digest: async () => { throw new Error("no crypto"); } });
    expect(await ok()).toBe(false);
  });
});

describe("the note summary with the lock", () => {
  const TEXT = "A quote for a 3-room repaint on 12 Mar covers prep and two coats. The price is 1,200.";
  const make = (device: "available" | "unavailable", consent: "on" | null, key: boolean) => {
    const storage = new MemoryStorage();
    if (consent) storage.set("pc.cloud", consent);
    const model = new FakeSummaryModel([{ kind: "answer", text: "A repaint quote, 12 Mar, 1,200." }]);
    const remote = new FakeRemote();
    const deps: SummaryDeps = { model, remote, storage, clock: new ManualClock(), deviceState: () => device, cloudKey: async () => key };
    return { deps, model, remote };
  };
  it("without the key: the original, no question, no Remote Config, no call, even with the consent on", async () => {
    for (const consent of ["on", null] as const) {
      const t = make("unavailable", consent, false);
      expect(await summarize(t.deps, TEXT)).toMatchObject({ kind: "original", reason: "judges-only", calls: 0 });
      expect(t.model.calls).toHaveLength(0);
      expect(t.remote.loads).toBe(0);
    }
  });
  it("with the key: the cloud as before", async () => {
    const t = make("unavailable", "on", true);
    expect(await summarize(t.deps, TEXT)).toMatchObject({ kind: "summary", source: "cloud" });
    expect(t.model.cloudCalls).toBe(1);
  });
  it("the device summary needs no key: Gemini Nano stays open to everyone", async () => {
    const t = make("available", null, false);
    expect(await summarize(t.deps, TEXT)).toMatchObject({ kind: "summary", source: "device", calls: 1 });
  });
});

describe("the business-column summary with the lock", () => {
  const business: Decision = { label: "business", source: "merchant-rule", reason: "owner-rule" };
  const parsed: ParsedRow[] = [["THE HOME DEPOT #0623", -4500], ["GENERAL LIABILITY INSURANCE", -9000]].map(([d, cents], i) => ({ rowNumber: i + 2, date: "2026-02-01", cents: cents as number, raw: d as Raw }));
  const prepared = prepareRows(parsed);
  const rows: LabeledRow[] = applyDecisions(prepared, new Map(prepared.map((r) => [r.merchantKey, business])));
  const make = (consent: boolean | null, key: boolean) => {
    const storage = new MemoryStorage();
    if (consent !== null) writeSummaryConsent(storage, consent);
    const model = new FakeCloudSummary();
    const remote = new FakeRemote();
    return { model, remote, deps: { model, remote, storage, clock: new ManualClock(), language: "en" as const, cloudKey: async () => key } };
  };
  it("without the key: judges-only before the consent question, and no request of any kind", async () => {
    for (const consent of [true, null]) {
      const t = make(consent, false);
      expect(await summarizeBusinessColumn(t.deps, rows)).toEqual({ kind: "problem", problem: "judges-only", calls: 0 });
      expect(t.model.calls).toHaveLength(0);
      expect(t.remote.loads).toBe(0);
    }
  });
  it("with the key: one cloud call as before", async () => {
    const t = make(true, true);
    expect(await summarizeBusinessColumn(t.deps, rows)).toMatchObject({ kind: "summary" });
    expect(t.model.calls).toHaveLength(1);
  });
});

describe("both hosted pages are wired with the lock", () => {
  it.each(["page/main.ts", "page/transactions-main.ts"])("%s builds the check from the configured hash and passes it on", (file) => {
    const source = readFileSync(join(ROOT, file), "utf-8");
    expect(source).toMatch(/createCloudKeyCheck\(\{ expectedSha256: parsed\.config\.cloudKeySha256/);
    expect(source).toMatch(/cloudKey/);
  });
});
