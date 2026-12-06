/** Shared helpers for the browser end-to-end scripts. */
import { chromium } from "playwright-core";

export const BASE = process.argv[2] ?? "http://localhost:4173";
const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
// Fixed test-wallet keys, so reruns reuse the same two hosted wallets.
const KEYS = {
  challenger: `0x${"a1".repeat(32)}`,
  opponent: `0x${"b2".repeat(32)}`,
};
export const CKB = 100_000_000n;

export const log = (step, detail = "") => console.log(`✓ ${step}${detail ? `: ${detail}` : ""}`);

export const launch = () => chromium.launch({ executablePath: CHROME, headless: true });

/** A phone-sized browser context signed in (later) with one of the two fixed test wallets. */
export async function player(browser, name) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  await context.addInitScript(
    (key) => localStorage.setItem("beatme.testWalletKey", key),
    KEYS[name],
  );
  const page = await context.newPage();
  const p = { name, context, page, errors: [] };
  page.on("pageerror", (error) => {
    p.errors.push(error.message);
    console.error(`[${name}] page error:`, error.message);
  });
  return p;
}

export async function signIn(p, path = "/app") {
  await p.page.goto(`${BASE}${path}`);
  await p.page.getByRole("button", { name: "Use a test wallet" }).click();
  const age = p.page.getByText("I am 18 or older");
  const tabs = p.page.getByRole("navigation", { name: "Tabs" });
  await Promise.race([age.waitFor(), tabs.waitFor()]);
  if (await age.isVisible()) {
    await age.click();
    await p.page.getByRole("button", { name: "Continue" }).click();
  }
  await tabs.waitFor();
  log(`${p.name} signed in`);
}

export const wallet = async (p) =>
  (await (await p.page.request.get(`${BASE}/api/wallet`)).json()).wallet;

export async function getGame(p, id) {
  const response = await p.page.request.get(`${BASE}/api/games/${id}`);
  if (!response.ok()) throw new Error(`GET /games/${id} answered ${response.status()}`);
  return (await response.json()).game;
}
