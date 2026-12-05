/** Prints each node's on-chain balance and, if it is running, its peers and channels. */
import { balanceOf, formatCkb } from "../ckb.js";
import { NODES, nodeAddress } from "../config.js";
import { fromHex, rpc } from "../rpc.js";

interface Channel {
  channel_id: string;
  pubkey: string;
  state: { state_name: string };
  local_balance: string;
  remote_balance: string;
  offered_tlc_balance: string;
  received_tlc_balance: string;
}

for (const node of NODES) {
  const address = nodeAddress(node);
  console.log(`\n${node.name} (${node.role})`);
  console.log(`  address   ${address}`);
  console.log(`  on-chain  ${formatCkb(await balanceOf(address))}`);

  try {
    const info = await rpc<{ pubkey: string; peers_count: string }>(node, "node_info");
    const { channels } = await rpc<{ channels: Channel[] }>(node, "list_channels", {});
    console.log(`  pubkey    ${info.pubkey}`);
    console.log(`  peers     ${fromHex(info.peers_count)}`);
    for (const c of channels) {
      console.log(
        `  channel   ${c.channel_id.slice(0, 12)}…  ${c.state.state_name}  ` +
          `local ${formatCkb(fromHex(c.local_balance))}  remote ${formatCkb(fromHex(c.remote_balance))}  ` +
          `held out ${formatCkb(fromHex(c.offered_tlc_balance))}  held in ${formatCkb(fromHex(c.received_tlc_balance))}`,
      );
    }
    if (channels.length === 0) console.log("  channels  none");
  } catch {
    console.log("  node      not running");
  }
}

// The CKB client keeps a connection open; exit explicitly once done.
process.exit(0);
