/**
 * Connects every wallet node to the hub and opens one channel each. The wallet funds
 * WALLET_CHANNEL_FUNDING and the hub auto-accepts with HUB_CHANNEL_CONTRIBUTION, so each
 * channel can carry payments in both directions. Safe to re-run: existing channels are kept.
 */
import { formatCkb } from "../ckb.js";
import { NODES, WALLET_CHANNEL_FUNDING, getNode } from "../config.js";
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
const wallets = NODES.filter((n) => n.role === "wallet");

for (const wallet of wallets) {
  await rpc(wallet, "connect_peer", { address: hubAddress, save: true });
  await waitFor(`${wallet.name} to connect to the hub`, async () => {
    const { peers } = await rpc<{ peers: { pubkey: string }[] }>(wallet, "list_peers");
    return peers.some((p) => p.pubkey === hubPubkey) ? true : undefined;
  });

  const { channels } = await rpc<{ channels: Channel[] }>(wallet, "list_channels", {
    pubkey: hubPubkey,
  });
  const pending = await rpc<{ channels: Channel[] }>(wallet, "list_channels", {
    pubkey: hubPubkey,
    only_pending: true,
  });
  if (channels.length + pending.channels.length > 0) {
    console.log(`${wallet.name}: channel to hub already exists`);
    continue;
  }

  await rpc(wallet, "open_channel", {
    pubkey: hubPubkey,
    funding_amount: hex(WALLET_CHANNEL_FUNDING),
    public: true,
  });
  console.log(`${wallet.name}: opening a ${formatCkb(WALLET_CHANNEL_FUNDING)} channel to the hub`);
}

console.log("Waiting for the funding transactions to confirm (this can take a few minutes)...");
for (const wallet of wallets) {
  const channel = await waitFor(
    `${wallet.name}'s channel to be ready`,
    async () => {
      const { channels } = await rpc<{ channels: Channel[] }>(wallet, "list_channels", {
        pubkey: hubPubkey,
      });
      return channels.find((c) => c.state.state_name === "ChannelReady");
    },
    { timeoutMs: 15 * 60_000, intervalMs: 5_000 },
  );
  console.log(
    `${wallet.name}: ready  local ${formatCkb(fromHex(channel.local_balance))}  ` +
      `hub side ${formatCkb(fromHex(channel.remote_balance))}`,
  );
}
