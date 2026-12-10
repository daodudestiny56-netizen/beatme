/** English text for the games screens. Other languages must provide every key (see ../index.ts). */
export const games = {
  /** The Play tab: game picker and lists of bounties. */
  tab: {
    title: "Play",
    intro: "Pick a game, set a bounty, send the link.",
    yourGames: "Your games",
    challengeSomeone: "Challenge someone",
    openBounties: "Open bounties",
    recent: "Recent",
    /** Badge on a game that can be played for CKB. */
    bountyBadge: "Bounty",
    noOpenTitle: "No open bounties right now",
    /** "Anyone" is the option in the challenge sheet (create.modeOpen). */
    noOpenBody: "Post one with “Anyone” and it shows up here.",
  },

  /** One bounty in a list. */
  row: {
    versus: (name: string) => `vs ${name}`,
    waiting: "Waiting for an opponent",
    from: (name: string) => `from ${name}`,
  },

  /** The sheet for posting a new challenge. */
  create: {
    title: (game: string) => `Challenge: ${game}`,
    bounty: "Bounty",
    luckOnly: (game: string) => `${game} is a game of luck, so it is free play only.`,
    amountLabel: "Bounty in CKB",
    onlyYou:
      "Only you put CKB in. If your opponent wins, it's theirs; otherwise it comes back to you.",
    limitNow: (amount: string) => `Your limit for now: ${amount} CKB.`,
    timeEach: "Time each",
    custom: "Custom",
    minutes: "Minutes",
    increment: "+ seconds a move",
    clockSummary: (clock: string) => `Each player gets ${clock}. Run out and you lose.`,
    clockLimits: (minMinutes: number, maxMinutes: number, maxIncrementSeconds: number) =>
      `Choose ${minMinutes} to ${maxMinutes} minutes, plus 0 to ${maxIncrementSeconds} seconds a move.`,
    whoCanPlay: "Who can play",
    modeFriend: "A friend",
    modeFriendHint: "Share a private link",
    modeOpen: "Anyone",
    modeOpenHint: "List it on the open board",
    createFree: "Create free game",
    post: (amount: string) => `Post ${amount} CKB bounty`,
    /** Client-side checks of the amount typed. */
    problems: {
      range: "Choose between 1 and 1,000 CKB.",
      cap: (amount: string) =>
        `New accounts can post up to ${amount} CKB. Your limit grows as your account gets older.`,
      balance: (amount: string) => `You have ${amount} CKB. Claim test CKB in your wallet.`,
      format: "Enter an amount like 10 or 2.5.",
    },
  },

  /** The page for one bounty, reached from a shared link. */
  bounty: {
    back: "← Games",
    yours: "Your challenge",
    /** These two wrap the challenger's name: "Challenge from <name>". */
    fromBefore: "Challenge from ",
    fromAfter: "",
    waiting: "Waiting for an opponent…",
    cancel: "Cancel challenge",
    /** These two wrap the amount, e.g. "10 CKB": "Win and the <amount> bounty is paid…". */
    winBefore: "Win and the ",
    winAfter: " bounty is paid to you over Fiber in seconds.",
    noRisk: "You risk nothing: only the challenger put CKB down.",
    clockRule: (clock: string) => `${clock} each on the clock. Leaving for 60 seconds forfeits.`,
    acceptFree: "Accept and play",
    accept: (amount: string) => `Accept and play for ${amount} CKB`,
    viewGame: "View the game",
    goToGame: "Go to the game",
    cancelled: "This challenge was cancelled or expired. No CKB moved.",
    lockFailed: "The bounty couldn't be locked, so nothing was taken. Try a new challenge.",
    /** Shown one after another while the bounty is being locked. */
    lockSteps: [
      "Accepting the challenge",
      "Creating the hold invoice",
      "Locking the bounty on Fiber",
    ],
  },

  /** The box for sharing a posted challenge. */
  share: {
    hint: "Send this link. The first person to accept plays you.",
    copy: "Copy link",
    copied: "Copied",
    more: "More…",
    /** The message sent with the link (WhatsApp, share sheet). */
    textFree: (game: string) => `Play me at ${game} on BeatMe`,
    textBounty: (game: string, amount: string) =>
      `Beat me at ${game} and win ${amount} CKB on BeatMe`,
  },

  /** The Fiber receipt under a paid bounty. */
  receipt: {
    title: "Fiber receipt",
    heldBy: "Held by nobody",
    intro:
      "The bounty was locked in a Fiber hold invoice, never sent to BeatMe. It can only be paid with the secret preimage, and the network checks that its SHA-256 hash is the payment hash.",
    /** Time since the first step, e.g. "+1.25 s". */
    elapsed: (seconds: string) => `+${seconds} s`,
    paymentHash: "Payment hash",
    preimage: "Preimage (revealed after the game)",
    copy: "Copy",
    copied: "copied",
    verify: "Verify in this browser",
    matches: "✓ sha256(preimage) matches the payment hash",
    noMatch: "✗ The preimage does not match",
    secret: "The preimage stays secret until the game ends: it is the key to the locked funds.",
    /** Each Fiber step of the payment. */
    steps: {
      invoice: "Hold invoice created on the opponent's node",
      send: "Challenger's node paid the invoice",
      received: "Funds held in the channel: bounty locked",
      payerSuccess: "Challenger's payment completed",
      payerFailed: "Funds back in the challenger's channel",
      settled: "Referee revealed the preimage: paid to the opponent",
      cancelled: "Hold invoice cancelled: nothing was paid",
    },
  },
};
