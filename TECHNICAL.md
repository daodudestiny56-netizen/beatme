# Technical Overview

BeatMe is a local gaming platform. Players fund a testnet wallet, start a node, discover nearby peers, create a bounty match, play through the peer protocol, and settle a verified result.

## Components

- **Client UI** handles wallet state, node status, peer discovery, match creation, gameplay, and result feedback.
- **Node and testnet** provide chain access, transaction submission, and settlement.
- **Peer protocol** carries lobby, match, and result messages between nearby clients.
- **Game adapters** define legal moves, completion conditions, and deterministic verification.

Transactions should be idempotent and every node, peer, and settlement failure should expose a recovery action.
