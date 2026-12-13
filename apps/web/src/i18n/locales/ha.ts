/** Hausa. Keys and function signatures mirror ../en (TypeScript checks it). */
import type { Messages } from "../en/index.js";
// Phone mode is new: English until its translation lands.
import { phone } from "../en/phone.js";

export const ha: Messages = {
  common: {
    close: "Rufe",
    freePlay: "Wasa kyauta",
    somethingWrong: "An samu matsala.",
    offline: "Da alama ba ka da intanet. Duba haɗinka ka sake gwadawa.",
    language: "Harshe",
    clock: (minutes: number | null, seconds: number | null, increment: number) =>
      `${minutes !== null ? `minti ${minutes}` : `daƙ. ${seconds}`}${increment > 0 ? ` + daƙ. ${increment}` : ""}`,

    status: {
      posted: "Ana jira",
      accepted: "An amince",
      locking: "Ana kullewa",
      locked: "An kulle",
      in_game: "Ana wasa",
      paid: "An biya",
      released: "An saki",
      finished: "An gama",
      lock_failed: "Kullewa ta gaza",
      cancelled: "An soke",
    },

    errors: {
      unauthorized: "Don Allah ka sake shiga.",
      forbidden: "Ba za ka iya yin haka ba.",
      not_found: "Wannan babu shi yanzu.",
      validation: "",
      conflict: "",
      rate_limited: "",
      age_not_confirmed: "Don Allah ka tabbatar shekarunka 18 ko fiye tukuna.",
      wallet_unavailable: "Duk walat ɗin wasa suna aiki yanzu. Sake gwadawa nan da ƴan mintoci.",
      insufficient_balance: "",
      bounty_unavailable: "Wani ya riga ya karɓi wannan tukuicin, ko kuma ba a buɗe yake ba yanzu.",
      bounty_too_large: "",
      too_many_open_bounties: "",
      too_many_reports: "Ka aika rahotanni da yawa. Sake gwadawa an jima.",
      lock_failed: "Ba a iya kulle tukuicin ba. Ba a ɗauki komai daga kowa ba.",
      fiber_unavailable: "Ba a iya samun Fiber yanzu. Sake gwadawa nan da minti ɗaya.",
      internal: "An samu matsala daga ɓangarenmu. Sake gwadawa.",
    },

    games: {
      chess: { name: "Chess", tagline: "Na gargajiya. Yi checkmate ka ci." },
      checkers: { name: "Draft", tagline: "Tsallake, kama, zama sarki. Kamawa dole ce." },
      ayo: { name: "Ayo", tagline: "Shuka iri, kama sama da rabi." },
      "connect-four": { name: "Connect Four", tagline: "Jefa faifai. Huɗu a jere ya ci." },
      "ultimate-tic-tac-toe": {
        name: "Ultimate Tic-Tac-Toe",
        tagline: "Allo tara. Motsinka ke zaɓar nasu.",
      },
      "dots-and-boxes": { name: "Dots and Boxes", tagline: "Rufe akwati, sake motsawa." },
      reversi: { name: "Reversi", tagline: "Kewaye ka juya. Mafi yawan faifai ya ci." },
      "rock-paper-scissors": {
        name: "Dutse-Takarda-Almakashi",
        tagline: "Mafi rinjaye a zagaye 5. Gane dabararsa.",
      },
      battleship: { name: "Battleship", tagline: "Ɓoye jiragen ruwanka. Nutsar da nasu." },
      ludo: { name: "Ludo", tagline: "Tsere zuwa gida. Wasa kyauta kaɗai." },
    },
  },

  landing: {
    nav: {
      label: "Babban menu",
      home: "Shafin farko na BeatMe",
      links: {
        how: "Yadda yake aiki",
        games: "Wasanni",
        fair: "Adalci",
        faq: "Tambayoyi",
      },
      openApp: "Buɗe manhaja",
      menu: "Menu",
      closeMenu: "Rufe menu",
    },

    hero: {
      titleTop: "Doke ni.",
      titleBottom: "Karɓi kuɗi cikin daƙiƙoƙi.",
      lead: "Masu ƙalubale suna kulle tukuicin CKB a kan Fiber. Doke su a chess, Ayo ko draft, kuma naka ne da zarar wasan ya ƙare.",
      playInBrowser: "Yi wasa a burauza",
      builtOnCkb: "An gina a kan CKB",
      paidOverFiber: "Ana biya ta Fiber Network",
      testnetFree: "Testnet · wasa kyauta",
    },

    board: {
      placeholder: "Allon chess a matsayin farawa",
      white: "Fari",
      black: "Baƙi",
      checkmate: (winner: string) => `Checkmate. ${winner} ya ci`,
      stalemate: "Stalemate",
      draw: "Canjaras",
      newGameSoon: "Sabon wasa zai fara nan ba da jimawa ba",
      check: "Check!",
      liveGame: "Wasa kai tsaye",
      tapToTakeOver: "Taɓa yanki ka karɓi wasan",
      youArePlaying: (side: string) => `Kai ne ${side}`,
      youAreInCheck: "An yi maka check",
      yourMove: "Lokacinka ne",
      thinking: "Yana tunani…",
    },

    how: {
      eyebrow: "Yadda yake aiki",
      title: "Tukuici, ba caca ba.",
      lead: "Mai ƙalubale ne kaɗai ke saka CKB. Wanda ya amince ba ya hasarar komai, don haka kowane ƙalubale kyauta ce ga duk wanda ya isa ya ci shi.",
      steps: [
        {
          title: "Kulle tukuici",
          body: "Zaɓi wasa da tukuici, sai ka tura link ɗin a WhatsApp ko ka saka shi don kowa. Idan an amince, za a kulle CKB ɗinka a kan Fiber kafin motsi na farko.",
        },
        {
          title: "Buga wasan",
          body: "Wasanni kai tsaye da agogo na gaske. Alƙali yana duba kowane motsi, don haka babu wanda zai ci nasara ta hanyar maguɗi.",
        },
        {
          title: "An gama cikin daƙiƙoƙi",
          body: "Idan suka ci: tukuicin nasu ne, ana biya ta Fiber cikin ƙasa da daƙiƙa ɗaya. Idan ka ci ko aka yi canjaras: an saki kullen, kuma bai taɓa barin walat ɗinka ba.",
        },
      ],
    },

    games: {
      eyebrow: "Wasannin",
      title: "Wasanni goma. Zaɓinka.",
      lead: "Daga Ayo, wasan shuka da ake bugawa a faɗin ƙasar Yarbawa, zuwa blitz na chess na minti biyar.",
      tier: {
        headline: "Na gargajiya",
        quick: "Mai sauri",
        luck: "Sa'a",
      },
      bounty: "Tukuici",
    },

    fair: {
      eyebrow: "Adalci tun daga tushe",
      title: "An gina shi yadda kuɗin ba zai taɓa zama abin shakka ba.",
      principles: [
        {
          title: "Babu mai riƙe da kuɗin",
          body: "Ana kulle tukuicinka a cikin hold invoice na Fiber. Alƙali yana riƙe da sirrin da ke sakin sa ne kawai, a ɓoye (encrypted). Idan wani abu ya lalace, kullen zai ƙare kuma CKB ɗin zai dawo gida.",
        },
        {
          title: "Gwaninta ke yanke hukunci",
          body: "Ana ba da tukuici ne kawai a wasannin gwaninta. Ludo wasan sa'a ne, don haka wasa kyauta ne kaɗai. Sabar tana duba kowane motsi kuma tana tafiyar da kowane agogo.",
        },
        {
          title: "Ka gudu, ka sha kaye",
          body: "Idan ka bar wasa na daƙiƙa 60, ka sha kaye, don haka babu wanda zai guje wa kaye ta rufe manhajar. Babu wanda ya zo? An soke wasan kuma tukuicin zai dawo.",
        },
        {
          title: "Gaskiya a fili",
          body: "BeatMe na aiki a kan CKB testnet. Mu ke riƙe da walat ɗin wasanka, don haka custodial ne, kuma mun faɗa a fili. Dole ne ka kai shekara 18 ko fiye kafin ka yi wasa don tukuici.",
        },
      ],
    },

    install: {
      eyebrow: "Samu manhajar",
      title: "Saka ta a allon gidan wayarka.",
      lead: "Babu app store, babu babban saukewa. Saka BeatMe kai tsaye daga burauzarka: tana buɗewa a cikakken allo, tana lodawa nan take kuma ba ta kai megabyte ɗaya ba, ko da intanet ɗinka a hankali yake.",
    },

    installButton: {
      openBeatMe: "Buɗe BeatMe",
      install: "Saka manhajar",
      ios: {
        step1Before: "Taɓa",
        share: "Share",
        step1After: "a sandar kayan aikin Safari.",
        step2Before: "Zaɓi",
        addToHome: "Add to Home Screen",
        step2After: ".",
        step3: "Buɗe BeatMe daga allon gidanka: tana aiki a cikakken allo, kamar manhaja.",
      },
      other: {
        before: "Buɗe menu na burauzarka ka zaɓi",
        installApp: "Install app",
        or: "ko",
        addToHome: "Add to Home screen",
        after: ". Chrome, Edge da Samsung Internet suna goyon bayan haka.",
      },
    },

    faq: {
      eyebrow: "Tambayoyi",
      title: "Abin da ya kamata ka sani.",
      items: [
        {
          q: "Wannan caca ne?",
          a: "A'a. Mai ƙalubale ne kaɗai ke saka CKB, a matsayin tukuici ga duk wanda zai iya doke shi. Wanda ya amince ba ya hasarar komai. Ana ba da tukuici ne kawai a wasannin gwaninta; Ludo, wasan sa'a, wasa kyauta ne kaɗai.",
        },
        {
          q: "Mene ne Fiber Network?",
          a: "Fiber hanyar biyan kuɗi ce da aka gina a kan CKB, kamar Lightning na Bitcoin. Biya na kammala cikin ƙasa da daƙiƙa ɗaya kusan babu kuɗin caji, shi ya sa ake iya biyan tukuici da zarar wasa ya ƙare.",
        },
        {
          q: "Ina CKB ɗina yake lokacin da muke wasa?",
          a: "A cikin hold invoice na Fiber: biyan mai ƙalubale yana kulle a hanyarsa zuwa ga abokin karawa. Alƙalin BeatMe yana riƙe da sirrin da aka ɓoye wanda ke kammala biyan kawai. Nasara tana kammala biyan; duk wani abu daban yana soke shi kuma CKB ɗin ya koma.",
        },
        {
          q: "Ina buƙatar walat na kirifto?",
          a: "Shiga da JoyID, walat na passkey da ke amfani da hoton yatsa ko fuskarka don buɗe wayarka: babu seed phrase, babu extension. BeatMe tana ba ka walat ɗin wasa da muke riƙe maka, kuma za ka iya cirewa zuwa adireshinka a kowane lokaci.",
        },
        {
          q: "Kuɗi na gaske ne?",
          a: "Ba tukuna ba. BeatMe na aiki a kan CKB testnet, don haka CKB ɗin ba shi da daraja. Karɓi test CKB kyauta a cikin manhajar ka yi wasa yadda kake so.",
        },
      ],
    },

    footer: {
      tagline:
        "Ƙalubalanci kowa a wasannin da muka taso muna bugawa, da tukuicin CKB da ake biya ta Fiber da zarar ka ci.",
      product: {
        title: "Manhaja",
        openApp: "Buɗe manhajar",
        how: "Yadda yake aiki",
        games: "Wasannin",
        fair: "Adalci",
      },
      learn: {
        title: "Koyo",
        fiber: "Fiber Network",
        nervos: "Nervos CKB",
        joyid: "JoyID",
      },
      project: {
        title: "Shiri",
        source: "Lambar tushe",
        explorer: "Explorer na testnet",
      },
      copyright: "© 2026 BeatMe. Testnet kawai: test CKB ba shi da daraja.",
      hackathon: "An gina don hackathon na Fiber Network “Show Me the Use Case”.",
    },

    notFound: {
      title: "Wannan gurbin fanko ne.",
      body: "Shafin da kake nema ba ya nan.",
      back: "Koma BeatMe",
    },
  },

  shell: {
    signIn: {
      title: "Yi wasa don CKB.",
      intro:
        "Shiga da walat ɗinka. Sa hannun kawai yana tabbatar da naka ne: ba ya cin kuɗi kuma ba ya aika komai.",
      joyId: "Ci gaba da JoyID",
      testWallet: "Yi amfani da walat na gwaji",
      cancelled: "An soke shiga.",
      joyIdHint: "walat ne na passkey: babu seed phrase, ana saita shi cikin daƙiƙoƙi.",
      testWalletName: "Walat na gwaji",
      testWalletHint:
        "yana ƙirƙirar maɓalli da ke zama a wannan burauzar kaɗai. Yi amfani da shi don gwada BeatMe, ko don buga asusu na biyu a wata burauzar.",
      testnet: "Testnet",
      whatIs: "Mene ne BeatMe?",
    },
    ageGate: {
      eyebrow: "Abu ɗaya kuma",
      title: "Kafin ka fara wasa",
      points: [
        "BeatMe na aiki a kan CKB testnet. Test CKB ba shi da daraja ta gaske.",
        "BeatMe ce ke riƙe da walat ɗin wasanka, don haka custodial ne.",
        "Tukuici na wasannin gwaninta ne kawai. Wanda ya amince da tukuici ba ya hasarar komai.",
      ],
      confirm: "Shekaruna 18 ko fiye, kuma na fahimci abubuwan da ke sama.",
      continue: "Ci gaba",
    },
    tabs: {
      label: "Shafuka",
      games: "Wasanni",
      wallet: "Walat",
      profile: "Bayanai",
    },
    titles: {
      games: "Wasanni",
      wallet: "Walat",
      profile: "Bayanai",
      challenge: "Ƙalubale",
      game: "Wasa",
    },
    pageMissing: "Wannan shafin babu shi.",
  },

  games: {
    tab: {
      title: "Wasa",
      intro: "Zaɓi wasa, saka tukuici, tura link.",
      yourGames: "Wasanninka",
      challengeSomeone: "Ƙalubalanci wani",
      openBounties: "Tukuici a buɗe",
      recent: "Na baya-bayan nan",
      bountyBadge: "Tukuici",
      noOpenTitle: "Babu tukuici a buɗe yanzu",
      noOpenBody: "Saka ɗaya da “Kowa” kuma zai bayyana a nan.",
    },

    row: {
      versus: (name: string) => `da ${name}`,
      waiting: "Ana jiran abokin karawa",
      from: (name: string) => `daga ${name}`,
    },

    create: {
      title: (game: string) => `Ƙalubale: ${game}`,
      bounty: "Tukuici",
      luckOnly: (game: string) => `${game} wasan sa'a ne, don haka wasa kyauta ne kaɗai.`,
      amountLabel: "Tukuici a CKB",
      onlyYou:
        "Kai kaɗai ke saka CKB. Idan abokin karawarka ya ci, nasa ne; idan ba haka ba, zai dawo maka.",
      limitNow: (amount: string) => `Iyakarka a yanzu: ${amount} CKB.`,
      timeEach: "Lokacin kowa",
      custom: "Na musamman",
      minutes: "Mintoci",
      increment: "+ daƙiƙoƙi a kowane motsi",
      clockSummary: (clock: string) =>
        `Kowane ɗan wasa yana da ${clock}. Idan lokacinka ya ƙare, ka sha kaye.`,
      clockLimits: (minMinutes: number, maxMinutes: number, maxIncrementSeconds: number) =>
        `Zaɓi minti ${minMinutes} zuwa ${maxMinutes}, da daƙiƙa 0 zuwa ${maxIncrementSeconds} a kowane motsi.`,
      whoCanPlay: "Wanda zai iya wasa",
      modeFriend: "Aboki",
      modeFriendHint: "Tura link na sirri",
      modeOpen: "Kowa",
      modeOpenHint: "Saka shi a allon jama'a",
      createFree: "Ƙirƙiri wasa kyauta",
      post: (amount: string) => `Saka tukuicin ${amount} CKB`,
      problems: {
        range: "Zaɓi tsakanin 1 zuwa 1,000 CKB.",
        cap: (amount: string) =>
          `Sabbin asusu za su iya saka har ${amount} CKB. Iyakarka tana ƙaruwa yayin da asusunka ke daɗewa.`,
        balance: (amount: string) => `Kana da ${amount} CKB. Karɓi test CKB a walat ɗinka.`,
        format: "Saka adadi kamar 10 ko 2.5.",
      },
    },

    bounty: {
      back: "← Wasanni",
      yours: "Ƙalubalenka",
      fromBefore: "Ƙalubale daga ",
      fromAfter: "",
      waiting: "Ana jiran abokin karawa…",
      cancel: "Soke ƙalubale",
      winBefore: "Ka ci, za a biya ka tukuicin ",
      winAfter: " ta Fiber cikin daƙiƙoƙi.",
      noRisk: "Ba ka hasarar komai: mai ƙalubale ne kaɗai ya saka CKB.",
      clockRule: (clock: string) =>
        `${clock} ga kowa a agogo. Barin wasa na daƙiƙa 60 yana nufin ka sha kaye.`,
      acceptFree: "Amince ka yi wasa",
      accept: (amount: string) => `Amince ka yi wasa don ${amount} CKB`,
      viewGame: "Duba wasan",
      goToGame: "Je zuwa wasan",
      cancelled: "An soke ƙalubalen ko lokacinsa ya ƙare. Babu CKB da ya motsa.",
      lockFailed: "Ba a iya kulle tukuicin ba, don haka ba a ɗauki komai ba. Gwada sabon ƙalubale.",
      lockSteps: [
        "Ana amincewa da ƙalubalen",
        "Ana ƙirƙirar hold invoice",
        "Ana kulle tukuicin a kan Fiber",
      ],
    },

    share: {
      hint: "Tura wannan link ɗin. Wanda ya fara amincewa zai yi wasa da kai.",
      copy: "Kwafi link",
      copied: "An kwafa",
      more: "Ƙari…",
      textFree: (game: string) => `Zo mu buga ${game} a BeatMe`,
      textBounty: (game: string, amount: string) =>
        `Doke ni a ${game} ka ci ${amount} CKB a BeatMe`,
    },

    receipt: {
      title: "Rasidin Fiber",
      heldBy: "Babu wanda ke riƙe da shi",
      intro:
        "An kulle tukuicin a cikin hold invoice na Fiber, ba a taɓa tura shi ga BeatMe ba. Ana iya biyan sa ne kawai da preimage na sirri, kuma network ɗin yana tabbatar cewa hash ɗinsa na SHA-256 shi ne payment hash.",
      elapsed: (seconds: string) => `+${seconds} daƙ.`,
      paymentHash: "Payment hash",
      preimage: "Preimage (ana bayyana shi bayan wasa)",
      copy: "Kwafi",
      copied: "an kwafa",
      verify: "Tabbatar a wannan burauzar",
      matches: "✓ sha256(preimage) ya yi daidai da payment hash",
      noMatch: "✗ Preimage bai yi daidai ba",
      secret: "Preimage yana zama sirri har sai wasan ya ƙare: shi ne mabuɗin kuɗin da aka kulle.",
      steps: {
        invoice: "An ƙirƙiri hold invoice a node na abokin karawa",
        send: "Node na mai ƙalubale ya biya invoice ɗin",
        received: "Kuɗi na riƙe a channel: an kulle tukuici",
        payerSuccess: "Biyan mai ƙalubale ya kammala",
        payerFailed: "Kuɗi sun koma channel na mai ƙalubale",
        settled: "Alƙali ya bayyana preimage: an biya abokin karawa",
        cancelled: "An soke hold invoice: ba a biya komai ba",
      },
    },
  },

  play: {
    backToGamesLink: "← Wasanni",
    reconnecting: "Ana sake haɗawa…",
    opponentLeft: (seconds: number) =>
      `Abokin karawarka ya fita. Zai sha kaye nan da daƙiƙa ${seconds} sai dai idan ya dawo.`,
    waitingForPlayers: "Ana jiran ƴan wasa biyu su shigo…",
    drawDeclined: "An ƙi canjaras.",

    player: {
      you: "Kai",
      away: "ba ya nan",
      movesFirst: "Mai farawa",
      second: "Na biyu",
    },

    yourMove: "Lokacinka ne",
    opponentsMove: "Lokacin abokin karawa",
    acceptDraw: "Amince da canjaras",
    declineDraw: "Ƙi",
    drawOffered: "An nemi canjaras",
    offerDraw: "Nemi canjaras",
    confirmResign: "Tabbatar da miƙa wuya",
    resign: "Miƙa wuya",

    report: {
      reported: "An kai rahoto. Za mu duba wannan wasan; zai ci gaba har ya ƙare.",
      confirmPrompt: "Kai rahoton wannan ɗan wasa don a duba? Wasan zai ci gaba.",
      confirm: "Kai rahoton maguɗi",
      keepPlaying: "Ci gaba da wasa",
      reportPlayer: "Kai rahoton ɗan wasan nan",
    },

    result: {
      seeReceipt: "Duba rasidin Fiber ka tabbatar →",
      rematch: "Sake karawa",
      backToGames: "Koma wasanni",
    },

    payment: {
      freePlay: "Wasa kyauta: babu CKB da ya motsa.",
      paidToYou: (amount: string) => `An biya ${amount} CKB zuwa walat ɗinka ta Fiber.`,
      paidToOpponent: (amount: string) => `An biya abokin karawarka ${amount} CKB.`,
      lockReleased: (amount: string) =>
        `An saki kullen ${amount} CKB ɗinka. Bai taɓa barin walat ɗinka ba.`,
      releasedToChallenger: "An mayar da tukuicin ga mai ƙalubale.",
      settling: "Ana kammalawa a kan Fiber…",
    },

    outcome: {
      gameVoid: "An soke wasan",
      void: {
        flagged: "An ware wasan don a duba shi.",
        reported: "An kai rahoton wasan.",
        server_error: "Matsalar sabar ta dakatar da wasan.",
        no_show: "Ba a fara wasan ba: wani ɗan wasa bai shigo ba.",
      },
      draw: "Canjaras",
      agreedDraw: "Ƴan wasan biyu sun amince.",
      youWon: "Ka ci",
      youLost: "Ka sha kaye",
      seatWins: (seat: number) => `Kujera ta ${seat} ta ci`,
      won: "nasara",
      resign: "miƙa wuya",
      timeout: "lokaci ya ƙare",
      abandon: "wani ɗan wasa ya bar wasan",
    },

    outcomeDetails: {
      checkmate: "checkmate",
      stalemate: "stalemate",
      "insufficient material": "yanki ba su isa a ci ba",
      "threefold repetition": "maimaitawa sau uku",
      "fifty-move rule": "dokar motsi hamsin",
      "four in a row": "huɗu a jere",
      "board full": "allo ya cika",
      "whole fleet sunk": "duk jiragen ruwa sun nutse",
      "captured more than half": "an kama sama da rabi",
      "no move left, remaining seeds counted": "babu sauran motsi, an ƙirga sauran iri",
      "all tokens home": "duk ƙwayoyi sun isa gida",
      "no open boards": "babu allon da ke buɗe",
      "three boards in a row": "allo uku a jere",
      "40 moves each without a capture or a man moving":
        "motsi 40 kowanne ba tare da kamawa ko motsin ƙwaya talaka ba",
      "all pieces captured": "an kama duk yanki",
      "no moves left": "babu sauran motsi",
      "time limit reached": "lokaci ya cika",
    },

    outcomeCounts: {
      discsTo: (winner: number, loser: number) => `faifai ${winner} da ${loser}`,
      discsEach: (count: number) => `faifai ${count} kowanne`,
      boxesTo: (winner: number, loser: number) => `akwati ${winner} da ${loser}`,
      boxesEach: (count: number) => `akwati ${count} kowanne`,
      score: (winner: number, loser: number) => `${winner}-${loser}`,
      roundsScore: (rounds: number, winner: number, loser: number) =>
        `zagaye ${rounds}, ${winner}-${loser}`,
      movesWithoutCapture: (moves: number) => `motsi ${moves} ba tare da kamawa ba`,
    },

    boards: {
      chess: {
        square: (square: string, piece: string | null, moveHere: boolean) =>
          `${square}${piece ? ` ${piece}` : ""}${moveHere ? ", motsa nan" : ""}`,
        cancelPromotion: "Soke ƙarin matsayi",
        promoteTo: {
          q: "Mayar da shi sarauniya",
          n: "Mayar da shi doki",
          r: "Mayar da shi rook",
          b: "Mayar da shi bishop",
        },
      },
      draughts: {
        square: (square: number, moveHere: boolean) =>
          `gurbi ${square}${moveHere ? ", motsa nan" : ""}`,
      },
      ayo: {
        pit: (seeds: number) => `rami mai iri ${seeds}`,
        opponentCaptured: (count: number) => `Abokin karawa ya kama: ${count}`,
        youCaptured: (count: number) => `Ka kama: ${count}`,
        grandSlam: "Grand slam: babu kamawa",
      },
      connectFour: {
        column: (column: number) => `ginshiƙi ${column}`,
      },
      rps: {
        choices: { rock: "dutse", paper: "takarda", scissors: "almakashi" },
        youChose: (choice: string) => `Ka zaɓi ${choice}.`,
        chooseMove: "Zaɓi motsinka.",
        opponentChosen: "Abokin karawarka ya zaɓa.",
        waitingForOpponent: "Ana jiran abokin karawarka.",
        round: (round: number) => `Zagaye ${round}`,
        versus: (mine: string, theirs: string) => `${mine} da ${theirs}`,
        tie: "kunnen doki",
        youWon: "ka ci",
        theyWon: "ya ci",
      },
      battleship: {
        fleetPlaced: "An jera jiragen ruwa. Ana jiran abokin karawarka…",
        placeFleet: "Jera jiragen ruwanka. Jujjuya har sai ka gamsu, sai ka tabbatar.",
        shuffle: "Jujjuya",
        confirmFleet: "Tabbatar da jirage",
        enemyWaters: "Ruwan abokan gaba",
        fire: "· harba!",
        yourFleet: "Jiragen ruwanka",
      },
      ludo: {
        yard: "Farfajiya",
        home: "Gida",
        pickToken: "Ka jefa: zaɓi ƙwaya",
        noMove: "Babu motsi da wannan jefi",
        opponentsRoll: "Jefin abokin karawa",
        yourTokens: "Ƙwayoyinka",
        opponent: "Abokin karawa",
      },
    },
  },

  wallet: {
    balance: {
      available: "Akwai",
      hostedBadge: "Ajiyar BeatMe · Testnet",
      lockedBefore: "+ ",
      lockedAfter: " a kulle cikin tukuici",
      claimTestCkb: "Karɓi test CKB",
      deposit: "Saka kuɗi",
      withdraw: "Cire kuɗi",
      faucetSuccess: "An ƙara test CKB 100 ta Fiber.",
    },

    history: {
      title: "Tarihi",
      emptyTitle: "Babu komai tukuna",
      emptyBody: "Karɓi test CKB don farawa.",
      explorer: "explorer",
      amount: (sign: string, amount: string) => `${sign}${amount} CKB`,
      kinds: {
        faucet: "An karɓi test CKB",
        deposit: "An saka kuɗi",
        withdraw: "An cire kuɗi",
        bounty_locked: "An kulle tukuici",
        bounty_released: "An saki tukuici",
        bounty_paid_out: "An biya abokin karawa tukuici",
        bounty_won: "An ci tukuici",
      },
      statuses: {
        pending: "ana jira",
        succeeded: "ya yi nasara",
        failed: "ya gaza",
      },
    },

    account: {
      signedInBefore: "Ka shiga a matsayin ",
      signedInAfter: "",
      custodialNote:
        "BeatMe ce ke riƙe da walat ɗin wasanka a kan CKB testnet, don haka custodial ne. Cire zuwa walat ɗinka a kowane lokaci.",
      signOut: "Fita",
    },

    withdraw: {
      title: "Cire zuwa walat ɗinka",
      intro: (minimum: string) =>
        `CKB zai tafi adireshin da ka shiga da shi, a kan chain. Mafi ƙaranci ${minimum} CKB.`,
      amountLabel: "Adadi a CKB",
      amountPlaceholder: "0",
      unit: "CKB",
      useAll: (amount: string) => `Yi amfani da duka ${amount} CKB`,
      tooSmall: (minimum: string) => `Mafi ƙarancin cirewa shi ne ${minimum} CKB.`,
      tooLarge: (available: string) => `Kana da ${available} CKB a akwai.`,
      submit: "Cire kuɗi",
    },

    deposit: {
      title: "Saka CKB",
      intro:
        "Tura testnet CKB zuwa adireshin ajiyarka. Za a ƙara shi a walat ɗin wasanka cikin minti ɗaya da isowarsa.",
      qrLabel: "Lambar QR ta adireshin ajiyarka",
      addressLabel: "Adireshin ajiyarka",
      copy: "Kwafi adireshi",
      copied: "An kwafa",
      steps: {
        copy: "Kwafi adireshin ajiyarka.",
        faucetBefore: "Buɗe ",
        faucetLink: "faucet na CKB testnet",
        faucetAfter: ", liƙa shi ka karɓa.",
        comeBack: "Dawo nan: muna dubawa duk bayan ƴan daƙiƙoƙi.",
      },
      pendingBadge: "Ana jira",
      pendingNote: (amount: string) =>
        `${amount} CKB ya iso amma bai shiga walat ɗin wasanka ba tukuna. Za a ƙara shi kai tsaye da zarar an samu wuri.`,
      watching: "Ana sa ido kan ajiya",
    },
  },

  profile: {
    memberSince: (date: string) => `Ɗan wasa tun ${date}`,
    copyAddress: "Kwafi adireshi",
    copied: "An kwafa",
    edit: "Gyara suna",
    nameLabel: "Sunan da ake gani",
    nameHint: "Haruffa ko lambobi 2 zuwa 24. Sauran ƴan wasa suna ganin wannan sunan.",
    save: "Ajiye",
    cancel: "Soke",
    saved: "An ajiye suna",
    record: {
      title: "Tarihin wasanninka",
      played: "An buga",
      won: "Nasara",
      lost: "Kaye",
      drawn: "Canjaras",
      winRate: "Yawan nasara",
      earned: "An samu ta Fiber",
      none: "Buga wasanka na farko kuma tarihinka zai bayyana a nan.",
    },
    settings: {
      title: "Saituna",
      language: "Harshe",
      languageHint: "BeatMe a harshen da kake tunani da shi. Dokokin wasa ba su canza ba.",
      account: "Asusu",
      network: "Network",
      networkValue: "CKB testnet",
      signOut: "Fita",
      signOutHint:
        "Maɓallin walat na gwaji yana zama a wannan burauzar, don haka za ka iya sake shiga.",
    },
  },
  phone,
};
