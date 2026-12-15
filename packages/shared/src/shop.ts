import { z } from "zod";
import { CkbAddressSchema } from "./common.js";

export const SHOP_ITEMS = [
  {
    id: "board-ocean",
    type: "board-theme",
    name: "Ocean Board",
    description: "A deep-blue Connect Four board theme.",
    amount: "500000000",
    theme: "ocean",
  },
  {
    id: "board-sunset",
    type: "board-theme",
    name: "Sunset Board",
    description: "A warm ember Connect Four board theme.",
    amount: "500000000",
    theme: "sunset",
  },
  {
    id: "avatar-gold",
    type: "avatar-frame",
    name: "Golden Avatar Frame",
    description: "A gold frame for your BeatMe avatar.",
    amount: "200000000",
    theme: "gold",
  },
] as const;

export const SHOP_ITEM_IDS = ["board-ocean", "board-sunset", "avatar-gold"] as const;
export const ShopItemIdSchema = z.enum(SHOP_ITEM_IDS);
export const NostrAuthEventSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{64}$/),
  pubkey: z.string().regex(/^[0-9a-f]{64}$/),
  created_at: z.number().int().positive(),
  kind: z.number().int().nonnegative(),
  tags: z.array(z.array(z.string().max(512)).max(8)).max(20),
  content: z.string().max(2_000),
  sig: z.string().regex(/^[0-9a-f]{128}$/),
});

export const ShopItemSchema = z.object({
  id: ShopItemIdSchema,
  type: z.enum(["board-theme", "avatar-frame"]),
  name: z.string(),
  description: z.string(),
  amount: z.string().regex(/^\d+$/),
  theme: z.string(),
});

export const ShopPurchaseStatusSchema = z.enum(["pending", "paid", "expired"]);
export const ShopPurchaseSchema = z.object({
  id: z.string().uuid(),
  itemId: ShopItemIdSchema,
  amount: z.string().regex(/^\d+$/),
  invoice: z.string().nullable(),
  paymentHash: z
    .string()
    .regex(/^0x[0-9a-f]{64}$/i)
    .nullable(),
  status: ShopPurchaseStatusSchema,
});

export const ShopCatalogResponseSchema = z.object({ items: z.array(ShopItemSchema) });
export const ShopLibraryRequestSchema = z.object({ event: NostrAuthEventSchema });
export const ShopLibraryResponseSchema = z.object({
  ownedItemIds: z.array(ShopItemIdSchema),
  purchases: z.array(ShopPurchaseSchema),
});
export const CreateShopPurchaseRequestSchema = z.object({
  itemId: ShopItemIdSchema,
  event: NostrAuthEventSchema,
});
export const CreateShopPurchaseResponseSchema = z.object({
  purchase: ShopPurchaseSchema,
  reused: z.boolean(),
});
export const ShopPurchaseResponseSchema = z.object({ purchase: ShopPurchaseSchema });
export const ConfirmShopPurchaseRequestSchema = z.object({ event: NostrAuthEventSchema });

export const PHONE_FAUCET_AMOUNT_CKB = 400;
export const PhoneFaucetClaimRequestSchema = z.object({
  address: CkbAddressSchema.refine((address) => address.startsWith("ckt1"), {
    message: "Phone faucet claims are testnet-only",
  }),
  event: NostrAuthEventSchema,
});
export const PhoneFaucetClaimSchema = z.object({
  id: z.string().uuid(),
  amount: z.string().regex(/^\d+$/),
  status: z.enum(["pending", "succeeded"]),
  txHash: z
    .string()
    .regex(/^0x[0-9a-f]{64}$/i)
    .nullable(),
});
export const PhoneFaucetClaimResponseSchema = z.object({
  claim: PhoneFaucetClaimSchema,
  reused: z.boolean(),
});

export type ShopItem = z.infer<typeof ShopItemSchema>;
export type ShopItemId = z.infer<typeof ShopItemIdSchema>;
export type ShopPurchase = z.infer<typeof ShopPurchaseSchema>;
