/** Nigerian Pidgin (Naijá). Keys and function signatures mirror ../en (TypeScript checks it). */
import type { Messages } from "../en/index.js";
// Phone mode is new: English until its translation lands.
import { phone } from "../en/phone.js";

export const pcm: Messages = {
  common: {
    close: "Close",
    freePlay: "Free play",
    somethingWrong: "Something no go well.",
    offline: "E be like say you no get network. Check your connection come try again.",
    language: "Language",
    clock: (minutes: number | null, seconds: number | null, increment: number) =>
      `${minutes !== null ? `${minutes} min` : `${seconds} s`}${increment > 0 ? ` + ${increment} s` : ""}`,

    status: {
      posted: "E dey wait",
      accepted: "Dem don accept",
      locking: "E dey lock",
      locked: "E don lock",
      in_game: "Game dey go",
      paid: "Dem don pay",
      released: "E don release",
      finished: "E don finish",
      lock_failed: "Lock no work",
      cancelled: "E don cancel",
    },

    errors: {
      unauthorized: "Abeg sign in again.",
      forbidden: "You no fit do that one.",
      not_found: "That thing no dey again.",
      validation: "",
      conflict: "",
      rate_limited: "",
      age_not_confirmed: "Abeg first confirm say you don reach 18 or pass am.",
      wallet_unavailable: "All the game wallets dey busy now. Try again after some minutes.",
      insufficient_balance: "",
      bounty_unavailable: "Another person don take this bounty, or e no dey open again.",
      bounty_too_large: "",
      too_many_open_bounties: "",
      too_many_reports: "You don send too many reports. Try again later.",
      lock_failed: "We no fit lock the bounty. Nobody lose anything.",
      fiber_unavailable: "Fiber no dey reach now. Try again after one minute.",
      internal: "Something spoil for our side. Try again.",
    },

    games: {
      chess: { name: "Chess", tagline: "The original. Checkmate am to win." },
      checkers: { name: "Draft", tagline: "Jump, chop, crown. If you fit chop, you must chop." },
      ayo: { name: "Ayo", tagline: "Sow seeds, chop pass half." },
      "connect-four": { name: "Connect Four", tagline: "Drop disc. Four for one line win." },
      "ultimate-tic-tac-toe": {
        name: "Ultimate Tic-Tac-Toe",
        tagline: "Nine boards. Your move dey choose their own.",
      },
      "dots-and-boxes": { name: "Dots and Boxes", tagline: "Close box, play again." },
      reversi: { name: "Reversi", tagline: "Surround am, flip am. Most discs win." },
      "rock-paper-scissors": {
        name: "Rock-Paper-Scissors",
        tagline: "Best of 5. Read your opponent mind.",
      },
      battleship: { name: "Battleship", tagline: "Hide your ships. Sink their own." },
      ludo: { name: "Ludo", tagline: "Race reach house. Na only free play." },
    },
  },

  landing: {
    nav: {
      label: "Main",
      home: "BeatMe home",
      links: {
        how: "How e dey work",
        games: "Games",
        fair: "Fair play",
        faq: "Questions",
      },
      openApp: "Open app",
      menu: "Menu",
      closeMenu: "Close menu",
    },

    hero: {
      titleTop: "Beat me.",
      titleBottom: "Collect your money sharp sharp.",
      lead: "Challengers dey lock CKB bounty for Fiber. Beat dem for chess, Ayo or draft and e don be your own the moment the game end.",
      playInBrowser: "Play for browser",
      builtOnCkb: "Built on CKB",
      paidOverFiber: "Payment through Fiber Network",
      testnetFree: "Testnet · free to play",
    },

    board: {
      placeholder: "Chessboard wey dey for starting position",
      white: "White",
      black: "Black",
      checkmate: (winner: string) => `Checkmate. ${winner} don win`,
      stalemate: "Stalemate",
      draw: "Draw",
      newGameSoon: "New game go start small time",
      check: "Check!",
      liveGame: "Live game",
      tapToTakeOver: "Touch one piece make you take over",
      youArePlaying: (side: string) => `You dey play ${side}`,
      youAreInCheck: "Dem don check you",
      yourMove: "Na your turn",
      thinking: "E dey think…",
    },

    how: {
      eyebrow: "How e dey work",
      title: "Na bounty, no be bet.",
      lead: "Na only the challenger dey put CKB down. Whoever accept no risk anything, so every challenge na gift for anybody wey sabi reach to take am.",
      steps: [
        {
          title: "Lock bounty",
          body: "Choose game and bounty, then send the link for WhatsApp or post am make anybody see. When dem accept, your CKB go lock for Fiber before the first move.",
        },
        {
          title: "Play am finish",
          body: "Live games with real clock. Referee dey check every move, so nobody fit cheat take win.",
        },
        {
          title: "E settle for seconds",
          body: "If dem win: the bounty na their own, paid through Fiber under one second. If you win or na draw: the lock go release and e no ever comot from your wallet.",
        },
      ],
    },

    games: {
      eyebrow: "The games",
      title: "Ten games. Na you choose.",
      lead: "From Ayo, the sowing game wey dem dey play all over Yorubaland, reach five-minute chess blitz.",
      tier: {
        headline: "Classic",
        quick: "Quick fire",
        luck: "Luck",
      },
      bounty: "Bounty",
    },

    fair: {
      eyebrow: "Fair from the start",
      title: "We build am so that money matter no get wahala.",
      principles: [
        {
          title: "Nobody dey hold the pot",
          body: "Your bounty dey locked inside Fiber hold invoice. The referee only dey hold the secret wey go release am, and e dey encrypted. If anything spoil, the lock go expire and the CKB go come back house.",
        },
        {
          title: "Na skill dey decide",
          body: "Bounty dey allowed only for skill games. Ludo na luck, so na only free play. The server dey check every move and e dey run every clock.",
        },
        {
          title: "Waka comot, lose the game",
          body: "If you comot for 60 seconds you don lose, so nobody fit run from loss by closing the app. Nobody show? The game cancel and the bounty go come back.",
        },
        {
          title: "We no dey hide am",
          body: "BeatMe dey run on CKB testnet. Na we dey host your game wallet, so e be custodial, and we talk am clear. You must be 18 or pass to play for bounty.",
        },
      ],
    },

    install: {
      eyebrow: "Get the app",
      title: "Put am for your home screen.",
      lead: "No app store, no big download. Install BeatMe straight from your browser: e go open full screen, load quick quick and e no reach one megabyte, even if your network slow.",
    },

    installButton: {
      openBeatMe: "Open BeatMe",
      install: "Install the app",
      ios: {
        step1Before: "Touch",
        share: "Share",
        step1After: "for Safari toolbar.",
        step2Before: "Choose",
        addToHome: "Add to Home Screen",
        step2After: ".",
        step3: "Open BeatMe from your home screen: e go run full screen, like app.",
      },
      other: {
        before: "Open your browser menu and choose",
        installApp: "Install app",
        or: "or",
        addToHome: "Add to Home screen",
        after: ". Chrome, Edge and Samsung Internet dey support am.",
      },
    },

    faq: {
      eyebrow: "Questions",
      title: "Wetin you suppose know.",
      items: [
        {
          q: "This one na gambling?",
          a: "No. Na only the challenger dey put CKB down, as bounty for anybody wey fit beat am. Whoever accept no risk anything. Bounty dey allowed only for skill games; Ludo, wey be game of luck, na only free play.",
        },
        {
          q: "Wetin be Fiber Network?",
          a: "Fiber na the payment network wey dem build on CKB, e be like Lightning for Bitcoin. Payment dey settle under one second for almost nothing, and na wetin make am possible to pay bounty the moment game end.",
        },
        {
          q: "Where my CKB dey while we dey play?",
          a: "Inside Fiber hold invoice: the challenger payment dey locked on the way to the opponent. BeatMe referee only dey hold the encrypted secret wey go complete am. If person win, the payment go complete; anything else go cancel am and the CKB go back.",
        },
        {
          q: "I need crypto wallet?",
          a: "Sign in with JoyID, passkey wallet wey dey use your phone fingerprint or face unlock: no seed phrase, no extension. BeatMe go give you hosted game wallet, and you fit withdraw go your own address any time.",
        },
        {
          q: "Na real money?",
          a: "No be now. BeatMe dey run on CKB testnet, so the CKB no get value. Claim free test CKB for the app and play as much as you like.",
        },
      ],
    },

    footer: {
      tagline:
        "Challenge anybody for the games wey we play grow, with CKB bounty wey Fiber go pay the moment you win.",
      product: {
        title: "Product",
        openApp: "Open the app",
        how: "How e dey work",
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
      copyright: "© 2026 BeatMe. Na only testnet: test CKB no get value.",
      hackathon: "We build am for the Fiber Network “Show Me the Use Case” hackathon.",
    },

    notFound: {
      title: "That square empty.",
      body: "The page wey you dey find no dey here.",
      back: "Go back BeatMe",
    },
  },

  shell: {
    signIn: {
      title: "Play for CKB.",
      intro:
        "Sign in with your wallet. Signing just dey show say na your own: e no cost anything and e no send anything.",
      joyId: "Continue with JoyID",
      testWallet: "Use test wallet",
      cancelled: "Sign-in don cancel.",
      joyIdHint: "na passkey wallet: no seed phrase, e go set up for seconds.",
      testWalletName: "Test wallet",
      testWalletHint:
        "go create key wey go live only for this browser. Use am try BeatMe, or play second account for another browser.",
      testnet: "Testnet",
      whatIs: "Wetin be BeatMe?",
    },
    ageGate: {
      eyebrow: "One more thing",
      title: "Before you play",
      points: [
        "BeatMe dey run on CKB testnet. Test CKB no get real value.",
        "Na BeatMe dey host your game wallet, so e be custodial.",
        "Bounty na only for skill games. Person wey accept bounty no risk anything.",
      ],
      confirm: "I don reach 18 or pass, and I understand all the points wey dey up.",
      continue: "Continue",
    },
    tabs: {
      label: "Tabs",
      games: "Games",
      wallet: "Wallet",
      profile: "Profile",
    },
    titles: {
      games: "Games",
      wallet: "Wallet",
      profile: "Profile",
      challenge: "Challenge",
      game: "Game",
    },
    pageMissing: "That page no dey.",
  },

  games: {
    tab: {
      title: "Play",
      intro: "Choose game, set bounty, send the link.",
      yourGames: "Your games",
      challengeSomeone: "Challenge person",
      openBounties: "Open bounties",
      recent: "Recent",
      bountyBadge: "Bounty",
      noOpenTitle: "No open bounty for now",
      noOpenBody: "Post one with “Anybody” and e go show for here.",
    },

    row: {
      versus: (name: string) => `vs ${name}`,
      waiting: "E dey wait for opponent",
      from: (name: string) => `from ${name}`,
    },

    create: {
      title: (game: string) => `Challenge: ${game}`,
      bounty: "Bounty",
      luckOnly: (game: string) => `${game} na game of luck, so na only free play.`,
      amountLabel: "Bounty for CKB",
      onlyYou:
        "Na only you dey put CKB. If your opponent win, e be their own; if not, e go come back to you.",
      limitNow: (amount: string) => `Your limit for now: ${amount} CKB.`,
      timeEach: "Time for each",
      custom: "Custom",
      minutes: "Minutes",
      increment: "+ seconds every move",
      clockSummary: (clock: string) => `Each player get ${clock}. If your time finish, you lose.`,
      clockLimits: (minMinutes: number, maxMinutes: number, maxIncrementSeconds: number) =>
        `Choose ${minMinutes} to ${maxMinutes} minutes, plus 0 to ${maxIncrementSeconds} seconds every move.`,
      whoCanPlay: "Who fit play",
      modeFriend: "Your padi",
      modeFriendHint: "Share private link",
      modeOpen: "Anybody",
      modeOpenHint: "Put am for the open board",
      createFree: "Create free game",
      post: (amount: string) => `Post ${amount} CKB bounty`,
      problems: {
        range: "Choose between 1 and 1,000 CKB.",
        cap: (amount: string) =>
          `New accounts fit post reach ${amount} CKB. Your limit go grow as your account dey old.`,
        balance: (amount: string) => `You get ${amount} CKB. Claim test CKB for your wallet.`,
        format: "Put amount like 10 or 2.5.",
      },
    },

    bounty: {
      back: "← Games",
      yours: "Your challenge",
      fromBefore: "Challenge from ",
      fromAfter: "",
      waiting: "E dey wait for opponent…",
      cancel: "Cancel challenge",
      winBefore: "Win am and the ",
      winAfter: " bounty go land your side through Fiber for seconds.",
      noRisk: "You no risk anything: na only the challenger put CKB down.",
      clockRule: (clock: string) =>
        `${clock} each for the clock. If you comot for 60 seconds, you don lose.`,
      acceptFree: "Accept and play",
      accept: (amount: string) => `Accept, play for ${amount} CKB`,
      viewGame: "See the game",
      goToGame: "Go the game",
      cancelled: "Dem don cancel this challenge or e don expire. No CKB move.",
      lockFailed: "We no fit lock the bounty, so nobody lose anything. Try new challenge.",
      lockSteps: [
        "We dey accept the challenge",
        "We dey create the hold invoice",
        "We dey lock the bounty for Fiber",
      ],
    },

    share: {
      hint: "Send this link. The first person wey accept go play you.",
      copy: "Copy link",
      copied: "E don copy",
      more: "More…",
      textFree: (game: string) => `Come play me for ${game} on BeatMe`,
      textBounty: (game: string, amount: string) =>
        `Beat me for ${game} and win ${amount} CKB on BeatMe`,
    },

    receipt: {
      title: "Fiber receipt",
      heldBy: "Nobody dey hold am",
      intro:
        "The bounty dey locked inside Fiber hold invoice, dem no ever send am to BeatMe. Na only the secret preimage fit pay am, and the network dey check say im SHA-256 hash na the payment hash.",
      elapsed: (seconds: string) => `+${seconds} s`,
      paymentHash: "Payment hash",
      preimage: "Preimage (e go show after the game)",
      copy: "Copy",
      copied: "e don copy",
      verify: "Check am for this browser",
      matches: "✓ sha256(preimage) match the payment hash",
      noMatch: "✗ The preimage no match",
      secret:
        "The preimage go remain secret until the game end: na im be the key to the locked money.",
      steps: {
        invoice: "Hold invoice don create for opponent node",
        send: "Challenger node don pay the invoice",
        received: "Money dey held for the channel: bounty don lock",
        payerSuccess: "Challenger payment don complete",
        payerFailed: "Money don go back to challenger channel",
        settled: "Referee don reveal the preimage: opponent don collect am",
        cancelled: "Hold invoice don cancel: nobody pay anything",
      },
    },
  },

  play: {
    backToGamesLink: "← Games",
    reconnecting: "E dey reconnect…",
    opponentLeft: (seconds: number) =>
      `Your opponent don comot. Dem go lose in ${seconds} s if dem no come back.`,
    waitingForPlayers: "We dey wait make both players join…",
    drawDeclined: "Dem no gree draw.",

    player: {
      you: "You",
      away: "no dey",
      movesFirst: "Na im first",
      second: "Second",
    },

    yourMove: "Na your turn",
    opponentsMove: "Na opponent turn",
    acceptDraw: "Gree draw",
    declineDraw: "No gree",
    drawOffered: "Dem offer draw",
    offerDraw: "Offer draw",
    confirmResign: "Yes, I resign",
    resign: "Resign",

    report: {
      reported: "We don report am. We go check this game; e go continue till e finish.",
      confirmPrompt: "Report this player make we check am? The game go continue.",
      confirm: "Report cheating",
      keepPlaying: "Continue to play",
      reportPlayer: "Report this player",
    },

    result: {
      seeReceipt: "See the Fiber receipt and check am →",
      rematch: "Play again",
      backToGames: "Back to games",
    },

    payment: {
      freePlay: "Free play: no CKB move.",
      paidToYou: (amount: string) => `${amount} CKB don enter your wallet through Fiber.`,
      paidToOpponent: (amount: string) => `${amount} CKB don go your opponent side.`,
      lockReleased: (amount: string) =>
        `Your ${amount} CKB lock don release. E no ever comot from your wallet.`,
      releasedToChallenger: "The bounty don go back to the challenger.",
      settling: "E dey settle for Fiber…",
    },

    outcome: {
      gameVoid: "Game cancel",
      void: {
        flagged: "Dem don flag the game make we check am.",
        reported: "Dem don report the game.",
        server_error: "Server error stop the game.",
        no_show: "The game no start: one player no join.",
      },
      draw: "Draw",
      agreedDraw: "Both players gree.",
      youWon: "You win!",
      youLost: "You lose",
      seatWins: (seat: number) => `Seat ${seat} win`,
      won: "win",
      resign: "resign",
      timeout: "time finish",
      abandon: "one player comot the game",
    },

    outcomeDetails: {
      checkmate: "checkmate",
      stalemate: "stalemate",
      "insufficient material": "pieces no reach to checkmate",
      "threefold repetition": "same position three times",
      "fifty-move rule": "fifty-move rule",
      "four in a row": "four for one line",
      "board full": "board don full",
      "whole fleet sunk": "all the ships don sink",
      "captured more than half": "chop pass half",
      "no move left, remaining seeds counted": "no move remain, dem count the seeds wey remain",
      "all tokens home": "all tokens don reach house",
      "no open boards": "no open board remain",
      "three boards in a row": "three boards for one line",
      "40 moves each without a capture or a man moving":
        "40 moves each without chop or man wey move",
      "all pieces captured": "dem chop all the pieces",
      "no moves left": "no move remain",
      "time limit reached": "time don reach",
    },

    outcomeCounts: {
      discsTo: (winner: number, loser: number) => `${winner} discs to ${loser}`,
      discsEach: (count: number) => `${count} discs each`,
      boxesTo: (winner: number, loser: number) => `${winner} boxes to ${loser}`,
      boxesEach: (count: number) => `${count} boxes each`,
      score: (winner: number, loser: number) => `${winner}-${loser}`,
      roundsScore: (rounds: number, winner: number, loser: number) =>
        `${rounds} rounds, ${winner}-${loser}`,
      movesWithoutCapture: (moves: number) => `${moves} moves without chop`,
    },

    boards: {
      chess: {
        square: (square: string, piece: string | null, moveHere: boolean) =>
          `${square}${piece ? ` ${piece}` : ""}${moveHere ? ", move come here" : ""}`,
        cancelPromotion: "Cancel promotion",
        promoteTo: {
          q: "Promote am to queen",
          n: "Promote am to knight",
          r: "Promote am to rook",
          b: "Promote am to bishop",
        },
      },
      draughts: {
        square: (square: number, moveHere: boolean) =>
          `square ${square}${moveHere ? ", move come here" : ""}`,
      },
      ayo: {
        pit: (seeds: number) => `hole wey get ${seeds} seeds`,
        opponentCaptured: (count: number) => `Opponent don chop: ${count}`,
        youCaptured: (count: number) => `You don chop: ${count}`,
        grandSlam: "Grand slam: no chop",
      },
      connectFour: {
        column: (column: number) => `column ${column}`,
      },
      rps: {
        choices: { rock: "rock", paper: "paper", scissors: "scissors" },
        youChose: (choice: string) => `You choose ${choice}.`,
        chooseMove: "Choose your move.",
        opponentChosen: "Your opponent don choose.",
        waitingForOpponent: "We dey wait for your opponent.",
        round: (round: number) => `Round ${round}`,
        versus: (mine: string, theirs: string) => `${mine} vs ${theirs}`,
        tie: "tie",
        youWon: "you win",
        theyWon: "dem win",
      },
      battleship: {
        fleetPlaced: "Your ships don set. We dey wait for your opponent…",
        placeFleet: "Arrange your ships. Shuffle until you like am, then confirm.",
        shuffle: "Shuffle",
        confirmFleet: "Confirm ships",
        enemyWaters: "Enemy water",
        fire: "· fire!",
        yourFleet: "Your ships",
      },
      ludo: {
        yard: "Yard",
        home: "House",
        pickToken: "Na your roll: pick one token",
        noMove: "No move for this roll",
        opponentsRoll: "Na opponent roll",
        yourTokens: "Your tokens",
        opponent: "Opponent",
      },
    },
  },

  wallet: {
    balance: {
      available: "Available",
      hostedBadge: "Hosted · Testnet",
      lockedBefore: "+ ",
      lockedAfter: " dey locked for bounties",
      claimTestCkb: "Claim test CKB",
      deposit: "Deposit",
      withdraw: "Withdraw",
      faucetSuccess: "100 test CKB don enter through Fiber.",
    },

    history: {
      title: "History",
      emptyTitle: "Nothing dey here yet",
      emptyBody: "Claim test CKB make you start.",
      explorer: "explorer",
      amount: (sign: string, amount: string) => `${sign}${amount} CKB`,
      kinds: {
        faucet: "Test CKB claimed",
        deposit: "Deposit",
        withdraw: "Withdrawal",
        bounty_locked: "Bounty locked",
        bounty_released: "Bounty released",
        bounty_paid_out: "Bounty paid to opponent",
        bounty_won: "Bounty wey you win",
      },
      statuses: {
        pending: "e dey pending",
        succeeded: "e don work",
        failed: "e no work",
      },
    },

    account: {
      signedInBefore: "You sign in as ",
      signedInAfter: "",
      custodialNote:
        "Na BeatMe dey host your game wallet on CKB testnet, so e be custodial. Withdraw go your own wallet any time.",
      signOut: "Sign out",
    },

    withdraw: {
      title: "Withdraw go your wallet",
      intro: (minimum: string) =>
        `CKB go go the address wey you take sign in, on-chain. Minimum na ${minimum} CKB.`,
      amountLabel: "Amount for CKB",
      amountPlaceholder: "0",
      unit: "CKB",
      useAll: (amount: string) => `Use all ${amount} CKB`,
      tooSmall: (minimum: string) => `The smallest withdrawal na ${minimum} CKB.`,
      tooLarge: (available: string) => `Na ${available} CKB you get.`,
      submit: "Withdraw",
    },

    deposit: {
      title: "Deposit CKB",
      intro:
        "Send testnet CKB to your own deposit address. E go enter your game wallet within one minute after e land.",
      qrLabel: "QR code of your deposit address",
      addressLabel: "Your deposit address",
      copy: "Copy address",
      copied: "E don copy",
      steps: {
        copy: "Copy your deposit address.",
        faucetBefore: "Open the ",
        faucetLink: "CKB testnet faucet",
        faucetAfter: ", paste am and claim.",
        comeBack: "Come back here: we dey check for am every few seconds.",
      },
      pendingBadge: "Pending",
      pendingNote: (amount: string) =>
        `${amount} CKB don land but e never fit enter your game wallet. E go enter by itself once space dey.`,
      watching: "We dey watch for deposits",
    },
  },

  profile: {
    memberSince: (date: string) => `You don dey play since ${date}`,
    copyAddress: "Copy address",
    copied: "E don copy",
    edit: "Change name",
    nameLabel: "Display name",
    nameHint: "2 to 24 letters or numbers. Other players go see this name.",
    save: "Save",
    cancel: "Cancel",
    saved: "Name don save",
    record: {
      title: "Your record",
      played: "Played",
      won: "Win",
      lost: "Lose",
      drawn: "Draw",
      winRate: "Win rate",
      earned: "Wetin you earn for Fiber",
      none: "Play your first game and your record go show for here.",
    },
    settings: {
      title: "Settings",
      language: "Language",
      languageHint: "BeatMe for the language wey you dey think. Game rules no change.",
      account: "Account",
      network: "Network",
      networkValue: "CKB testnet",
      signOut: "Sign out",
      signOutHint: "Test wallet key go remain for this browser, so you fit sign in back.",
    },
  },
  phone,
};
