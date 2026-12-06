/**
 * End-to-end test of the whole product through the real UI, with two players:
 * sign in -> 18+ -> claim test CKB -> post a 10 CKB chess bounty -> the friend accepts (locked on
 * Fiber testnet) -> both play to checkmate on the board -> the winner is paid -> wallets agree
 * -> the winner verifies the Fiber receipt (sha256 of the revealed preimage = payment hash).
 *
 * Needs everything running: Fiber nodes, PostgreSQL, the API server and `vite preview`.
 *   node e2e/full-flow.mjs [baseUrl]
 */
import { CKB, getGame, launch, log, player, signIn, wallet } from "./lib.mjs";

const started = Date.now();
const browser = await launch();

async function ensureFunds(p, ckb) {
  const before = BigInt((await wallet(p)).available);
  if (before >= ckb * CKB) return log(`${p.name} has funds`, `${before / CKB} CKB`);
  await p.page.getByRole("link", { name: "Wallet" }).last().click();
  await p.page.getByRole("button", { name: "Claim test CKB" }).click();
  await p.page.getByText("100 test CKB added over Fiber").waitFor({ timeout: 60_000 });
  log(`${p.name} claimed test CKB over Fiber`, `${BigInt((await wallet(p)).available) / CKB} CKB`);
}

const challenger = await player(browser, "challenger");
const opponent = await player(browser, "opponent");

// 1. Challenger signs in, gets funds and posts a 10 CKB chess bounty to a friend.
await signIn(challenger);
await ensureFunds(challenger, 20n);
await challenger.page.getByRole("link", { name: "Games" }).last().click();
await challenger.page.getByRole("button", { name: /^Chess/ }).click();
await challenger.page.getByRole("button", { name: "10", exact: true }).click();
await challenger.page.getByRole("button", { name: /A friend/ }).click();
await challenger.page.getByRole("button", { name: "Post 10 CKB bounty" }).click();
await challenger.page.getByRole("button", { name: "Copy link" }).waitFor();
const bountyUrl = new URL(challenger.page.url());
log("challenger posted a 10 CKB bounty", bountyUrl.pathname);

const before = { challenger: await wallet(challenger) };

// 2. The friend opens the link, signs in and accepts: the bounty locks on Fiber.
await signIn(opponent, bountyUrl.pathname);
before.opponent = await wallet(opponent);
await opponent.page.getByRole("button", { name: "Accept and play for 10 CKB" }).click();
await opponent.page.waitForURL(/\/app\/g\//, { timeout: 90_000 });
const gameId = opponent.page.url().split("/g/")[1];
log("opponent accepted; bounty locked on Fiber", `game ${gameId}`);

// 3. The challenger is taken to the game too; both boards go live.
await challenger.page.waitForURL(/\/app\/g\//, { timeout: 30_000 });
for (const p of [challenger, opponent])
  await p.page.getByText(/Your move|Opponent's move/).waitFor({ timeout: 30_000 });
log("both players in the game");

const lockedNow = await wallet(challenger);
if (BigInt(lockedNow.locked) !== 10n * CKB)
  throw new Error(`expected 10 CKB locked, got ${lockedNow.locked}`);
log("challenger's wallet shows 10 CKB locked");

// 4. Work out who is white, then play a mating line so the OPPONENT wins (they get paid).
const game = await getGame(opponent, gameId);
const opponentSeat = game.yourSeat;
const white = opponentSeat === 0 ? opponent : challenger;
const black = opponentSeat === 0 ? challenger : opponent;
const line =
  opponentSeat === 1
    ? ["f2f3", "e7e5", "g2g4", "d8h4"] // fool's mate: black (the opponent) wins
    : ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6", "h5f7"]; // scholar's mate: white wins

for (const [i, uci] of line.entries()) {
  const mover = i % 2 === 0 ? white : black;
  await mover.page.getByText("Your move").waitFor({ timeout: 15_000 });
  await mover.page.locator(`[data-square="${uci.slice(0, 2)}"]`).click();
  await mover.page.locator(`[data-square="${uci.slice(2, 4)}"]`).click();
}
log("played to checkmate on the board", line.join(" "));

// 5. Result screens and payment.
await opponent.page.getByRole("heading", { name: "You won" }).waitFor({ timeout: 20_000 });
await challenger.page.getByRole("heading", { name: "You lost" }).waitFor({ timeout: 20_000 });
await opponent.page.getByText("10 CKB paid to your wallet over Fiber").waitFor({ timeout: 60_000 });
log("result shown to both; winner told they were paid");

const after = { challenger: await wallet(challenger), opponent: await wallet(opponent) };
const delta = (a, b) => (BigInt(a.available) - BigInt(b.available)) / CKB;
console.log(
  `  challenger: ${BigInt(before.challenger.available) / CKB} -> ${BigInt(after.challenger.available) / CKB} CKB (locked ${after.challenger.locked})`,
);
console.log(
  `  opponent:   ${BigInt(before.opponent.available) / CKB} -> ${BigInt(after.opponent.available) / CKB} CKB`,
);
if (delta(after.opponent, before.opponent) !== 10n)
  throw new Error("opponent was not paid exactly 10 CKB");
if (delta(after.challenger, before.challenger) !== -10n || after.challenger.locked !== "0") {
  throw new Error("challenger balance did not drop by exactly 10 CKB");
}
log("balances exact: opponent +10 CKB, challenger -10 CKB, nothing left locked");

await challenger.page.screenshot({ path: "e2e/out/challenger-result.png" });
await opponent.page.screenshot({ path: "e2e/out/opponent-result.png" });

// 6. The Fiber receipt: the winner opens it and checks the preimage against the payment hash.
await opponent.page.getByRole("link", { name: /See the Fiber receipt/ }).click();
await opponent.page.getByRole("heading", { name: "Fiber receipt" }).waitFor();
await opponent.page.getByText("Referee revealed the preimage: paid to the opponent").waitFor();
await opponent.page.getByRole("button", { name: "Verify in this browser" }).click();
await opponent.page.getByText("sha256(preimage) matches the payment hash").waitFor();
log("Fiber receipt verified in the browser: sha256(preimage) = payment hash");
await opponent.page.locator("#receipt").screenshot({ path: "e2e/out/receipt.png" });
await browser.close();
console.log(`\nEnd-to-end flow passed in ${((Date.now() - started) / 1000).toFixed(1)} s`);
