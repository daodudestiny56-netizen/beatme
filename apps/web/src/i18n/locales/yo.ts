/** Yoruba. Keys and function signatures mirror ../en (TypeScript checks it). */
import type { Messages } from "../en/index.js";
// Phone mode is new: English until its translation lands.
import { phone } from "../en/phone.js";

export const yo: Messages = {
  common: {
    close: "Pa á dé",
    freePlay: "Eré ọ̀fẹ́",
    somethingWrong: "Nǹkan kan ò lọ dáadáa.",
    offline: "Ó dà bí pé o ò sí lórí íntánẹ́ẹ̀tì. Ṣàyẹ̀wò ìsopọ̀ rẹ kí o tún gbìyànjú.",
    language: "Èdè",
    clock: (minutes: number | null, seconds: number | null, increment: number) =>
      `${minutes !== null ? `${minutes} min` : `${seconds} s`}${increment > 0 ? ` + ${increment} s` : ""}`,

    status: {
      posted: "Ń dúró",
      accepted: "Ti gbà á",
      locking: "Ń tì í pa",
      locked: "Ti tì pa",
      in_game: "Ń ṣeré",
      paid: "Ti sanwó",
      released: "Ti tú sílẹ̀",
      finished: "Ti parí",
      lock_failed: "Títìpa kùnà",
      cancelled: "Ti fagi lé",
    },

    errors: {
      unauthorized: "Jọ̀wọ́, tún wọlé.",
      forbidden: "O ò lè ṣe ìyẹn.",
      not_found: "Ìyẹn ò sí mọ́.",
      validation: "",
      conflict: "",
      rate_limited: "",
      age_not_confirmed: "Jọ̀wọ́, kọ́kọ́ jẹ́rìí pé o ti pé ọmọ ọdún 18 tàbí jù bẹ́ẹ̀ lọ.",
      wallet_unavailable:
        "Gbogbo àpò owó eré ló ń ṣiṣẹ́ lọ́wọ́ báyìí. Tún gbìyànjú ní ìṣẹ́jú díẹ̀ sí i.",
      insufficient_balance: "",
      bounty_unavailable: "Ẹlòmíì ti gba ẹ̀bùn yìí, tàbí kò ṣí sílẹ̀ mọ́.",
      bounty_too_large: "",
      too_many_open_bounties: "",
      too_many_reports: "O ti fi ẹ̀sùn ránṣẹ́ jù. Tún gbìyànjú tó bá yá.",
      lock_failed: "A ò rí ẹ̀bùn náà tì pa. A ò gba nǹkankan lọ́wọ́ ẹnikẹ́ni.",
      fiber_unavailable: "Fiber ò ṣeé dé báyìí. Tún gbìyànjú ní ìṣẹ́jú kan sí i.",
      internal: "Nǹkan kan dàrú lọ́dọ̀ wa. Tún gbìyànjú.",
    },

    games: {
      chess: { name: "Chess", tagline: "Àtayébáyé. Ṣe checkmate kí o borí." },
      checkers: { name: "Draft", tagline: "Fò, kó, dé adé. Kíkó jẹ́ dandan." },
      ayo: { name: "Ayò", tagline: "Gbìn kóró, kó ju ìdajì lọ." },
      "connect-four": {
        name: "Connect Four",
        tagline: "Ju disiki sí i. Mẹ́rin ní ìlà kan ló borí.",
      },
      "ultimate-tic-tac-toe": {
        name: "Ultimate Tic-Tac-Toe",
        tagline: "Pátákó mẹ́sàn-án. Ìgbésẹ̀ rẹ ló ń yan tiwọn.",
      },
      "dots-and-boxes": { name: "Dots and Boxes", tagline: "Pa àpótí kan dé, o tún kàn." },
      reversi: { name: "Reversi", tagline: "Yí wọn ká, yí wọn padà. Disiki tó pọ̀ jù ló borí." },
      "rock-paper-scissors": {
        name: "Òkúta-Ìwé-Àlùmọ́gàjí",
        tagline: "Ẹni tó borí mẹ́ta nínú márùn-ún. Ka ọkàn alátakò rẹ.",
      },
      battleship: { name: "Battleship", tagline: "Fi ọkọ̀ ogun rẹ pamọ́. Rì tiwọn." },
      ludo: { name: "Ludo", tagline: "Sáré délé. Eré ọ̀fẹ́ nìkan." },
    },
  },

  landing: {
    nav: {
      label: "Àkọ́kọ́",
      home: "Ojú-ìwé àkọ́kọ́ BeatMe",
      links: {
        how: "Bó ṣe ń ṣiṣẹ́",
        games: "Àwọn eré",
        fair: "Eré òdodo",
        faq: "Ìbéèrè",
      },
      openApp: "Ṣí áàpù",
      menu: "Mẹ́nù",
      closeMenu: "Pa mẹ́nù dé",
    },

    hero: {
      titleTop: "Borí mi.",
      titleBottom: "Gba owó láàárín ìṣẹ́jú-àáyá.",
      lead: "Àwọn tó pèníjà ń tì ẹ̀bùn CKB pa lórí Fiber. Borí wọn nínú chess, Ayò tàbí Draft, ẹ̀bùn náà á di tìrẹ ní kété tí eré bá parí.",
      playInBrowser: "Ṣeré nínú browser",
      builtOnCkb: "A kọ́ ọ sórí CKB",
      paidOverFiber: "Ìsanwó lórí Fiber Network",
      testnetFree: "Testnet · ọ̀fẹ́ ni",
    },

    board: {
      placeholder: "Pátákó chess ní ipò ìbẹ̀rẹ̀",
      white: "Funfun",
      black: "Dúdú",
      checkmate: (winner: string) => `Checkmate. ${winner} borí`,
      stalemate: "Stalemate",
      draw: "Ọ̀mì",
      newGameSoon: "Eré tuntun ń bẹ̀rẹ̀ láìpẹ́",
      check: "Check!",
      liveGame: "Eré tó ń lọ lọ́wọ́",
      tapToTakeOver: "Tẹ ẹyọ kan láti gba ipò",
      youArePlaying: (side: string) => `Ìwọ ni ${side}`,
      youAreInCheck: "O wà ní check",
      yourMove: "Ìwọ ló kàn",
      thinking: "Ó ń ronú…",
    },

    how: {
      eyebrow: "Bó ṣe ń ṣiṣẹ́",
      title: "Ẹ̀bùn ni, kì í ṣe tẹ́tẹ́.",
      lead: "Ẹni tó pèníjà nìkan ló ń fi CKB sílẹ̀. Ẹni tó gbà á kò fi nǹkankan wewu, nítorí náà gbogbo ìpèníjà jẹ́ ẹ̀bùn fún ẹnikẹ́ni tó mọṣẹ́ tó láti gbà á.",
      steps: [
        {
          title: "Tì ẹ̀bùn pa",
          body: "Yan eré àti ẹ̀bùn, kí o fi líǹkì ránṣẹ́ lórí WhatsApp tàbí kí o gbé e sítà fún ẹnikẹ́ni. Tí wọ́n bá gbà á, a ó tì CKB rẹ pa lórí Fiber kí ìgbésẹ̀ àkọ́kọ́ tó wáyé.",
        },
        {
          title: "Ẹ gbá a dópin",
          body: "Eré ojúkoojú pẹ̀lú aago gidi. Onídàájọ́ ń ṣàyẹ̀wò gbogbo ìgbésẹ̀, kí ẹnikẹ́ni má lè fi màgòmágó borí.",
        },
        {
          title: "Ó parí láàárín ìṣẹ́jú-àáyá",
          body: "Tí wọ́n bá borí: ẹ̀bùn di tiwọn, a sì san án lórí Fiber ní kò tó ìṣẹ́jú-àáyá kan. Tí ìwọ bá borí tàbí ọ̀mì: a tú títìpa náà sílẹ̀, kò sì kúrò nínú àpò owó rẹ rí.",
        },
      ],
    },

    games: {
      eyebrow: "Àwọn eré",
      title: "Eré mẹ́wàá. Ìwọ ló yàn.",
      lead: "Láti Ayò, eré gbígbìn tí a ń gbá káàkiri ilẹ̀ Yorùbá, dé chess blitz ìṣẹ́jú márùn-ún.",
      tier: {
        headline: "Àtayébáyé",
        quick: "Kíákíá",
        luck: "Oríire",
      },
      bounty: "Ẹ̀bùn",
    },

    fair: {
      eyebrow: "Òdodo látìbẹ̀rẹ̀",
      title: "A kọ́ ọ kí iyèméjì má bàa sí lórí owó.",
      principles: [
        {
          title: "Kò sí ẹni tó ń di owó mú",
          body: "A tì ẹ̀bùn rẹ pa sínú Fiber hold invoice. Onídàájọ́ kàn ń di àṣírí tó lè tú u sílẹ̀ mú, ní ìpàrokò. Tí nǹkankan bá dàrú, títìpa náà á parí, CKB á sì padà sílé.",
        },
        {
          title: "Ọgbọ́n ló ń pinnu",
          body: "Eré ọgbọ́n nìkan la gbà láàyè fún ẹ̀bùn. Oríire ni Ludo, nítorí náà eré ọ̀fẹ́ nìkan ni. Server ń ṣàyẹ̀wò gbogbo ìgbésẹ̀, ó sì ń darí gbogbo aago.",
        },
        {
          title: "Sá lọ, o pàdánù eré",
          body: "Tí o bá kúrò fún ìṣẹ́jú-àáyá 60, o ti pàdánù, kí ẹnikẹ́ni má lè sá fún ìjákulẹ̀ nípa pípa áàpù. Ẹnikẹ́ni ò wá? Eré náà kò kà, ẹ̀bùn á sì padà.",
        },
        {
          title: "A sọ ọ́ ní gbangba",
          body: "BeatMe ń ṣiṣẹ́ lórí CKB testnet. Àwa la gbé àpò owó eré rẹ dúró, nítorí náà custodial ni, a sì sọ bẹ́ẹ̀. O gbọ́dọ̀ ti pé ọmọ ọdún 18 tàbí jù bẹ́ẹ̀ lọ láti ṣeré fún ẹ̀bùn.",
        },
      ],
    },

    install: {
      eyebrow: "Gba áàpù náà",
      title: "Fi sí home screen rẹ.",
      lead: "Kò sí app store, kò sí ìgbàsílẹ̀ ńlá. Fi BeatMe sórí fóònù rẹ tààrà láti inú browser: ó ń ṣí ní ojú-ìbojú kíkún, ó ń yára ṣí, kò sì tó megabyte kan, kódà lórí nẹ́tíwọ̀ọ̀kì tó lọ́ra.",
    },

    installButton: {
      openBeatMe: "Ṣí BeatMe",
      install: "Fi áàpù sórí fóònù",
      ios: {
        step1Before: "Tẹ",
        share: "Share",
        step1After: "nínú ọ̀pá irinṣẹ́ Safari.",
        step2Before: "Yan",
        addToHome: "Add to Home Screen",
        step2After: ".",
        step3: "Ṣí BeatMe láti home screen rẹ: ó ń ṣí ní ojú-ìbojú kíkún, bí áàpù.",
      },
      other: {
        before: "Ṣí mẹ́nù browser rẹ kí o yan",
        installApp: "Install app",
        or: "tàbí",
        addToHome: "Add to Home screen",
        after: ". Chrome, Edge àti Samsung Internet ló ń ṣe é.",
      },
    },

    faq: {
      eyebrow: "Ìbéèrè",
      title: "Ó dáa kí o mọ̀.",
      items: [
        {
          q: "Ṣé tẹ́tẹ́ nìyí?",
          a: "Rárá. Ẹni tó pèníjà nìkan ló ń fi CKB sílẹ̀, gẹ́gẹ́ bí ẹ̀bùn fún ẹnikẹ́ni tó bá lè borí rẹ̀. Ẹni tó gbà á kò fi nǹkankan wewu. Eré ọgbọ́n nìkan la gbà láàyè fún ẹ̀bùn; Ludo, tó jẹ́ eré oríire, jẹ́ eré ọ̀fẹ́ nìkan.",
        },
        {
          q: "Kí ni Fiber Network?",
          a: "Fiber ni nẹ́tíwọ̀ọ̀kì ìsanwó tí a kọ́ sórí CKB, bí i Lightning fún Bitcoin. Ìsanwó ń parí ní kò tó ìṣẹ́jú-àáyá kan, owó rẹ̀ kò sì tó nǹkan, ìdí nìyẹn tí a fi lè san ẹ̀bùn ní kété tí eré bá parí.",
        },
        {
          q: "Ibo ni CKB mi wà nígbà tí a ń ṣeré?",
          a: "Nínú Fiber hold invoice: ìsanwó ẹni tó pèníjà wà ní títìpa lójú ọ̀nà sọ́dọ̀ alátakò. Onídàájọ́ BeatMe kàn ń di àṣírí ìpàrokò tó ń parí rẹ̀ mú. Ìborí ń parí ìsanwó náà; ohunkóhun mìíràn ń fagi lé e, CKB á sì padà.",
        },
        {
          q: "Ṣé mo nílò crypto wallet?",
          a: "Wọlé pẹ̀lú JoyID, passkey wallet tó ń lo ìtẹ̀ka tàbí ojú rẹ láti ṣí fóònù: kò sí seed phrase, kò sí extension. BeatMe á fún ọ ní àpò owó eré tí a gbé dúró, o sì lè yọ owó sí àdírẹ́sì tìrẹ nígbàkúùgbà.",
        },
        {
          q: "Ṣé owó gidi ni?",
          a: "Kì í ṣe báyìí. BeatMe ń ṣiṣẹ́ lórí CKB testnet, nítorí náà CKB náà kò níye lórí. Gba test CKB ọ̀fẹ́ nínú áàpù kí o ṣeré bí o ti fẹ́.",
        },
      ],
    },

    footer: {
      tagline:
        "Pe ẹnikẹ́ni níjà nínú àwọn eré tí a gbá dàgbà, pẹ̀lú ẹ̀bùn CKB tí a ń san lórí Fiber ní kété tí o bá borí.",
      product: {
        title: "Ọjà",
        openApp: "Ṣí áàpù náà",
        how: "Bó ṣe ń ṣiṣẹ́",
        games: "Àwọn eré",
        fair: "Eré òdodo",
      },
      learn: {
        title: "Kẹ́kọ̀ọ́",
        fiber: "Fiber Network",
        nervos: "Nervos CKB",
        joyid: "JoyID",
      },
      project: {
        title: "Iṣẹ́ àkànṣe",
        source: "Kóòdù orísun",
        explorer: "Testnet explorer",
      },
      copyright: "© 2026 BeatMe. Testnet nìkan: test CKB kò níye lórí.",
      hackathon: "A kọ́ ọ fún hackathon Fiber Network “Show Me the Use Case”.",
    },

    notFound: {
      title: "Àyè yẹn ṣófo.",
      body: "Ojú-ìwé tí ò ń wá kò sí níbí.",
      back: "Padà sí BeatMe",
    },
  },

  shell: {
    signIn: {
      title: "Ṣeré fún CKB.",
      intro:
        "Wọlé pẹ̀lú wallet rẹ. Ìbuwọ́lù kàn ń fi hàn pé tìrẹ ni: kò ná ọ ní nǹkankan, kò sì fi nǹkankan ránṣẹ́.",
      joyId: "Tẹ̀síwájú pẹ̀lú JoyID",
      testWallet: "Lo test wallet",
      cancelled: "A fagi lé ìwọlé.",
      joyIdHint: "jẹ́ passkey wallet: kò sí seed phrase, o lè ṣètò rẹ̀ láàárín ìṣẹ́jú-àáyá.",
      testWalletName: "Test wallet",
      testWalletHint:
        "ń ṣẹ̀dá kọ́kọ́rọ́ tó wà nínú browser yìí nìkan. Lò ó láti dán BeatMe wò, tàbí láti lo àkáǹtì kejì nínú browser mìíràn.",
      testnet: "Testnet",
      whatIs: "Kí ni BeatMe?",
    },
    ageGate: {
      eyebrow: "Ohun kan ṣoṣo sí i",
      title: "Kí o tó ṣeré",
      points: [
        "BeatMe ń ṣiṣẹ́ lórí CKB testnet. Test CKB kò ní iye gidi.",
        "BeatMe ló gbé àpò owó eré rẹ dúró, nítorí náà custodial ni.",
        "Eré ọgbọ́n nìkan ni ẹ̀bùn wà fún. Ẹni tó gba ẹ̀bùn kò fi nǹkankan wewu.",
      ],
      confirm: "Mo ti pé ọmọ ọdún 18 tàbí jù bẹ́ẹ̀ lọ, mo sì lóye àwọn kókó òkè yìí.",
      continue: "Tẹ̀síwájú",
    },
    tabs: {
      label: "Àwọn táàbù",
      games: "Eré",
      wallet: "Àpò owó",
      profile: "Pròfáìlì",
    },
    titles: {
      games: "Eré",
      wallet: "Àpò owó",
      profile: "Pròfáìlì",
      challenge: "Ìpèníjà",
      game: "Eré",
    },
    pageMissing: "Ojú-ìwé yẹn kò sí.",
  },

  games: {
    tab: {
      title: "Ṣeré",
      intro: "Yan eré, fi ẹ̀bùn sí i, fi líǹkì ránṣẹ́.",
      yourGames: "Àwọn eré rẹ",
      challengeSomeone: "Pe ẹnìkan níjà",
      openBounties: "Ẹ̀bùn tó ṣí sílẹ̀",
      recent: "Àìpẹ́ yìí",
      bountyBadge: "Ẹ̀bùn",
      noOpenTitle: "Kò sí ẹ̀bùn tó ṣí sílẹ̀ báyìí",
      noOpenBody: "Gbé ọ̀kan jáde pẹ̀lú “Ẹnikẹ́ni”, á sì hàn níbí.",
    },

    row: {
      versus: (name: string) => `vs ${name}`,
      waiting: "Ń dúró de alátakò",
      from: (name: string) => `láti ọ̀dọ̀ ${name}`,
    },

    create: {
      title: (game: string) => `Ìpèníjà: ${game}`,
      bounty: "Ẹ̀bùn",
      luckOnly: (game: string) => `Eré oríire ni ${game}, nítorí náà eré ọ̀fẹ́ nìkan ni.`,
      amountLabel: "Ẹ̀bùn ní CKB",
      onlyYou:
        "Ìwọ nìkan lò ń fi CKB sí i. Tí alátakò rẹ bá borí, ó di tiwọn; bí bẹ́ẹ̀ kọ́, ó máa padà sọ́dọ̀ rẹ.",
      limitNow: (amount: string) => `Òdiwọ̀n rẹ fún báyìí: ${amount} CKB.`,
      timeEach: "Àsìkò ẹnìkọ̀ọ̀kan",
      custom: "Ti ara rẹ",
      minutes: "Ìṣẹ́jú",
      increment: "+ àáyá fún ìgbésẹ̀ kan",
      clockSummary: (clock: string) => `Eléré kọ̀ọ̀kan ní ${clock}. Tí àsìkò rẹ bá tán, o ti pàdánù.`,
      clockLimits: (minMinutes: number, maxMinutes: number, maxIncrementSeconds: number) =>
        `Yan ìṣẹ́jú ${minMinutes} sí ${maxMinutes}, pẹ̀lú àáyá 0 sí ${maxIncrementSeconds} fún ìgbésẹ̀ kan.`,
      whoCanPlay: "Ta ló lè ṣeré",
      modeFriend: "Ọ̀rẹ́ kan",
      modeFriendHint: "Pín líǹkì àdáni",
      modeOpen: "Ẹnikẹ́ni",
      modeOpenHint: "Gbé e sórí pátákó gbangba",
      createFree: "Ṣẹ̀dá eré ọ̀fẹ́",
      post: (amount: string) => `Gbé ẹ̀bùn ${amount} CKB jáde`,
      problems: {
        range: "Yan láàárín 1 sí 1,000 CKB.",
        cap: (amount: string) =>
          `Àkáǹtì tuntun lè gbé ẹ̀bùn tó tó ${amount} CKB jáde. Òdiwọ̀n rẹ á máa pọ̀ sí i bí àkáǹtì rẹ ṣe ń dàgbà.`,
        balance: (amount: string) => `O ní ${amount} CKB. Gba test CKB nínú àpò owó rẹ.`,
        format: "Kọ iye bí 10 tàbí 2.5.",
      },
    },

    bounty: {
      back: "← Eré",
      yours: "Ìpèníjà rẹ",
      fromBefore: "Ìpèníjà láti ọ̀dọ̀ ",
      fromAfter: "",
      waiting: "Ń dúró de alátakò…",
      cancel: "Fagi lé ìpèníjà",
      winBefore: "Borí, a ó sì san ẹ̀bùn ",
      winAfter: " fún ọ lórí Fiber láàárín ìṣẹ́jú-àáyá.",
      noRisk: "O ò fi nǹkankan wewu: ẹni tó pèníjà nìkan ló fi CKB sílẹ̀.",
      clockRule: (clock: string) =>
        `${clock} fún ẹnìkọ̀ọ̀kan lórí aago. Kíkúrò fún àáyá 60 túmọ̀ sí pípàdánù.`,
      acceptFree: "Gbà á kí o ṣeré",
      accept: (amount: string) => `Gbà á, ṣeré fún ${amount} CKB`,
      viewGame: "Wo eré náà",
      goToGame: "Lọ sí eré náà",
      cancelled: "A ti fagi lé ìpèníjà yìí tàbí àsìkò rẹ̀ ti tán. CKB kankan ò gbéra.",
      lockFailed: "A ò rí ẹ̀bùn náà tì pa, nítorí náà a ò gba nǹkankan. Gbìyànjú ìpèníjà tuntun.",
      lockSteps: ["Ń gba ìpèníjà náà", "Ń ṣẹ̀dá hold invoice", "Ń tì ẹ̀bùn pa lórí Fiber"],
    },

    share: {
      hint: "Fi líǹkì yìí ránṣẹ́. Ẹni àkọ́kọ́ tó bá gbà á ni yóò bá ọ ṣeré.",
      copy: "Da líǹkì kọ",
      copied: "A ti dà á kọ",
      more: "Sí i…",
      textFree: (game: string) => `Wá bá mi gbá ${game} lórí BeatMe`,
      textBounty: (game: string, amount: string) =>
        `Borí mi nínú ${game} kí o gba ${amount} CKB lórí BeatMe`,
    },

    receipt: {
      title: "Rìsíìtì Fiber",
      heldBy: "Kò sí ẹni tó dì í mú",
      intro:
        "A tì ẹ̀bùn náà pa sínú Fiber hold invoice, a kò fi ránṣẹ́ sí BeatMe rí. Preimage àṣírí nìkan ló lè san án, nẹ́tíwọ̀ọ̀kì sì ń ṣàyẹ̀wò pé SHA-256 hash rẹ̀ bá payment hash mu.",
      elapsed: (seconds: string) => `+${seconds} s`,
      paymentHash: "Payment hash",
      preimage: "Preimage (a ó fi hàn lẹ́yìn eré)",
      copy: "Da kọ",
      copied: "a ti dà á kọ",
      verify: "Ṣàyẹ̀wò nínú browser yìí",
      matches: "✓ sha256(preimage) bá payment hash mu",
      noMatch: "✗ Preimage náà kò bá a mu",
      secret: "Preimage máa wà ní àṣírí títí eré á fi parí: òun ni kọ́kọ́rọ́ owó tí a tì pa.",
      steps: {
        invoice: "A ṣẹ̀dá hold invoice lórí node alátakò",
        send: "Node ẹni tó pèníjà san invoice náà",
        received: "Owó wà ní títìmú nínú channel: ẹ̀bùn ti wà ní títìpa",
        payerSuccess: "Ìsanwó ẹni tó pèníjà ti parí",
        payerFailed: "Owó ti padà sínú channel ẹni tó pèníjà",
        settled: "Onídàájọ́ fi preimage hàn: a ti san án fún alátakò",
        cancelled: "A fagi lé hold invoice: a ò san nǹkankan",
      },
    },
  },

  play: {
    backToGamesLink: "← Eré",
    reconnecting: "Ń tún sopọ̀…",
    opponentLeft: (seconds: number) =>
      `Alátakò rẹ ti kúrò. Tí kò bá padà láàárín ${seconds} s, ó ti pàdánù.`,
    waitingForPlayers: "Ń dúró de àwọn eléré méjèèjì…",
    drawDeclined: "Wọ́n kọ ọ̀mì.",

    player: {
      you: "Ìwọ",
      away: "kò sí",
      movesFirst: "Ló kọ́kọ́ gbé",
      second: "Ìkejì",
    },

    yourMove: "Ìwọ ló kàn",
    opponentsMove: "Alátakò ló kàn",
    acceptDraw: "Gba ọ̀mì",
    declineDraw: "Kọ̀ ọ́",
    drawOffered: "Wọ́n fẹ́ ọ̀mì",
    offerDraw: "Bèèrè ọ̀mì",
    confirmResign: "Jẹ́rìí ìjuwọ́sílẹ̀",
    resign: "Juwọ́ sílẹ̀",

    report: {
      reported: "A ti gbọ́. A ó ṣàyẹ̀wò eré yìí; ó ń bá a lọ títí yóò fi parí.",
      confirmPrompt: "Fi ẹ̀sùn kan eléré yìí fún àyẹ̀wò? Eré á máa bá a lọ.",
      confirm: "Fi ẹ̀sùn màgòmágó",
      keepPlaying: "Máa ṣeré lọ",
      reportPlayer: "Fi ẹ̀sùn kan eléré yìí",
    },

    result: {
      seeReceipt: "Wo rìsíìtì Fiber kí o ṣàyẹ̀wò rẹ̀ →",
      rematch: "Tún gbá",
      backToGames: "Padà sí àwọn eré",
    },

    payment: {
      freePlay: "Eré ọ̀fẹ́: CKB kankan ò gbéra.",
      paidToYou: (amount: string) => `A ti san ${amount} CKB sínú àpò owó rẹ lórí Fiber.`,
      paidToOpponent: (amount: string) => `A ti san ${amount} CKB fún alátakò rẹ.`,
      lockReleased: (amount: string) =>
        `A ti tú ${amount} CKB rẹ tí a tì pa sílẹ̀. Kò kúrò nínú àpò owó rẹ rí.`,
      releasedToChallenger: "A ti tú ẹ̀bùn náà padà sọ́dọ̀ ẹni tó pèníjà.",
      settling: "Ń parí ìsanwó lórí Fiber…",
    },

    outcome: {
      gameVoid: "Eré kò kà",
      void: {
        flagged: "A ti sàmì sí eré náà fún àyẹ̀wò.",
        reported: "A ti fi ẹ̀sùn kan eré náà.",
        server_error: "Àṣìṣe server ló dá eré náà dúró.",
        no_show: "Eré náà kò bẹ̀rẹ̀: eléré kan kò wọlé.",
      },
      draw: "Ọ̀mì",
      agreedDraw: "Àwọn eléré méjèèjì fohùn ṣọ̀kan.",
      youWon: "O borí",
      youLost: "O pàdánù",
      seatWins: (seat: number) => `Ìjókòó ${seat} borí`,
      won: "ìborí",
      resign: "ìjuwọ́sílẹ̀",
      timeout: "àsìkò tán",
      abandon: "eléré kan kúrò nínú eré",
    },

    outcomeDetails: {
      checkmate: "checkmate",
      stalemate: "stalemate",
      "insufficient material": "ẹyọ tó kù kò tó láti borí",
      "threefold repetition": "ipò kan náà ní ìgbà mẹ́ta",
      "fifty-move rule": "òfin ìgbésẹ̀ àádọ́ta",
      "four in a row": "mẹ́rin ní ìlà kan",
      "board full": "pátákó ti kún",
      "whole fleet sunk": "gbogbo ọkọ̀ ogun ti rì",
      "captured more than half": "kó ju ìdajì lọ",
      "no move left, remaining seeds counted": "kò sí ìgbésẹ̀ mọ́, a ka kóró tó kù",
      "all tokens home": "gbogbo ẹyọ ti délé",
      "no open boards": "kò sí pátákó tó ṣí mọ́",
      "three boards in a row": "pátákó mẹ́ta ní ìlà kan",
      "40 moves each without a capture or a man moving":
        "ìgbésẹ̀ 40 lọ́dọ̀ ẹnìkọ̀ọ̀kan láìsí kíkó tàbí kí ẹyọ lásán gbéra",
      "all pieces captured": "a ti kó gbogbo ẹyọ",
      "no moves left": "kò sí ìgbésẹ̀ mọ́",
      "time limit reached": "àsìkò ti tán",
    },

    outcomeCounts: {
      discsTo: (winner: number, loser: number) => `disiki ${winner} sí ${loser}`,
      discsEach: (count: number) => `disiki ${count} fún ẹnìkọ̀ọ̀kan`,
      boxesTo: (winner: number, loser: number) => `àpótí ${winner} sí ${loser}`,
      boxesEach: (count: number) => `àpótí ${count} fún ẹnìkọ̀ọ̀kan`,
      score: (winner: number, loser: number) => `${winner}-${loser}`,
      roundsScore: (rounds: number, winner: number, loser: number) =>
        `ìyípo ${rounds}, ${winner}-${loser}`,
      movesWithoutCapture: (moves: number) => `ìgbésẹ̀ ${moves} láìsí kíkó`,
    },

    boards: {
      chess: {
        square: (square: string, piece: string | null, moveHere: boolean) =>
          `${square}${piece ? ` ${piece}` : ""}${moveHere ? ", gbé síbí" : ""}`,
        cancelPromotion: "Fagi lé ìgbéga",
        promoteTo: {
          q: "Sọ di queen",
          n: "Sọ di knight",
          r: "Sọ di rook",
          b: "Sọ di bishop",
        },
      },
      draughts: {
        square: (square: number, moveHere: boolean) =>
          `ojú ${square}${moveHere ? ", gbé síbí" : ""}`,
      },
      ayo: {
        pit: (seeds: number) => `ihò tó ní kóró ${seeds}`,
        opponentCaptured: (count: number) => `Alátakò ti kó: ${count}`,
        youCaptured: (count: number) => `O ti kó: ${count}`,
        grandSlam: "Grand slam: kò sí kíkó",
      },
      connectFour: {
        column: (column: number) => `òpó ${column}`,
      },
      rps: {
        choices: { rock: "òkúta", paper: "ìwé", scissors: "àlùmọ́gàjí" },
        youChose: (choice: string) => `O yan ${choice}.`,
        chooseMove: "Yan ìgbésẹ̀ rẹ.",
        opponentChosen: "Alátakò rẹ ti yàn.",
        waitingForOpponent: "Ń dúró de alátakò rẹ.",
        round: (round: number) => `Ìyípo ${round}`,
        versus: (mine: string, theirs: string) => `${mine} vs ${theirs}`,
        tie: "ọ̀mì",
        youWon: "o borí",
        theyWon: "wọ́n borí",
      },
      battleship: {
        fleetPlaced: "O ti to ọkọ̀ rẹ. Ń dúró de alátakò…",
        placeFleet: "To ọkọ̀ ogun rẹ. Dà á rú títí yóò fi wù ọ́, lẹ́yìn náà jẹ́rìí.",
        shuffle: "Dà á rú",
        confirmFleet: "Jẹ́rìí ọkọ̀",
        enemyWaters: "Omi ọ̀tá",
        fire: "· yìnbọn!",
        yourFleet: "Ọkọ̀ ogun rẹ",
      },
      ludo: {
        yard: "Àgbàlá",
        home: "Ilé",
        pickToken: "Ìwọ ló jù: yan ẹyọ kan",
        noMove: "Kò sí ìgbésẹ̀ fún ìjù yìí",
        opponentsRoll: "Alátakò ló ń jù",
        yourTokens: "Àwọn ẹyọ rẹ",
        opponent: "Alátakò",
      },
    },
  },

  wallet: {
    balance: {
      available: "Tó wà",
      hostedBadge: "Lọ́dọ̀ BeatMe · Testnet",
      lockedBefore: "+ ",
      lockedAfter: " wà ní títìpa nínú ẹ̀bùn",
      claimTestCkb: "Gba test CKB",
      deposit: "Fi owó sí",
      withdraw: "Yọ owó",
      faucetSuccess: "100 test CKB ti wọlé lórí Fiber.",
    },

    history: {
      title: "Àkọsílẹ̀",
      emptyTitle: "Kò sí nǹkankan síbẹ̀",
      emptyBody: "Gba test CKB láti bẹ̀rẹ̀.",
      explorer: "explorer",
      amount: (sign: string, amount: string) => `${sign}${amount} CKB`,
      kinds: {
        faucet: "Test CKB tí o gbà",
        deposit: "Owó tí o fi sí",
        withdraw: "Owó tí o yọ",
        bounty_locked: "Ẹ̀bùn tí a tì pa",
        bounty_released: "Ẹ̀bùn tí a tú sílẹ̀",
        bounty_paid_out: "Ẹ̀bùn tí a san fún alátakò",
        bounty_won: "Ẹ̀bùn tí o jẹ",
      },
      statuses: {
        pending: "ó ń dúró",
        succeeded: "ó yọrí",
        failed: "ó kùnà",
      },
    },

    account: {
      signedInBefore: "O ti wọlé gẹ́gẹ́ bí ",
      signedInAfter: "",
      custodialNote:
        "BeatMe ló gbé àpò owó eré rẹ dúró lórí CKB testnet, nítorí náà custodial ni. Yọ owó sí wallet tìrẹ nígbàkúùgbà.",
      signOut: "Jáde",
    },

    withdraw: {
      title: "Yọ owó sí wallet rẹ",
      intro: (minimum: string) =>
        `CKB á lọ sí àdírẹ́sì tí o fi wọlé, on-chain. Ó kéré tán ${minimum} CKB.`,
      amountLabel: "Iye ní CKB",
      amountPlaceholder: "0",
      unit: "CKB",
      useAll: (amount: string) => `Lo gbogbo ${amount} CKB`,
      tooSmall: (minimum: string) => `Iye tó kéré jù tí o lè yọ ni ${minimum} CKB.`,
      tooLarge: (available: string) => `${available} CKB ló wà fún ọ.`,
      submit: "Yọ owó",
    },

    deposit: {
      title: "Fi CKB sí i",
      intro:
        "Fi testnet CKB ránṣẹ́ sí àdírẹ́sì ìfowósí tìrẹ. A ó fi kún àpò owó eré rẹ láàárín ìṣẹ́jú kan tí ó bá dé.",
      qrLabel: "QR code àdírẹ́sì ìfowósí rẹ",
      addressLabel: "Àdírẹ́sì ìfowósí rẹ",
      copy: "Da àdírẹ́sì kọ",
      copied: "A ti dà á kọ",
      steps: {
        copy: "Da àdírẹ́sì ìfowósí rẹ kọ.",
        faucetBefore: "Ṣí ",
        faucetLink: "CKB testnet faucet",
        faucetAfter: ", paste rẹ̀ síbẹ̀ kí o gbà á.",
        comeBack: "Padà síbí: a ń wò ó ní ìṣẹ́jú-àáyá díẹ̀ díẹ̀.",
      },
      pendingBadge: "Ń dúró",
      pendingNote: (amount: string) =>
        `${amount} CKB ti dé ṣùgbọ́n kò tíì ráyè wọ àpò owó eré rẹ. A ó fi kún un fúnra rẹ̀ ní kété tí àyè bá wà.`,
      watching: "Ń ṣọ́ ìfowósí",
    },
  },

  profile: {
    memberSince: (date: string) => `Ń ṣeré láti ${date}`,
    copyAddress: "Da àdírẹ́sì kọ",
    copied: "A ti dà á kọ",
    edit: "Yí orúkọ padà",
    nameLabel: "Orúkọ ìfihàn",
    nameHint: "Lẹ́tà tàbí nọ́ńbà 2 sí 24. Àwọn eléré mìíràn á rí orúkọ yìí.",
    save: "Fi pamọ́",
    cancel: "Fagi lé",
    saved: "A ti fi orúkọ pamọ́",
    record: {
      title: "Àkọsílẹ̀ rẹ",
      played: "Ti gbá",
      won: "Borí",
      lost: "Pàdánù",
      drawn: "Ọ̀mì",
      winRate: "Ìwọ̀n ìborí",
      earned: "Tí o jẹ lórí Fiber",
      none: "Gbá eré àkọ́kọ́ rẹ, àkọsílẹ̀ rẹ á sì hàn níbí.",
    },
    settings: {
      title: "Ètò",
      language: "Èdè",
      languageHint: "BeatMe ní èdè tí o fi ń ronú. Òfin eré kò yí padà.",
      account: "Àkáǹtì",
      network: "Nẹ́tíwọ̀ọ̀kì",
      networkValue: "CKB testnet",
      signOut: "Jáde",
      signOutHint: "Kọ́kọ́rọ́ test wallet máa wà nínú browser yìí, nítorí náà o lè tún wọlé.",
    },
  },
  phone,
};
