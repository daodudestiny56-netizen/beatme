import { z } from "zod";

/** Every setting the server reads, validated once at startup. See apps/server/.env.example. */
const ConfigSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /**
   * The web app's origin(s), comma separated. Browsers' POSTs and WebSocket upgrades from any
   * other origin are refused, and an https origin makes the session cookie Secure.
   */
  WEB_ORIGIN: z
    .string()
    .default("http://localhost:5173,http://localhost:4173")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.url()).min(1)),
  /**
   * Set to true only behind a reverse proxy that sets X-Forwarded-For (a hosting platform's load
   * balancer). Otherwise anyone could pick their own IP and slip past the rate limit.
   */
  TRUST_PROXY: z
    .string()
    .default("false")
    .transform((value, ctx) => {
      if (value === "false" || value === "0") return false;
      if (value === "true") return 1; // one proxy in front: trust exactly one hop, not any
      if (/^\d+$/.test(value)) return Number(value);
      ctx.addIssue({ code: "custom", message: "use false, true or a number of proxy hops" });
      return false;
    }),
  /** Requests per minute per client before the server answers 429. */
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(300),
  /** Sign-ins per minute per client: lower, because sign-in is where new accounts are made. */
  SIGN_IN_PER_MINUTE: z.coerce.number().int().min(1).default(10),
  /** How long a sign-in lasts. */
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  /** JoyID's credential API, which confirms a passkey belongs to an address. */
  JOYID_SERVER_URL: z.url().default("https://api.testnet.joyid.dev/api/v1"),
  /** The hub Fiber node: routes every payment and funds the faucet. */
  HUB_RPC_URL: z.url().default("http://127.0.0.1:8227"),
  /** Hosted wallet nodes as name=url pairs, e.g. "wallet-1=http://127.0.0.1:8237,wallet-2=...". */
  WALLET_NODES: z
    .string()
    .default("")
    .transform((value, ctx) =>
      value
        .split(",")
        .map((pair) => pair.trim())
        .filter(Boolean)
        .map((pair) => {
          const [name, rpcUrl] = pair.split("=");
          if (!name || !rpcUrl || !URL.canParse(rpcUrl)) {
            ctx.addIssue({ code: "custom", message: `expected name=url, got "${pair}"` });
            return { name: "", rpcUrl: "" };
          }
          return { name, rpcUrl };
        }),
    ),
  /** Biscuit token for Fiber nodes with RPC auth (deployed nodes). */
  FIBER_AUTH_TOKEN: z.string().optional(),
  /** Dedicated persistent Fiber node that receives shop payments. */
  SHOP_FIBER_RPC_URL: z.url().optional(),
  /** Maximum number of one-time 500 CKB browser-node grants sent per UTC day. */
  PHONE_FAUCET_MAX_CLAIMS_PER_DAY: z.coerce.number().int().min(1).max(100).default(10),
  FAUCET_AMOUNT_CKB: z.coerce.number().int().min(1).max(1_000).default(100),
  FAUCET_COOLDOWN_MINUTES: z.coerce.number().int().min(0).default(60),
  /** How often watched deposit addresses are checked for new on-chain CKB. */
  DEPOSIT_SCAN_SECONDS: z.coerce.number().int().min(5).max(3_600).default(20),
  /**
   * Testnet key that pays withdrawals on-chain (plain hex, no 0x). Without it, withdrawals are
   * switched off. Never set a mainnet key here.
   */
  /** 32 random bytes as 64 hex characters. Encrypts bounty preimages. Never change it while bounties are open. */
  PREIMAGE_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/, "must be 64 hex characters"),
  /** How long the challenger's payment may take to be held before the lock fails. */
  BOUNTY_LOCK_TIMEOUT_SECONDS: z.coerce.number().int().min(5).max(600).default(60),
  /** Minutes both players have to join a locked game before it is void and released. */
  GAME_NO_SHOW_MINUTES: z.coerce.number().int().min(1).max(60).default(5),
  TREASURY_PRIVATE_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "must be 64 hex characters")
    .optional(),
});

export type Config = z.infer<typeof ConfigSchema>;

export class ConfigError extends Error {
  constructor(issues: string[]) {
    super(`Invalid server configuration:\n${issues.map((i) => `  - ${i}`).join("\n")}`);
    this.name = "ConfigError";
  }
}

export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const parsed = ConfigSchema.safeParse(env);
  if (!parsed.success) {
    throw new ConfigError(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
  }
  return parsed.data;
}
