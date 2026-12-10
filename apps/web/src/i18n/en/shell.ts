/** English text for sign-in, the 18+ gate and the app frame (header, tabs, page titles). */
export const shell = {
  signIn: {
    title: "Play for CKB.",
    intro:
      "Sign in with your wallet. Signing only proves it's yours: it costs nothing and sends nothing.",
    joyId: "Continue with JoyID",
    testWallet: "Use a test wallet",
    cancelled: "Sign-in was cancelled.",
    /** Shown as "JoyID" in bold, then this sentence. */
    joyIdHint: "is a passkey wallet: no seed phrase, set up in seconds.",
    /** Shown as "Test wallet" in bold, then this sentence. */
    testWalletName: "Test wallet",
    testWalletHint:
      "creates a key that lives only in this browser. Use it to try BeatMe, or to play a second account in another browser.",
    testnet: "Testnet",
    whatIs: "What is BeatMe?",
  },
  ageGate: {
    eyebrow: "One more thing",
    title: "Before you play",
    points: [
      "BeatMe runs on CKB testnet. Test CKB has no real value.",
      "Your game wallet is hosted by BeatMe, so it is custodial.",
      "Bounties are for skill games only. The person who accepts a bounty risks nothing.",
    ],
    confirm: "I am 18 or older, and I understand the points above.",
    continue: "Continue",
  },
  tabs: {
    label: "Tabs",
    games: "Games",
    wallet: "Wallet",
    profile: "Profile",
  },
  /** Browser tab titles, shown as "Wallet · BeatMe". */
  titles: {
    games: "Games",
    wallet: "Wallet",
    profile: "Profile",
    challenge: "Challenge",
    game: "Game",
  },
  pageMissing: "That page doesn't exist.",
};
