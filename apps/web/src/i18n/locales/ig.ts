/** Igbo. Keys and function signatures mirror ../en (TypeScript checks it). */
import type { Messages } from "../en/index.js";
// Phone mode is new: English until its translation lands.
import { phone } from "../en/phone.js";

export const ig: Messages = {
  common: {
    close: "Mechie",
    freePlay: "Egwu n'efu",
    somethingWrong: "Nsogbu mere.",
    offline: "Ọ dị ka ị nọghị n'ịntanetị. Lelee njikọ gị ma nwaa ọzọ.",
    language: "Asụsụ",
    clock: (minutes: number | null, seconds: number | null, increment: number) =>
      `${minutes !== null ? `${minutes} min` : `${seconds} s`}${increment > 0 ? ` + ${increment} s` : ""}`,

    status: {
      posted: "Na-eche",
      accepted: "Anabatala",
      locking: "Na-akpọchi",
      locked: "Akpọchiela",
      in_game: "Na-egwu",
      paid: "Akwụọla",
      released: "Ahapụla",
      finished: "Agwụla",
      lock_failed: "Akpọchighị",
      cancelled: "Akagbuola",
    },

    errors: {
      unauthorized: "Biko banye ọzọ.",
      forbidden: "Ị nweghị ike ime nke ahụ.",
      not_found: "Nke ahụ adịkwaghị.",
      validation: "",
      conflict: "",
      rate_limited: "",
      age_not_confirmed: "Biko buru ụzọ kwado na ị gbaala afọ 18 ma ọ bụ karịa.",
      wallet_unavailable:
        "Akpa ego egwuregwu niile nọ n'ọrụ ugbu a. Nwaa ọzọ n'ime nkeji ole na ole.",
      insufficient_balance: "",
      bounty_unavailable: "Onye ọzọ ewerela ego nrite a, ma ọ bụ na ọ meghekwaghị.",
      bounty_too_large: "",
      too_many_open_bounties: "",
      too_many_reports: "Ị zitela mkpesa karịrị akarị. Nwaa ọzọ ma emechaa.",
      lock_failed: "Enweghị ike ịkpọchi ego nrite ahụ. Ewereghị ihe ọ bụla n'aka onye ọ bụla.",
      fiber_unavailable: "Fiber anaghị aza ugbu a. Nwaa ọzọ n'ime otu nkeji.",
      internal: "Nsogbu mere n'akụkụ anyị. Nwaa ọzọ.",
    },

    games: {
      chess: { name: "Chess", tagline: "Nke ochie a ma ama. Checkmate ka i ji emeri." },
      checkers: { name: "Draft", tagline: "Wụfee, rie, ghọọ eze. Iri bụ iwu." },
      ayo: { name: "Ayo", tagline: "Kụọ mkpụrụ, rie karịa ọkara." },
      "connect-four": { name: "Connect Four", tagline: "Tụnye diski. Anọ n'ahịrị na-emeri." },
      "ultimate-tic-tac-toe": {
        name: "Ultimate Tic-Tac-Toe",
        tagline: "Bọọdụ itoolu. Ije gị na-ahọrọ nke ha.",
      },
      "dots-and-boxes": { name: "Dots and Boxes", tagline: "Mechie igbe, gaa ọzọ." },
      reversi: {
        name: "Reversi",
        tagline: "Gbaa ya gburugburu, tụgharịa. Diski kacha ọtụtụ na-emeri.",
      },
      "rock-paper-scissors": {
        name: "Rock-Paper-Scissors",
        tagline: "Agba 5, onye kacha meri. Ghọta onye mmegide gị.",
      },
      battleship: { name: "Battleship", tagline: "Zoo ụgbọ gị. Mikpuo nke ha." },
      ludo: { name: "Ludo", tagline: "Gbaa ọsọ laa ụlọ. Naanị egwu n'efu." },
    },
  },

  landing: {
    nav: {
      label: "Isi",
      home: "Mmalite BeatMe",
      links: {
        how: "Otu o si arụ ọrụ",
        games: "Egwuregwu",
        fair: "Egwu ziri ezi",
        faq: "Ajụjụ",
      },
      openApp: "Mepee app",
      menu: "Menu",
      closeMenu: "Mechie menu",
    },

    hero: {
      titleTop: "Merie m.",
      titleBottom: "Nweta ego n'ime sekọnd.",
      lead: "Ndị na-ama aka na-akpọchi ego nrite CKB na Fiber. Merie ha na chess, Ayo ma ọ bụ draft, ọ ghọọ nke gị ozugbo egwu ahụ gwụrụ.",
      playInBrowser: "Gwuo na brauza",
      builtOnCkb: "E wuru ya na CKB",
      paidOverFiber: "A na-akwụ site na Fiber Network",
      testnetFree: "Testnet · egwu n'efu",
    },

    board: {
      placeholder: "Bọọdụ chess n'ọnọdụ mmalite",
      white: "Ọcha",
      black: "Ojii",
      checkmate: (winner: string) => `Checkmate. ${winner} emeriela`,
      stalemate: "Stalemate",
      draw: "Nhata",
      newGameSoon: "Egwu ọhụrụ ga-amalite n'oge na-adịghị anya",
      check: "Check!",
      liveGame: "Egwu na-aga ugbu a",
      tapToTakeOver: "Pịa otu mkpụrụ ka i weghara",
      youArePlaying: (side: string) => `Ị na-egwu ${side}`,
      youAreInCheck: "Ị nọ na check",
      yourMove: "Ije gị",
      thinking: "Na-eche echiche…",
    },

    how: {
      eyebrow: "Otu o si arụ ọrụ",
      title: "Ego nrite, ọ bụghị nzọ.",
      lead: "Naanị onye na-ama aka na-etinye CKB. Onye nabatara anaghị etinye ihe ọ bụla n'ihe ize ndụ, ya mere ịma aka ọ bụla bụ onyinye nye onye ọ bụla maara egwu nke ọma iji were ya.",
      steps: [
        {
          title: "Kpọchie ego nrite",
          body: "Họrọ egwu na ego nrite, zipụ njikọ ahụ na WhatsApp ma ọ bụ tinye ya maka onye ọ bụla. Mgbe ha nabatara, a na-akpọchi CKB gị na Fiber tupu ije mbụ.",
        },
        {
          title: "Gwuo ya",
          body: "Egwu dị ndụ nwere ezigbo elekere. Onye ikpe na-enyocha ije ọ bụla, ya mere ọ dịghị onye ga-eji aghụghọ merie.",
        },
        {
          title: "Ọ na-agwụ n'ime sekọnd",
          body: "Ha merie: ego nrite bụ nke ha, a kwụọ ya site na Fiber n'ime ihe na-erughị otu sekọnd. Ị merie ma ọ bụ ọ bụrụ nhata: a hapụ mkpọchi ahụ, ọ dịghị mgbe ọ hapụrụ akpa ego gị.",
        },
      ],
    },

    games: {
      eyebrow: "Egwuregwu ndị ahụ",
      title: "Egwuregwu iri. Ọ dịịrị gị.",
      lead: "Site na Ayo, egwu ịkụ mkpụrụ a na-egwu n'ala Yoruba niile, ruo na chess blitz nkeji ise.",
      tier: {
        headline: "Nke ochie",
        quick: "Ọsọ ọsọ",
        luck: "Ihu ọma",
      },
      bounty: "Ego nrite",
    },

    fair: {
      eyebrow: "Ziri ezi site n'isi",
      title: "E wuru ya ka ego ghara ịbụ ihe obi abụọ.",
      principles: [
        {
          title: "Ọ dịghị onye na-ejide ego ahụ",
          body: "A na-akpọchi ego nrite gị n'ime hold invoice nke Fiber. Onye ikpe na-ejide naanị ihe nzuzo na-atọghe ya, nke e zoro ezo (encrypted). Ọ bụrụ na ihe ọ bụla emebie, oge mkpọchi ahụ ga-agwụ, CKB ahụ alọta.",
        },
        {
          title: "Nka na-ekpebi",
          body: "A na-ekwe ka ego nrite dịrị naanị n'egwu nka. Ludo bụ ihu ọma, ya mere ọ bụ naanị egwu n'efu. Sava na-enyocha ije ọ bụla ma na-achịkwa elekere ọ bụla.",
        },
        {
          title: "Hapụ egwu, e merie gị",
          body: "Pụọ ruo sekọnd 60, i tụfuo egwu ahụ, ya mere ọ dịghị onye ga-agbanahụ mmeri site n'imechi app. Onye ọ bụla abịaghị? E kagbuo egwu ahụ, ego nrite ahụ alọta.",
        },
        {
          title: "Eziokwu n'ihu",
          body: "BeatMe na-arụ ọrụ na CKB testnet. Ọ bụ anyị na-ejide akpa ego egwuregwu gị, ya bụ custodial, anyị na-ekwukwa ya. Ị ga-agbarịrị afọ 18 ma ọ bụ karịa iji gwuo maka ego nrite.",
        },
      ],
    },

    install: {
      eyebrow: "Nweta app ahụ",
      title: "Tinye ya na ihuenyo mbụ gị.",
      lead: "Enweghị ụlọ ahịa app, enweghị nbudata buru ibu. Wụnye BeatMe ozugbo site na brauza gị: ọ na-emeghe n'ihuenyo zuru ezu, na-ebu ozugbo ma na-anọ n'okpuru otu megabaịtị, ọbụlagodi na njikọ dị nwayọ.",
    },

    installButton: {
      openBeatMe: "Mepee BeatMe",
      install: "Wụnye app ahụ",
      ios: {
        step1Before: "Pịa",
        share: "Share",
        step1After: "na toolbar Safari.",
        step2Before: "Họrọ",
        addToHome: "Add to Home Screen",
        step2After: ".",
        step3: "Mepee BeatMe site na ihuenyo mbụ gị: ọ na-arụ n'ihuenyo zuru ezu, dị ka app.",
      },
      other: {
        before: "Mepee menu brauza gị ma họrọ",
        installApp: "Install app",
        or: "ma ọ bụ",
        addToHome: "Add to Home screen",
        after: ". Chrome, Edge na Samsung Internet na-akwado ya.",
      },
    },

    faq: {
      eyebrow: "Ajụjụ",
      title: "Ihe ọ dị mma ịmara.",
      items: [
        {
          q: "Nke a ọ bụ ịgba nzọ?",
          a: "Mba. Naanị onye na-ama aka na-etinye CKB, dị ka ego nrite maka onye ọ bụla nwere ike imeri ya. Onye nabatara anaghị etinye ihe ọ bụla n'ihe ize ndụ. A na-ekwe ka ego nrite dịrị naanị n'egwu nka; Ludo, egwu ihu ọma, bụ naanị egwu n'efu.",
        },
        {
          q: "Gịnị bụ Fiber Network?",
          a: "Fiber bụ netwọk ịkwụ ụgwọ e wuru na CKB, ọ dịtụ ka Lightning maka Bitcoin. Ịkwụ ụgwọ na-agwụ n'ime ihe na-erughị otu sekọnd, ọ fọrọ nke nta ka ọ ghara ịkwụ ihe ọ bụla, nke a mere e ji akwụ ego nrite ozugbo egwu gwụrụ.",
        },
        {
          q: "Ebee ka CKB m dị mgbe anyị na-egwu?",
          a: "N'ime hold invoice nke Fiber: a kpọchiri ụgwọ onye na-ama aka ka ọ na-aga n'aka onye mmegide. Onye ikpe BeatMe na-ejide naanị ihe nzuzo e zoro ezo nke na-emezu ya. Mmeri na-emezu ụgwọ ahụ; ihe ọ bụla ọzọ na-akagbu ya, CKB ahụ alaghachi.",
        },
        {
          q: "Ọ̀ dị m mkpa akpa ego crypto?",
          a: "Banye site na JoyID, akpa ego passkey nke na-eji mkpịsị aka ma ọ bụ ihu gị emeghe ekwentị gị: enweghị seed phrase, enweghị extension. BeatMe na-enye gị akpa ego egwuregwu anyị na-ejide, ị nwekwara ike iwepụ ego gaa n'adreesị nke gị mgbe ọ bụla.",
        },
        {
          q: "Ọ bụ ezigbo ego?",
          a: "Ọ bụbeghị. BeatMe na-arụ ọrụ na CKB testnet, ya mere CKB ahụ enweghị uru. Nara CKB nnwale n'efu n'ime app ma gwuo ka ọ sọrọ gị.",
        },
      ],
    },

    footer: {
      tagline:
        "Maa onye ọ bụla aka n'egwuregwu anyị ji too, ya na ego nrite CKB a na-akwụ site na Fiber ozugbo i meriri.",
      product: {
        title: "Ngwaahịa",
        openApp: "Mepee app ahụ",
        how: "Otu o si arụ ọrụ",
        games: "Egwuregwu ndị ahụ",
        fair: "Egwu ziri ezi",
      },
      learn: {
        title: "Mụta",
        fiber: "Fiber Network",
        nervos: "Nervos CKB",
        joyid: "JoyID",
      },
      project: {
        title: "Ọrụ",
        source: "Koodu isi",
        explorer: "Testnet explorer",
      },
      copyright: "© 2026 BeatMe. Naanị testnet: CKB nnwale enweghị uru.",
      hackathon: "E wuru ya maka hackathon Fiber Network “Show Me the Use Case”.",
    },

    notFound: {
      title: "Square a tọgbọ chakoo.",
      body: "Ibe ị na-achọ adịghị ebe a.",
      back: "Laghachi na BeatMe",
    },
  },

  shell: {
    signIn: {
      title: "Gwuo maka CKB.",
      intro:
        "Banye site n'akpa ego gị. Ịbinye aka na-egosi naanị na ọ bụ nke gị: ọ naghị efu ihe ọ bụla, ọ naghị ezipụ ihe ọ bụla.",
      joyId: "Gaa n'ihu na JoyID",
      testWallet: "Jiri akpa ego nnwale",
      cancelled: "A kagbuola ịbanye.",
      joyIdHint: "bụ akpa ego passkey: enweghị seed phrase, ọ na-adị njikere n'ime sekọnd.",
      testWalletName: "Akpa ego nnwale",
      testWalletHint:
        "na-emepụta igodo nọ naanị na brauza a. Jiri ya nwalee BeatMe, ma ọ bụ gwuo akaụntụ nke abụọ na brauza ọzọ.",
      testnet: "Testnet",
      whatIs: "Gịnị bụ BeatMe?",
    },
    ageGate: {
      eyebrow: "Otu ihe ọzọ",
      title: "Tupu ị malite egwu",
      points: [
        "BeatMe na-arụ ọrụ na CKB testnet. CKB nnwale enweghị ezigbo uru.",
        "Ọ bụ BeatMe na-ejide akpa ego egwuregwu gị, ya bụ custodial.",
        "Ego nrite bụ naanị maka egwu nka. Onye nabatara ego nrite anaghị etinye ihe ọ bụla n'ihe ize ndụ.",
      ],
      confirm: "Agbaala m afọ 18 ma ọ bụ karịa, aghọtakwara m ihe ndị dị n'elu.",
      continue: "Gaa n'ihu",
    },
    tabs: {
      label: "Taabụ",
      games: "Egwuregwu",
      wallet: "Akpa ego",
      profile: "Profaịlụ",
    },
    titles: {
      games: "Egwuregwu",
      wallet: "Akpa ego",
      profile: "Profaịlụ",
      challenge: "Ịma aka",
      game: "Egwu",
    },
    pageMissing: "Ibe ahụ adịghị.",
  },

  games: {
    tab: {
      title: "Gwuo",
      intro: "Họrọ egwu, tinye ego nrite, zipụ njikọ.",
      yourGames: "Egwu gị",
      challengeSomeone: "Maa onye aka",
      openBounties: "Ego nrite meghere emeghe",
      recent: "Nke ọhụrụ",
      bountyBadge: "Ego nrite",
      noOpenTitle: "Enweghị ego nrite meghere ugbu a",
      noOpenBody: "Tinye otu na “Onye ọ bụla”, ọ ga-apụta ebe a.",
    },

    row: {
      versus: (name: string) => `vs ${name}`,
      waiting: "Na-eche onye mmegide",
      from: (name: string) => `site n'aka ${name}`,
    },

    create: {
      title: (game: string) => `Ịma aka: ${game}`,
      bounty: "Ego nrite",
      luckOnly: (game: string) => `${game} bụ egwu ihu ọma, ya mere ọ bụ naanị egwu n'efu.`,
      amountLabel: "Ego nrite na CKB",
      onlyYou:
        "Naanị gị na-etinye CKB. Ọ bụrụ na onye mmegide gị emerie, ọ bụ nke ha; ma ọ bụghị ya, ọ ga-alaghachikwute gị.",
      limitNow: (amount: string) => `Oke gị ugbu a: ${amount} CKB.`,
      timeEach: "Oge onye ọ bụla",
      custom: "Nke gị",
      minutes: "Nkeji",
      increment: "+ sekọnd n'ije ọ bụla",
      clockSummary: (clock: string) => `Onye egwu ọ bụla nwetara ${clock}. Oge gị gwụ, e merie gị.`,
      clockLimits: (minMinutes: number, maxMinutes: number, maxIncrementSeconds: number) =>
        `Họrọ nkeji ${minMinutes} ruo ${maxMinutes}, gbakwunye sekọnd 0 ruo ${maxIncrementSeconds} n'ije ọ bụla.`,
      whoCanPlay: "Onye nwere ike igwu",
      modeFriend: "Enyi",
      modeFriendHint: "Kesaa njikọ nzuzo",
      modeOpen: "Onye ọ bụla",
      modeOpenHint: "Tinye ya na bọọdụ ọha",
      createFree: "Mepụta egwu n'efu",
      post: (amount: string) => `Tinye ego nrite ${amount} CKB`,
      problems: {
        range: "Họrọ n'etiti 1 na 1,000 CKB.",
        cap: (amount: string) =>
          `Akaụntụ ọhụrụ nwere ike itinye ruo ${amount} CKB. Oke gị ga-arị elu ka akaụntụ gị na-etolite.`,
        balance: (amount: string) => `Ị nwere ${amount} CKB. Nara CKB nnwale n'akpa ego gị.`,
        format: "Tinye ọnụ ego dị ka 10 ma ọ bụ 2.5.",
      },
    },

    bounty: {
      back: "← Egwuregwu",
      yours: "Ịma aka gị",
      fromBefore: "Ịma aka site n'aka ",
      fromAfter: "",
      waiting: "Na-eche onye mmegide…",
      cancel: "Kagbuo ịma aka",
      winBefore: "Merie, a ga-akwụ gị ego nrite ",
      winAfter: " site na Fiber n'ime sekọnd.",
      noRisk: "Ị naghị etinye ihe ọ bụla n'ihe ize ndụ: naanị onye na-ama aka tinyere CKB.",
      clockRule: (clock: string) =>
        `${clock} maka onye ọ bụla n'elekere. Ọ bụrụ na ị pụọ ruo sekọnd 60, e merie gị.`,
      acceptFree: "Nabata ma gwuo",
      accept: (amount: string) => `Nabata, gwuo maka ${amount} CKB`,
      viewGame: "Lee egwu ahụ",
      goToGame: "Gaa n'egwu ahụ",
      cancelled: "A kagbuola ịma aka a ma ọ bụ oge ya agafeela. Ọ dịghị CKB a kwagara.",
      lockFailed:
        "Enweghị ike ịkpọchi ego nrite ahụ, ya mere ewereghị ihe ọ bụla. Nwaa ịma aka ọhụrụ.",
      lockSteps: [
        "Na-anabata ịma aka ahụ",
        "Na-emepụta hold invoice",
        "Na-akpọchi ego nrite na Fiber",
      ],
    },

    share: {
      hint: "Zipụ njikọ a. Onye mbụ nabatara ga-eso gị egwu.",
      copy: "Detuo njikọ",
      copied: "E detuola",
      more: "Ndị ọzọ…",
      textFree: (game: string) => `Bịa gwuo ${game} megide m na BeatMe`,
      textBounty: (game: string, amount: string) =>
        `Merie m na ${game}, nweta ${amount} CKB na BeatMe`,
    },

    receipt: {
      title: "Rịsịt Fiber",
      heldBy: "Ọ dịghị onye jidere ya",
      intro:
        "E kpọchiri ego nrite ahụ n'ime hold invoice nke Fiber, ọ dịghị mgbe e zigara ya BeatMe. Naanị preimage nzuzo ahụ ka e ji akwụ ya, netwọk ahụ na-enyochakwa na hash SHA-256 ya bụ payment hash.",
      elapsed: (seconds: string) => `+${seconds} s`,
      paymentHash: "Payment hash",
      preimage: "Preimage (a na-egosi ya mgbe egwu gwụchara)",
      copy: "Detuo",
      copied: "e detuola",
      verify: "Nyochaa ya na brauza a",
      matches: "✓ sha256(preimage) dabara na payment hash",
      noMatch: "✗ Preimage ahụ adabaghị",
      secret: "Preimage ahụ na-anọ na nzuzo ruo mgbe egwu gwụrụ: ọ bụ igodo nke ego a kpọchiri.",
      steps: {
        invoice: "E mepụtara hold invoice na node onye mmegide",
        send: "Node onye na-ama aka kwụrụ invoice ahụ",
        received: "E jidere ego n'ime channel: ego nrite akpọchiela",
        payerSuccess: "Ịkwụ ụgwọ onye na-ama aka agwụla",
        payerFailed: "Ego alaghachila na channel onye na-ama aka",
        settled: "Onye ikpe kpughere preimage: a kwụrụ onye mmegide",
        cancelled: "A kagbuola hold invoice: a kwụghị ihe ọ bụla",
      },
    },
  },

  play: {
    backToGamesLink: "← Egwuregwu",
    reconnecting: "Na-ejikọ ọzọ…",
    opponentLeft: (seconds: number) =>
      `Onye mmegide gị apụọla. Ọ ga-atụfu egwu n'ime sekọnd ${seconds} ma ọ bụrụ na ọ laghachighị.`,
    waitingForPlayers: "Na-eche ka ndị egwu abụọ banye…",
    drawDeclined: "A jụrụ nhata.",

    player: {
      you: "Gị",
      away: "apụọla",
      movesFirst: "Na-ebu ụzọ",
      second: "Nke abụọ",
    },

    yourMove: "Ije gị",
    opponentsMove: "Ije onye mmegide",
    acceptDraw: "Nabata nhata",
    declineDraw: "Jụ",
    drawOffered: "A rịọrọ nhata",
    offerDraw: "Rịọ nhata",
    confirmResign: "Kwado ịkwụsị",
    resign: "Kwụsị",

    report: {
      reported: "E zigala mkpesa. Anyị ga-enyocha egwu a; ọ na-aga n'ihu ruo mgbe ọ gwụrụ.",
      confirmPrompt: "Kpesa onye egwu a ka e nyochaa? Egwu ahụ na-aga n'ihu.",
      confirm: "Kpesa aghụghọ",
      keepPlaying: "Gaa n'ihu na-egwu",
      reportPlayer: "Kpesa onye egwu a",
    },

    result: {
      seeReceipt: "Lee rịsịt Fiber ma nyochaa ya →",
      rematch: "Gwuo ọzọ",
      backToGames: "Laghachi n'egwuregwu",
    },

    payment: {
      freePlay: "Egwu n'efu: ọ dịghị CKB a kwagara.",
      paidToYou: (amount: string) => `A kwụọla ${amount} CKB n'akpa ego gị site na Fiber.`,
      paidToOpponent: (amount: string) => `A kwụọla onye mmegide gị ${amount} CKB.`,
      lockReleased: (amount: string) =>
        `A hapụla mkpọchi ${amount} CKB gị. Ọ dịghị mgbe ọ hapụrụ akpa ego gị.`,
      releasedToChallenger: "E weghachiri ego nrite ahụ nye onye na-ama aka.",
      settling: "Na-akwụ ụgwọ na Fiber…",
    },

    outcome: {
      gameVoid: "Egwu akagbuola",
      void: {
        flagged: "A kara egwu ahụ akara maka nyocha.",
        reported: "E kpesara egwu ahụ.",
        server_error: "Nsogbu sava kwụsịrị egwu ahụ.",
        no_show: "Egwu ahụ amaliteghị: otu onye egwu abataghị.",
      },
      draw: "Nhata",
      agreedDraw: "Ndị egwu abụọ kwekọrịtara.",
      youWon: "I meriri",
      youLost: "E meriri gị",
      seatWins: (seat: number) => `Oche ${seat} meriri`,
      won: "mmeri",
      resign: "ịkwụsị",
      timeout: "oge gwụrụ",
      abandon: "otu onye egwu hapụrụ egwu ahụ",
    },

    outcomeDetails: {
      checkmate: "checkmate",
      stalemate: "stalemate",
      "insufficient material": "mkpụrụ ezughị",
      "threefold repetition": "otu ọnọdụ ugboro atọ",
      "fifty-move rule": "iwu ije iri ise",
      "four in a row": "anọ n'ahịrị",
      "board full": "bọọdụ ejupụtala",
      "whole fleet sunk": "ụgbọ niile emikpuola",
      "captured more than half": "riri karịa ọkara",
      "no move left, remaining seeds counted": "enweghị ije fọdụrụ, a gụrụ mkpụrụ fọdụrụ",
      "all tokens home": "mkpụrụ niile alọtala ụlọ",
      "no open boards": "enweghị bọọdụ meghere",
      "three boards in a row": "bọọdụ atọ n'ahịrị",
      "40 moves each without a capture or a man moving":
        "ije 40 onye ọ bụla, na-enweghị iri ma ọ bụ mkpụrụ nkịtị ịga",
      "all pieces captured": "e riela mkpụrụ niile",
      "no moves left": "enweghị ije fọdụrụ",
      "time limit reached": "oge agwụla",
    },

    outcomeCounts: {
      discsTo: (winner: number, loser: number) => `diski ${winner} na ${loser}`,
      discsEach: (count: number) => `diski ${count} onye ọ bụla`,
      boxesTo: (winner: number, loser: number) => `igbe ${winner} na ${loser}`,
      boxesEach: (count: number) => `igbe ${count} onye ọ bụla`,
      score: (winner: number, loser: number) => `${winner}-${loser}`,
      roundsScore: (rounds: number, winner: number, loser: number) =>
        `agba ${rounds}, ${winner}-${loser}`,
      movesWithoutCapture: (moves: number) => `ije ${moves} na-enweghị iri`,
    },

    boards: {
      chess: {
        square: (square: string, piece: string | null, moveHere: boolean) =>
          `${square}${piece ? ` ${piece}` : ""}${moveHere ? ", gaa ebe a" : ""}`,
        cancelPromotion: "Kagbuo nkwalite",
        promoteTo: {
          q: "Mee ya queen",
          n: "Mee ya knight",
          r: "Mee ya rook",
          b: "Mee ya bishop",
        },
      },
      draughts: {
        square: (square: number, moveHere: boolean) =>
          `igbe ${square}${moveHere ? ", gaa ebe a" : ""}`,
      },
      ayo: {
        pit: (seeds: number) => `olulu nwere mkpụrụ ${seeds}`,
        opponentCaptured: (count: number) => `Onye mmegide riri: ${count}`,
        youCaptured: (count: number) => `I riri: ${count}`,
        grandSlam: "Grand slam: a gaghị eri",
      },
      connectFour: {
        column: (column: number) => `kọlụm ${column}`,
      },
      rps: {
        choices: { rock: "nkume", paper: "akwụkwọ", scissors: "mkpa" },
        youChose: (choice: string) => `I họrọ ${choice}.`,
        chooseMove: "Họrọ ije gị.",
        opponentChosen: "Onye mmegide gị ahọrọla.",
        waitingForOpponent: "Na-eche onye mmegide gị.",
        round: (round: number) => `Agba ${round}`,
        versus: (mine: string, theirs: string) => `${mine} vs ${theirs}`,
        tie: "nhata",
        youWon: "i meriri",
        theyWon: "ha meriri",
      },
      battleship: {
        fleetPlaced: "Ụgbọ gị adịla n'ọnọdụ. Na-eche onye mmegide gị…",
        placeFleet: "Dozie ụgbọ gị. Gwakọọ ruo mgbe ọ masịrị gị, wee kwado.",
        shuffle: "Gwakọọ",
        confirmFleet: "Kwado ụgbọ",
        enemyWaters: "Mmiri onye iro",
        fire: "· gbaa!",
        yourFleet: "Ụgbọ gị",
      },
      ludo: {
        yard: "Ogige",
        home: "Ụlọ",
        pickToken: "Ị tụrụ: họrọ mkpụrụ",
        noMove: "Enweghị ije na ntụ a",
        opponentsRoll: "Ntụ onye mmegide",
        yourTokens: "Mkpụrụ gị",
        opponent: "Onye mmegide",
      },
    },
  },

  wallet: {
    balance: {
      available: "Ego dị",
      hostedBadge: "Anyị na-ejide · Testnet",
      lockedBefore: "+ ",
      lockedAfter: " a kpọchiri n'ego nrite",
      claimTestCkb: "Nara CKB nnwale",
      deposit: "Tinye ego",
      withdraw: "Wepụ ego",
      faucetSuccess: "A gbakwunyela 100 CKB nnwale site na Fiber.",
    },

    history: {
      title: "Ihe mere",
      emptyTitle: "Ọ dịbeghị ihe",
      emptyBody: "Nara CKB nnwale ka ị malite.",
      explorer: "explorer",
      amount: (sign: string, amount: string) => `${sign}${amount} CKB`,
      kinds: {
        faucet: "A nara CKB nnwale",
        deposit: "Ntinye ego",
        withdraw: "E wepụrụ",
        bounty_locked: "E kpọchiri ego nrite",
        bounty_released: "A hapụrụ ego nrite",
        bounty_paid_out: "A kwụrụ onye mmegide ego nrite",
        bounty_won: "I meriri ego nrite",
      },
      statuses: {
        pending: "na-eche",
        succeeded: "gara nke ọma",
        failed: "dara",
      },
    },

    account: {
      signedInBefore: "Ị banyere dị ka ",
      signedInAfter: "",
      custodialNote:
        "Ọ bụ BeatMe na-ejide akpa ego egwuregwu gị na CKB testnet, ya bụ custodial. Wepụ ego gaa n'akpa ego nke gị mgbe ọ bụla.",
      signOut: "Pụọ",
    },

    withdraw: {
      title: "Wepụ ego gaa n'akpa ego gị",
      intro: (minimum: string) =>
        `CKB na-aga n'adreesị i ji banye, on-chain. Opekata mpe ${minimum} CKB.`,
      amountLabel: "Ọnụ ego na CKB",
      amountPlaceholder: "0",
      unit: "CKB",
      useAll: (amount: string) => `Jiri ${amount} CKB niile`,
      tooSmall: (minimum: string) => `Ego kacha nta i nwere ike iwepụ bụ ${minimum} CKB.`,
      tooLarge: (available: string) => `Ị nwere ${available} CKB dị.`,
      submit: "Wepụ ego",
    },

    deposit: {
      title: "Tinye CKB",
      intro:
        "Zipụ CKB testnet n'adreesị ntinye ego nke gị. A na-etinye ya n'akpa ego egwuregwu gị n'ime otu nkeji ọ rutere.",
      qrLabel: "QR koodu nke adreesị ntinye ego gị",
      addressLabel: "Adreesị ntinye ego gị",
      copy: "Detuo adreesị",
      copied: "E detuola",
      steps: {
        copy: "Detuo adreesị ntinye ego gị.",
        faucetBefore: "Mepee ",
        faucetLink: "CKB testnet faucet",
        faucetAfter: ", tinye adreesị ahụ, wee nara.",
        comeBack: "Laghachi ebe a: anyị na-enyocha ya kwa sekọnd ole na ole.",
      },
      pendingBadge: "Na-eche",
      pendingNote: (amount: string) =>
        `${amount} CKB abatala mana ọ dababeghị n'akpa ego egwuregwu gị. A ga-etinye ya onwe ya ozugbo ohere dị.`,
      watching: "Na-ele anya maka ntinye ego",
    },
  },

  profile: {
    memberSince: (date: string) => `Na-egwu kemgbe ${date}`,
    copyAddress: "Detuo adreesị",
    copied: "E detuola",
    edit: "Dezie aha",
    nameLabel: "Aha ngosi",
    nameHint: "Mkpụrụ akwụkwọ ma ọ bụ nọmba 2 ruo 24. Ndị egwu ndị ọzọ na-ahụ aha a.",
    save: "Chekwaa",
    cancel: "Kagbuo",
    saved: "Echekwala aha",
    record: {
      title: "Ndekọ gị",
      played: "Egwuru",
      won: "Meriri",
      lost: "Tụfuru",
      drawn: "Nhata",
      winRate: "Ọnụọgụ mmeri",
      earned: "Ihe enwetara na Fiber",
      none: "Gwuo egwu mbụ gị, ndekọ gị ga-apụta ebe a.",
    },
    settings: {
      title: "Ntọala",
      language: "Asụsụ",
      languageHint: "BeatMe n'asụsụ i ji eche echiche. Iwu egwu ka bụ otu.",
      account: "Akaụntụ",
      network: "Netwọk",
      networkValue: "CKB testnet",
      signOut: "Pụọ",
      signOutHint: "Igodo akpa ego nnwale na-anọ na brauza a, ya mere ị nwere ike ịbanye ọzọ.",
    },
  },
  phone,
};
