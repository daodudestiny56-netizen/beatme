/** English text for the play screens. Other languages must provide every key (see ../index.ts). */
export const play = {
  /** Link back to the games list, top left of the game screen. */
  backToGamesLink: "← Games",
  reconnecting: "Reconnecting…",
  /** Shown while the opponent is disconnected, counting down. */
  opponentLeft: (seconds: number) =>
    `Your opponent left. They forfeit in ${seconds} s unless they come back.`,
  waitingForPlayers: "Waiting for both players to join…",
  /** Toast after the opponent turns down a draw offer. */
  drawDeclined: "Draw declined.",

  /** The bar above and below the board with each player's name and clock. */
  player: {
    you: "You",
    /** Next to a disconnected player's name. */
    away: "away",
    movesFirst: "Moves first",
    second: "Second",
  },

  yourMove: "Your move",
  opponentsMove: "Opponent's move",
  acceptDraw: "Accept draw",
  declineDraw: "Decline",
  drawOffered: "Draw offered",
  offerDraw: "Offer draw",
  confirmResign: "Confirm resign",
  resign: "Resign",

  /** Reporting a suspected cheat during a staked game. */
  report: {
    reported: "Reported. We'll review this game; it carries on until it ends.",
    /** Followed by two buttons: confirm and keep playing. */
    confirmPrompt: "Report this player for review? The game carries on.",
    confirm: "Report cheating",
    keepPlaying: "Keep playing",
    reportPlayer: "Report this player",
  },

  /** The result card shown when the game ends. */
  result: {
    seeReceipt: "See the Fiber receipt and verify it →",
    rematch: "Rematch",
    backToGames: "Back to games",
  },

  /** What happened to the stake, on the result card. Amounts are already formatted. */
  payment: {
    freePlay: "Free play: no CKB moved.",
    paidToYou: (amount: string) => `${amount} CKB paid to your wallet over Fiber.`,
    paidToOpponent: (amount: string) => `${amount} CKB paid to your opponent.`,
    lockReleased: (amount: string) =>
      `Your ${amount} CKB lock was released. It never left your wallet.`,
    releasedToChallenger: "The bounty was released back to the challenger.",
    settling: "Settling on Fiber…",
  },

  /** The result card's title and the line under it. */
  outcome: {
    gameVoid: "Game void",
    void: {
      flagged: "The game was flagged for review.",
      reported: "The game was reported.",
      server_error: "The game was stopped by a server error.",
      no_show: "The game was not started: a player didn't join.",
    },
    draw: "Draw",
    agreedDraw: "Agreed by both players.",
    youWon: "You won",
    youLost: "You lost",
    /** When watching someone else's game. Seats are numbered from 1. */
    seatWins: (seat: number) => `Seat ${seat} wins`,
    /** Why the game was won; "rules" with no game detail falls back to `won`. */
    won: "won",
    resign: "resignation",
    timeout: "time ran out",
    abandon: "a player left the game",
  },

  /**
   * How the game ended, by the rules. Keys are the English text the game rules produce: translate
   * the values only. Shown in lower case under the result title.
   */
  outcomeDetails: {
    checkmate: "checkmate",
    stalemate: "stalemate",
    "insufficient material": "insufficient material",
    "threefold repetition": "threefold repetition",
    "fifty-move rule": "fifty-move rule",
    "four in a row": "four in a row",
    "board full": "board full",
    "whole fleet sunk": "whole fleet sunk",
    "captured more than half": "captured more than half",
    "no move left, remaining seeds counted": "no move left, remaining seeds counted",
    "all tokens home": "all tokens home",
    "no open boards": "no open boards",
    "three boards in a row": "three boards in a row",
    "40 moves each without a capture or a man moving":
      "40 moves each without a capture or a man moving",
    "all pieces captured": "all pieces captured",
    "no moves left": "no moves left",
    "time limit reached": "time limit reached",
  } satisfies Record<string, string>,

  /** Outcome details that carry numbers. */
  outcomeCounts: {
    /** Reversi: "12 discs to 8". */
    discsTo: (winner: number, loser: number) => `${winner} discs to ${loser}`,
    discsEach: (count: number) => `${count} discs each`,
    /** Dots and Boxes: "9 boxes to 7". */
    boxesTo: (winner: number, loser: number) => `${winner} boxes to ${loser}`,
    boxesEach: (count: number) => `${count} boxes each`,
    /** Rock-Paper-Scissors: "3-1". */
    score: (winner: number, loser: number) => `${winner}-${loser}`,
    /** Rock-Paper-Scissors after the round limit: "15 rounds, 3-2". */
    roundsScore: (rounds: number, winner: number, loser: number) =>
      `${rounds} rounds, ${winner}-${loser}`,
    /** Ayo: "50 moves without a capture". */
    movesWithoutCapture: (moves: number) => `${moves} moves without a capture`,
  },

  /** Words on and around the game boards. Many are screen-reader labels. */
  boards: {
    chess: {
      /** A square's label: its name ("e4"), the piece on it as a FEN letter, and if it is a legal target. */
      square: (square: string, piece: string | null, moveHere: boolean) =>
        `${square}${piece ? ` ${piece}` : ""}${moveHere ? ", move here" : ""}`,
      cancelPromotion: "Cancel promotion",
      promoteTo: {
        q: "Promote to queen",
        n: "Promote to knight",
        r: "Promote to rook",
        b: "Promote to bishop",
      },
    },
    draughts: {
      /** Squares are numbered 0 to 63. */
      square: (square: number, moveHere: boolean) =>
        `square ${square}${moveHere ? ", move here" : ""}`,
    },
    ayo: {
      pit: (seeds: number) => `pit with ${seeds} seeds`,
      opponentCaptured: (count: number) => `Opponent captured: ${count}`,
      youCaptured: (count: number) => `You captured: ${count}`,
      /** A move that would take every seed is played without capturing. */
      grandSlam: "Grand slam: no capture",
    },
    connectFour: {
      column: (column: number) => `column ${column}`,
    },
    rps: {
      choices: { rock: "rock", paper: "paper", scissors: "scissors" },
      /** `choice` is one of `choices`. */
      youChose: (choice: string) => `You chose ${choice}.`,
      chooseMove: "Choose your move.",
      opponentChosen: "Your opponent has chosen.",
      waitingForOpponent: "Waiting for your opponent.",
      round: (round: number) => `Round ${round}`,
      /** Two hand icons: yours, then theirs. */
      versus: (mine: string, theirs: string) => `${mine} vs ${theirs}`,
      tie: "tie",
      youWon: "you won",
      theyWon: "they won",
    },
    battleship: {
      fleetPlaced: "Fleet placed. Waiting for your opponent…",
      placeFleet: "Place your fleet. Shuffle until you like it, then confirm.",
      shuffle: "Shuffle",
      confirmFleet: "Confirm fleet",
      /** Heading over the grid you fire at; `fire` is appended in colour on your turn. */
      enemyWaters: "Enemy waters",
      fire: "· fire!",
      yourFleet: "Your fleet",
    },
    ludo: {
      /** A token not yet in play. */
      yard: "Yard",
      home: "Home",
      pickToken: "Your roll: pick a token",
      noMove: "No move with this roll",
      opponentsRoll: "Opponent's roll",
      yourTokens: "Your tokens",
      opponent: "Opponent",
    },
  },
};
