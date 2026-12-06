import { chromium } from "playwright-core";
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(process.argv[2] ?? "http://localhost:4174/phone.html");
await page.getByRole("button", { name: "Start the node" }).click();
await page
  .getByText(/All checks passed|✗/)
  .first()
  .waitFor({ timeout: 180000 });
console.log((await page.locator("#checks").innerText()).split("\n").join("\n  "));
await browser.close();
