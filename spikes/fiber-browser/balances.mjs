// Prints each spike node's channel with thrall and its recent payments.
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
const THRALL = "024714ca19abea4ddc0f3863ffdfb2e2cee76af87c477de4bc67c74a83f8140042";
const keys = JSON.parse(readFileSync(new URL("./.spike-state/keys.json", import.meta.url), "utf8"));
for (const name of ["A", "B"]) {
  const ctx = await chromium.launchPersistentContext(
    new URL(`./.spike-state/profile-${name}`, import.meta.url).pathname.slice(1),
    { executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true },
  );
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  await page.goto("http://localhost:5190/");
  await page.waitForFunction(() => window.spike);
  await page.evaluate((k) => window.spike.start(k), keys[name]);
  await page.waitForTimeout(4000);
  const { channels } = await page.evaluate(() =>
    window.spike.invoke("list_channels", { include_closed: true }),
  );
  for (const c of channels.filter((c) => c.pubkey === THRALL)) {
    console.log(
      name,
      c.state.state_name,
      "local",
      Number(BigInt(c.local_balance)) / 1e8,
      "thrall side",
      Number(BigInt(c.remote_balance)) / 1e8,
      "offered",
      Number(BigInt(c.offered_tlc_balance ?? "0x0")) / 1e8,
      "received",
      Number(BigInt(c.received_tlc_balance ?? "0x0")) / 1e8,
    );
  }
  await ctx.close();
}
