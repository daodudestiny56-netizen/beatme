/**
 * Connects every wallet and merchant node to the hub and opens one channel each. Each node funds
 * WALLET_CHANNEL_FUNDING and the hub auto-accepts with HUB_CHANNEL_CONTRIBUTION, so each
 * channel can carry payments in both directions. Safe to re-run: ready or opening channels are
 * kept, and channels whose funding was aborted are opened again.
 *
 * Channels open one at a time. The hub funds its side of every channel, and its change output
 * is not spendable until the previous funding transaction confirms, so opening them all at once
 * fails with "capacity not enough".
 */
import { formatCkb } from "../ckb.js";
import { NODES, WALLET_CHANNEL_FUNDING, getNode, type NodeDef } from "../config.js";
import { localPeerAddress } from "../p2p.js";
import { fromHex, hex, rpc, waitFor } from "../rpc.js";

interface Channel {
  channel_id: string;
  state: { state_name: string };
  local_balance: string;
  remote_balance: string;
}

const hub = getNode("hub");
const { pubkey: hubPubkey } = await rpc<{ pubkey: string }>(hub, "node_info");
const hubAddress = localPeerAddress(hub, hubPubkey);

/** Ready channels plus channels still opening; aborted ones (state Closed) are ignored. */
async function channelsToHub(wallet: NodeDef): Promise<Channel[]> {
  const ready = await rpc<{ channels: Channel[] }>(wallet, "list_channels", { pubkey: hubPubkey });
  const pending = await rpc<{ channels: Channel[] }>(wallet, "list_channels", {
    pubkey: hubPubkey,
    only_pending: true,
  });
  return [...ready.channels, ...pending.channels].filter((c) => c.state.state_name !== "Closed");
}

for (const wallet of NODES.filter((n) => n.role !== "hub")) {
  await rpc(wallet, "connect_peer", { address: hubAddress, save: true });
  await waitFor(`${wallet.name} to connect to the hub`, async () => {
    const { peers } = await rpc<{ peers: { pubkey: string }[] }>(wallet, "list_peers");
    return peers.some((p) => p.pubkey === hubPubkey) ? true : undefined;
  });

  if ((await channelsToHub(wallet)).length === 0) {
    await rpc(wallet, "open_channel", {
      pubkey: hubPubkey,
      funding_amount: hex(WALLET_CHANNEL_FUNDING),
      public: true,
    });
    console.log(
      `${wallet.name}: opening a ${formatCkb(WALLET_CHANNEL_FUNDING)} channel to the hub`,
    );
  }

  const channel = await waitFor(
    `${wallet.name}'s channel to be ready (funding transaction confirming)`,
    async () => {
      const channels = await channelsToHub(wallet);
      if (channels.length === 0) throw new Error(`${wallet.name}: channel funding was aborted`);
      return channels.find((c) => c.state.state_name === "ChannelReady");
    },
    { timeoutMs: 15 * 60_000, intervalMs: 5_000 },
  );
  console.log(
    `${wallet.name}: ready  local ${formatCkb(fromHex(channel.local_balance))}  ` +
      `hub side ${formatCkb(fromHex(channel.remote_balance))}`,
  );
}
