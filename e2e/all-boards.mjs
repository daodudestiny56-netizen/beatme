/**
 * Plays every one of the ten games through the real UI, two players, free play:
 * create -> share -> accept -> both boards go live -> random legal clicks on whoever's turn it is
 * -> the game ends naturally (or by resignation after a time budget) -> both see the result.
 *
 * Catches boards that do not render, do not accept moves, stall, or throw in the browser.
 * Needs the API server and `vite preview` running (Fiber is not used: free games lock nothing).
 *   node e2e/all-boards.mjs [baseUrl] [secondsPerGame]
 */
import { getGame, launch, log, player, signIn } from "./lib.mjs";

const BUDGET_MS = Number(process.argv[3] ?? 45) * 1000;
const ALL = [
  "Chess",
  "Draughts",
  "Ayo",
  "Connect Four",
  "Ultimate Tic-Tac-Toe",
  "Dots and Boxes",
  "Reversi",
  "Rock-Paper-Scissors",
  "Battleship",
  "Ludo",
];
// ONLY="Ayo,Ludo" node e2e/all-boards.mjs plays just those.
const GAMES = process.env.ONLY ? ALL.filter((g) => process.env.ONLY.split(",").includes(g)) : ALL;
const CLICKABLE =
  '[data-testid="board"] button:enabled, [data-testid="board"] svg line.cursor-pointer, [data-testid="board"] [data-square]';

const started = Date.now();
const browser = await launch();
const challenger = await player(browser, "challenger");
const opponent = await player(browser, "opponent");
await signIn(challenger);
await signIn(opponent);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const myTurn = (p) => p.page.getByText("Your move", { exact: true }).isVisible();

/** One random click on whatever the board offers this player right now. */
async function act(p) {
  const confirm = p.page.getByRole("button", { name: "Confirm fleet" });
  if (await confirm.isVisible()) return confirm.click();
  // Two-click boards (chess, draughts) label legal destinations once a piece is selected.
  const destinations = await p.page
    .locator('[data-testid="board"] [aria-label$="move here"]')
    .all();
  const targets = destinations.length > 0 ? destinations : await p.page.locator(CLICKABLE).all();
  if (targets.length === 0) return false;
  const target = targets[Math.floor(Math.random() * targets.length)];
  await target.click({ force: true, timeout: 2_000 }).catch(() => undefined);
  return true;
}

async function playOne(name) {
  const t0 = Date.now();
  const c = challenger.page;
  await c.goto(`${challenger.page.url().split("/app")[0]}/app`);
  await c.getByRole("button", { name: new RegExp(`^${name.replace(/[-]/g, "\\-")}`) }).click();
  const free = c.getByRole("button", { name: "Free play", exact: true });
  if (await free.isVisible()) await free.click();
  await c.getByRole("button", { name: /A friend/ }).click();
  await c.getByRole("button", { name: "Create free game" }).click();
  await c.getByRole("button", { name: "Copy link" }).waitFor();
  const bountyPath = new URL(c.url()).pathname;

  await opponent.page.goto(new URL(bountyPath, c.url()).href);
  await opponent.page.getByRole("button", { name: "Accept and play", exact: true }).click();
  await opponent.page.waitForURL(/\/app\/g\//, { timeout: 30_000 });
  await c.waitForURL(/\/app\/g\//, { timeout: 30_000 });
  const gameId = opponent.page.url().split("/g/")[1];
  for (const p of [challenger, opponent]) {
    await p.page.getByText(/Your move|Opponent's move/).waitFor({ timeout: 20_000 });
  }

  let stuckSince = null;
  let shot = false;
  let game = await getGame(opponent, gameId);
  let polledAt = Date.now();
  while (game.status !== "finished" && Date.now() - t0 < BUDGET_MS) {
    let acted = false;
    for (const p of [challenger, opponent]) {
      if (await myTurn(p)) acted = (await act(p)) || acted;
    }
    if (acted) stuckSince = null;
    else stuckSince ??= Date.now();
    if (stuckSince && Date.now() - stuckSince > 8_000) {
      throw new Error(`${name}: nobody can move for 8 s (moveCount ${game.moveCount})`);
    }
    await sleep(120);
    // Poll the API about once a second: it rate-limits each client.
    if (Date.now() - polledAt > 1_000) {
      polledAt = Date.now();
      game = await getGame(opponent, gameId);
    }
    if (!shot && game.moveCount >= 6) {
      shot = true;
      const slug = name.toLowerCase().replace(/[^a-z]+/g, "-");
      await opponent.page.screenshot({ path: `e2e/out/board-${slug}.png` });
    }
  }

  const natural = game.status === "finished";
  if (!natural) {
    await c.getByRole("button", { name: "Resign" }).click();
    await c.getByRole("button", { name: "Confirm resign" }).click();
  }
  const heading = /You won|You lost|Draw|Game void/;
  for (const p of [challenger, opponent]) {
    await p.page.getByRole("heading", { name: heading }).waitFor({ timeout: 15_000 });
  }
  game = await getGame(opponent, gameId);
  if (game.moveCount === 0 && name !== "Rock-Paper-Scissors") {
    throw new Error(`${name}: no move was ever accepted`);
  }
  const how = natural ? `finished (${game.outcome.detail ?? game.outcome.reason})` : "resigned";
  log(name, `${game.moveCount} moves, ${how}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

const failures = [];
for (const name of GAMES) {
  try {
    await playOne(name);
  } catch (error) {
    failures.push(name);
    console.error(`✗ ${name}: ${error.message.split("\n")[0]}`);
    await challenger.page.screenshot({ path: `e2e/out/fail-${name.toLowerCase()}.png` });
  }
}

const pageErrors = [...challenger.errors, ...opponent.errors];
await browser.close();
console.log(`\n${GAMES.length - failures.length}/${GAMES.length} boards passed`);
console.log(
  `${pageErrors.length} browser errors · ${((Date.now() - started) / 1000).toFixed(0)} s`,
);
if (failures.length > 0 || pageErrors.length > 0) process.exit(1);
