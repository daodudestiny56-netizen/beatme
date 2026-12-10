/** English text for the wallet screens. Other languages must provide every key (see ../index.ts). */
import type { WalletTxnKind, WalletTxnStatus } from "@beatme/shared";

export const wallet = {
  balance: {
    /** Label above the spendable balance. */
    available: "Available",
    /** Badge: the wallet is hosted by BeatMe and runs on testnet. */
    hostedBadge: "Hosted · Testnet",
    /** "+ 50 CKB locked in bounties": the amount sits between these two parts. */
    lockedBefore: "+ ",
    lockedAfter: " locked in bounties",
    claimTestCkb: "Claim test CKB",
    deposit: "Deposit",
    withdraw: "Withdraw",
    faucetSuccess: "100 test CKB added over Fiber.",
  },

  history: {
    title: "History",
    emptyTitle: "Nothing yet",
    emptyBody: "Claim test CKB to get started.",
    /** Link to the transaction on the CKB block explorer. */
    explorer: "explorer",
    /** Signed amount of a transaction, e.g. "+100 CKB". `sign` is "+", "-" or empty. */
    amount: (sign: string, amount: string) => `${sign}${amount} CKB`,
    /** What each transaction in the history is. */
    kinds: {
      faucet: "Test CKB claimed",
      deposit: "Deposit",
      withdraw: "Withdrawn",
      bounty_locked: "Bounty locked",
      bounty_released: "Bounty released",
      bounty_paid_out: "Bounty paid to opponent",
      bounty_won: "Bounty won",
    } satisfies Record<WalletTxnKind, string>,
    /** Shown after the date when a transaction has not succeeded. */
    statuses: {
      pending: "pending",
      succeeded: "succeeded",
      failed: "failed",
    } satisfies Record<WalletTxnStatus, string>,
  },

  account: {
    /** "Signed in as Ada": the display name sits between these two parts. */
    signedInBefore: "Signed in as ",
    signedInAfter: "",
    custodialNote:
      "Your game wallet is hosted by BeatMe on CKB testnet, so it is custodial. Withdraw to your own wallet any time.",
    signOut: "Sign out",
  },

  withdraw: {
    title: "Withdraw to your wallet",
    intro: (minimum: string) =>
      `CKB goes to the address you signed in with, on-chain. Minimum ${minimum} CKB.`,
    amountLabel: "Amount in CKB",
    amountPlaceholder: "0",
    /** Unit shown inside the amount field. */
    unit: "CKB",
    useAll: (amount: string) => `Use all ${amount} CKB`,
    tooSmall: (minimum: string) => `The smallest withdrawal is ${minimum} CKB.`,
    tooLarge: (available: string) => `You have ${available} CKB available.`,
    submit: "Withdraw",
  },

  deposit: {
    title: "Deposit CKB",
    intro:
      "Send testnet CKB to your own deposit address. It is added to your game wallet within a minute of arriving.",
    qrLabel: "QR code of your deposit address",
    addressLabel: "Your deposit address",
    copy: "Copy address",
    copied: "Copied",
    steps: {
      copy: "Copy your deposit address.",
      /** "Open the CKB testnet faucet, paste it and claim." The link text sits between the parts. */
      faucetBefore: "Open the ",
      faucetLink: "CKB testnet faucet",
      faucetAfter: ", paste it and claim.",
      comeBack: "Come back here: we check for it every few seconds.",
    },
    pendingBadge: "Pending",
    pendingNote: (amount: string) =>
      `${amount} CKB arrived but does not fit in your game wallet yet. It is added automatically as soon as there is room.`,
    watching: "Watching for deposits",
  },
};
