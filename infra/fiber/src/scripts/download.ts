/**
 * Downloads the pinned fnn release for this platform, checks its SHA-256 against the digest
 * published on GitHub, and unpacks it into infra/fiber/bin/<version>/.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { BIN_DIR, FNN_ASSETS, FNN_BIN, FNN_VERSION } from "../config.js";

const platform = `${process.platform}-${process.arch}`;
const asset = FNN_ASSETS[platform];
if (!asset) {
  throw new Error(
    `No fnn ${FNN_VERSION} build for ${platform}. Supported: ${Object.keys(FNN_ASSETS).join(", ")}`,
  );
}

if (existsSync(FNN_BIN)) {
  console.log(`fnn ${FNN_VERSION} is already in ${BIN_DIR}`);
  process.exit(0);
}

const url = `https://github.com/nervosnetwork/fiber/releases/download/${FNN_VERSION}/${asset.file}`;
console.log(`Downloading ${url}`);
const response = await fetch(url);
if (!response.ok) throw new Error(`Download failed: HTTP ${response.status}`);
const bytes = Buffer.from(await response.arrayBuffer());

const digest = createHash("sha256").update(bytes).digest("hex");
if (digest !== asset.sha256) {
  throw new Error(`Checksum mismatch for ${asset.file}: expected ${asset.sha256}, got ${digest}`);
}
console.log(`Checksum OK (${digest})`);

mkdirSync(BIN_DIR, { recursive: true });
const archive = join(BIN_DIR, asset.file);
writeFileSync(archive, bytes);
execFileSync("tar", ["-xzf", asset.file], { cwd: BIN_DIR, stdio: "inherit" });
rmSync(archive);

const version = execFileSync(FNN_BIN, ["--version"], { encoding: "utf8" }).trim();
console.log(`Installed ${version}`);
