/** English text for the landing screens. Other languages must provide every key (see ../index.ts). */
export const landing = {
  /** The floating pill at the top of the landing page. */
  nav: {
    label: "Main",
    /** aria-label of the logo link back to the top of the landing page. */
    home: "BeatMe home",
    /** Section links, in order: how it works, games, fair play, FAQ. */
    links: {
      how: "How it works",
      games: "Games",
      fair: "Fair play",
      faq: "FAQ",
    },
    openApp: "Open app",
    /** aria-labels of the menu button that shows the section links on phones. */
    menu: "Menu",
    closeMenu: "Close menu",
  },

  hero: {
    /** Two lines of the big headline. "Beat me." is a play on the name BeatMe. */
    titleTop: "Beat me.",
    titleBottom: "Get paid in seconds.",
    lead: "Challengers lock a CKB bounty on Fiber. Beat them at chess, Ayo or draughts and it's yours the moment the game ends.",
    playInBrowser: "Play in the browser",
    /** Three short facts under the buttons. */
    builtOnCkb: "Built on CKB",
    paidOverFiber: "Paid over Fiber Network",
    testnetFree: "Testnet · free to play",
  },

  /** The 3D chessboard in the hero, which plays itself until a visitor takes over a side. */
  board: {
    /** aria-label of the 2D stand-in board. */
    placeholder: "A chessboard in the starting position",
    white: "White",
    black: "Black",
    checkmate: (winner: string) => `Checkmate. ${winner} wins`,
    stalemate: "Stalemate",
    draw: "Draw",
    newGameSoon: "A new game starts in a moment",
    check: "Check!",
    liveGame: "A live game",
    tapToTakeOver: "Tap a piece to take over",
    /** `side` is board.white or board.black. */
    youArePlaying: (side: string) => `You're playing ${side}`,
    youAreInCheck: "You're in check",
    yourMove: "Your move",
    thinking: "Thinking…",
  },

  how: {
    eyebrow: "How it works",
    title: "Bounties, not bets.",
    lead: "Only the challenger puts CKB down. Whoever accepts risks nothing, so every challenge is a gift to anyone good enough to take it.",
    steps: [
      {
        title: "Lock a bounty",
        body: "Pick a game and a bounty, then send the link on WhatsApp or post it for anyone. When they accept, your CKB is locked on Fiber before the first move.",
      },
      {
        title: "Play it out",
        body: "Live games with real clocks. The referee checks every move, so nobody can cheat their way to a win.",
      },
      {
        title: "Settled in seconds",
        body: "They win: the bounty is theirs, paid over Fiber in under a second. You win or it's a draw: the lock is released and it never left your wallet.",
      },
    ],
  },

  games: {
    eyebrow: "The games",
    title: "Ten games. Your call.",
    lead: "From Ayo, the sowing game played across Yorubaland, to a five-minute chess blitz.",
    /** Small label above each game card: what kind of game it is. */
    tier: {
      headline: "Classic",
      quick: "Quick fire",
      luck: "Luck",
    },
    /** Badge on games that can be played for a bounty. */
    bounty: "Bounty",
  },

  fair: {
    eyebrow: "Fair by design",
    title: "Built so the money is never in doubt.",
    principles: [
      {
        title: "Nobody holds the pot",
        body: "Your bounty is locked in a Fiber hold invoice. The referee only holds the secret that releases it, encrypted. If anything breaks, the lock expires and the CKB comes home.",
      },
      {
        title: "Skill decides",
        body: "Bounties are only allowed on skill games. Ludo is luck, so it is free play only. The server checks every move and runs every clock.",
      },
      {
        title: "Walk away, lose the game",
        body: "Leave for 60 seconds and you forfeit, so nobody can dodge a loss by closing the app. Nobody turned up? The game is void and the bounty comes back.",
      },
      {
        title: "Straight about it",
        body: "BeatMe runs on CKB testnet. Your game wallet is hosted by us, so it is custodial, and it says so. You must be 18 or over to play for a bounty.",
      },
    ],
  },

  install: {
    eyebrow: "Get the app",
    title: "Put it on your home screen.",
    lead: "No app store, no big download. Install BeatMe straight from your browser: it opens full screen, loads instantly and stays under a megabyte, even on a slow connection.",
  },

  /** The install button and its how-to steps (shown on the landing page). */
  installButton: {
    openBeatMe: "Open BeatMe",
    install: "Install the app",
    /** iPhone steps. The bold words are Safari's own button and menu names. */
    ios: {
      /** Step 1 is split around the share icon: before + icon + bold `share` + after. */
      step1Before: "Tap",
      share: "Share",
      step1After: "in Safari's toolbar.",
      /** Step 2: before + bold `addToHome` + after. */
      step2Before: "Choose",
      addToHome: "Add to Home Screen",
      step2After: ".",
      step3: "Open BeatMe from your home screen: it runs full screen, like an app.",
    },
    /**
     * Android and desktop: before + bold `installApp` + middle + bold `addToHome` + after. The
     * bold words are the browser's own menu items.
     */
    other: {
      before: "Open your browser's menu and choose",
      installApp: "Install app",
      or: "or",
      addToHome: "Add to Home screen",
      after: ". Chrome, Edge and Samsung Internet support it.",
    },
  },

  faq: {
    eyebrow: "Questions",
    title: "Good to know.",
    items: [
      {
        q: "Is this gambling?",
        a: "No. Only the challenger puts CKB down, as a bounty for anyone who can beat them. Whoever accepts risks nothing. Bounties are allowed only on games of skill; Ludo, a game of luck, is free play only.",
      },
      {
        q: "What is Fiber Network?",
        a: "Fiber is the payment network built on CKB, a bit like Lightning for Bitcoin. Payments settle in under a second for almost nothing, which is what lets a bounty be paid the moment a game ends.",
      },
      {
        q: "Where is my CKB while we play?",
        a: "In a Fiber hold invoice: the challenger's payment is locked on its way to the opponent. BeatMe's referee only holds the encrypted secret that completes it. A win completes the payment; anything else cancels it and the CKB goes back.",
      },
      {
        q: "Do I need a crypto wallet?",
        a: "Sign in with JoyID, a passkey wallet that uses your phone's fingerprint or face unlock: no seed phrase, no extension. BeatMe gives you a hosted game wallet, and you can withdraw to your own address any time.",
      },
      {
        q: "Is it real money?",
        a: "Not yet. BeatMe runs on CKB testnet, so the CKB has no value. Claim free test CKB in the app and play as much as you like.",
      },
    ],
  },

  footer: {
    tagline:
      "Challenge anyone to the games we grew up playing, with a CKB bounty paid over Fiber the moment you win.",
    /** Link columns. Each link's address is fixed in the page; only the labels are here. */
    product: {
      title: "Product",
      openApp: "Open the app",
      how: "How it works",
      games: "The games",
      fair: "Fair play",
    },
    learn: {
      title: "Learn",
      fiber: "Fiber Network",
      nervos: "Nervos CKB",
      joyid: "JoyID",
    },
    project: {
      title: "Project",
      source: "Source code",
      explorer: "Testnet explorer",
    },
    copyright: "© 2026 BeatMe. Testnet only: test CKB has no value.",
    hackathon: "Built for the Fiber Network “Show Me the Use Case” hackathon.",
  },

  notFound: {
    title: "That square is empty.",
    body: "The page you were looking for isn't here.",
    back: "Back to BeatMe",
  },
};
