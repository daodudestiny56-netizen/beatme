/**
 * English is the source language: every other language must have exactly these keys, with the
 * same function signatures where a message takes values. TypeScript checks that.
 */
import { common } from "./common.js";
import { games } from "./games.js";
import { landing } from "./landing.js";
import { phone } from "./phone.js";
import { play } from "./play.js";
import { profile } from "./profile.js";
import { shell } from "./shell.js";
import { wallet } from "./wallet.js";

export const en = { common, landing, shell, games, play, wallet, profile, phone };

export type Messages = typeof en;
