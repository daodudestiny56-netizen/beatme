/** English text for phone mode: your own Fiber node, players near you, phone-to-phone games. */
export const phone = {
  badge: "Phone mode",
  tabs: { nearby: "Near you", games: "Games", node: "My node" },
  titles: { nearby: "Near you", games: "Games", node: "My node", game: "Game" },

  onboarding: {
    title: "Set up your phone node",
    intro:
      "Phone mode runs a Fiber node on this device. Set it up once to send and receive testnet CKB bounties.",
    start: "Start your node from My node. BeatMe will create an address for this device.",
    faucet:
      "Copy that address and claim at least 400 test CKB from the faucet. Testnet CKB has no real-world value.",
    channel:
      "Return to My node, open a channel, and wait until it says Ready to play for bounties. Opening a channel can take about two minutes.",
    keepOpen:
      "Keep BeatMe open while you play. Closing the tab stops the node, and mobile browsers may pause it in the background. Recovery after an unexpected stop is not reliable yet.",
    openFaucet: "Open the CKB testnet faucet",
    setup: "Go to My node",
    later: "Maybe later",
  },

  node: {
    title: "Your own Fiber node",
    intro:
      "Your phone runs its own Fiber node: your CKB stays on your phone, and bounties move phone to phone. No BeatMe server is involved.",
    statusOff: "Not started",
    statusLoading: "Downloading the node (about 7 MB)…",
    statusStarting: "Starting your node…",
    statusRunning: "Running",
    statusError: "Your node stopped",
    busyElsewhere:
      "Your node is already running in another tab. Close that tab, then reload this one.",
    start: "Start my node",
    retry: "Try again",
    steps: {
      start: "Start your node",
      fund: "Add test CKB",
      open: "Open your channel",
      inbound: "Make room to receive",
      ready: "Ready to play for bounties",
    },
    fundIntro:
      "Send at least 400 test CKB to your node's address. It's free from the CKB testnet faucet: paste the address there and claim.",
    address: "Your node's address",
    copy: "Copy",
    copied: "Copied",
    openFaucet: "Open the faucet",
    onchain: (amount: string) => `On your address: ${amount} CKB`,
    checking: "Checking your balance…",
    openIntro:
      "Your node opens a 300 CKB channel to Nervos' public Fiber node. It takes about two minutes on testnet.",
    openChannel: "Open my channel",
    opening: (state: string) => `Opening your channel… (${state})`,
    inboundIntro: "Moving 50 CKB across your channel, so other players' bounties can reach you.",
    canSpend: "You can spend",
    canReceive: "You can receive",
    pubkey: "Node ID",
    keepOpen:
      "Keep this tab open while you play. Closing it stops your node; background tabs may be paused, and recovery after an unexpected shutdown is not reliable yet.",
    connected: "Connected to the Fiber network",
    notConnected: "Connecting to the Fiber network…",
  },

  nearby: {
    title: "Players near you",
    intro: "Find people around you who are up for a game, and challenge them.",
    share: "Find players near me",
    asking: "Waiting for your location…",
    on: "Showing players within about 5 to 10 km.",
    denied: "Location is blocked for this site. You can still see everyone online below.",
    unavailable: "Your phone couldn't find its location. Everyone online is shown below.",
    stop: "Stop sharing",
    privacy:
      "Only a rough 5 km area is shared, never your exact location, and only while this page is open.",
    youAppearAs: "You appear as",
    rename: "Change",
    save: "Save",
    nearHeading: "Near you",
    onlineHeading: "Online now",
    noneNear:
      "Nobody near you right now. Ask a friend to open BeatMe, or challenge someone online.",
    noneOnline: "Nobody else is online yet. Open BeatMe on a second phone to try it.",
    challenge: "Challenge",
    freeOnly: "Free games only",
    upTo: (amount: string) => `Bounties up to ${amount} CKB`,
    nearTag: "Near you",
  },

  challenge: {
    title: (name: string) => `Challenge ${name}`,
    game: "Game",
    bounty: "Bounty",
    free: "Free",
    time: "Time each",
    send: "Send challenge",
    sendPaid: (amount: string) => `Send ${amount} CKB challenge`,
    needNode: "Bounties need your node set up first. Free games work right away.",
    tooMuch: (max: string) => `The most you can send now is ${max} CKB.`,
    rule: "Only you put CKB in. If they win, it's theirs; otherwise it comes back to you. The referee checks every move.",
  },

  games: {
    incoming: "Challenges for you",
    yours: "Your games",
    none: "No games yet. Challenge someone near you.",
    from: (name: string) => `from ${name}`,
    vs: (name: string) => `vs ${name}`,
    accept: "Accept",
    acceptPaid: (amount: string) => `Accept, play for ${amount} CKB`,
    decline: "Decline",
    needNode: "Set up your node to accept bounties.",
    waiting: "Waiting for them to accept",
    declined: "Declined",
    open: "Open",
  },

  money: {
    free: "Free game",
    waiting: "Not locked yet",
    invoicing: "Their node is preparing the lock…",
    paying: "Locking the bounty on Fiber…",
    locked: "Bounty locked on Fiber",
    settling: "Settling the bounty…",
    paid: "Bounty paid on Fiber",
    returned: "Bounty returned",
    stuck: "Waiting on the other phone",
  },

  game: {
    you: "You",
    yourTurn: "Your move",
    theirTurn: "Their move",
    lockingTitle: "Locking the bounty",
    lockingBody:
      "Your bounty is moving into a Fiber hold invoice on their phone. Nobody can take it until the referee sees a win.",
    pendingTitle: "Waiting for them to accept",
    declinedTitle: "They declined",
    resign: "Resign",
    confirmResign: "Yes, resign",
    offerDraw: "Offer a draw",
    drawOffered: "Draw offered",
    theyOfferDraw: "They offer a draw",
    acceptDraw: "Accept draw",
    back: "All games",
    /** After the game: what happened to the bounty. */
    paidToYou: (amount: string) => `${amount} CKB is yours, settled on Fiber.`,
    paidToThem: (amount: string) => `Your ${amount} CKB bounty went to the winner.`,
    returnedToYou: (amount: string) => `Your ${amount} CKB came back to you.`,
    returnedToThem: (amount: string) => `The ${amount} CKB went back to the challenger.`,
    proof: "Proof",
    proofBody:
      "The referee released this preimage only after replaying every signed move. Its SHA-256 is the hold invoice's payment hash.",
    moves: (n: number) => `${n} moves`,
  },
};
