/**
 * The Fiber receipt for a paid bounty: the hold invoice's payment hash, each Fiber step with its
 * time, and, once it is over, the preimage. "Verify" hashes the preimage in this browser, so
 * anyone can check the payout without trusting BeatMe: the payment can only have completed with
 * the preimage whose sha256 is the payment hash.
 */
import { isTerminalBountyStatus, type BountyReceipt } from "@beatme/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { api } from "../api/client.js";
import { Button } from "../ui/Button.js";

type Event = BountyReceipt["events"][number];

function describe(event: Event): string | null {
  const status = event.fiberStatus;
  switch (event.kind) {
    case "invoice":
      return "Hold invoice created on the opponent's node";
    case "send":
      return "Challenger's node paid the invoice";
    case "poll":
      if (status === "Received") return "Funds held in the channel: bounty locked";
      if (status === "payer Success") return "Challenger's payment completed";
      if (status === "payer Failed") return "Funds back in the challenger's channel";
      return null;
    case "settle":
      return status === "Paid" ? "Referee revealed the preimage: paid to the opponent" : null;
    case "cancel":
      return status === "Cancelled" || status === "Expired"
        ? "Hold invoice cancelled: nothing was paid"
        : null;
  }
}

function Hash({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-500 uppercase">{label}</p>
      <button
        className="mt-1 w-full rounded-md bg-ink-900 px-3 py-2 text-left font-mono text-xs break-all text-ink-200 transition hover:bg-ink-800"
        onClick={() => {
          void navigator.clipboard.writeText(value).then(() => setCopied(true));
        }}
        title="Copy"
      >
        {value}
        {copied && <span className="ml-2 font-sans text-mint">copied</span>}
      </button>
    </div>
  );
}

async function sha256Hex(hex: string) {
  const bytes = new Uint8Array(
    hex
      .replace(/^0x/, "")
      .match(/../g)!
      .map((b) => parseInt(b, 16)),
  );
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return `0x${Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function FiberReceipt({ bountyId }: { bountyId: string }) {
  const receipt = useQuery({
    queryKey: ["receipt", bountyId],
    queryFn: async () => (await api("bountyReceipt", { params: { id: bountyId } })).receipt,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && isTerminalBountyStatus(status) ? false : 2_000;
    },
  });
  const [verified, setVerified] = useState<boolean | null>(null);
  const data = receipt.data;
  if (!data?.paymentHash) return null;

  const start = data.events[0] ? Date.parse(data.events[0].at) : 0;
  const steps = data.events
    .map((event) => ({ event, text: describe(event) }))
    .filter((step): step is { event: Event; text: string } => step.text !== null);

  return (
    <section className="surface p-5" id="receipt">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl text-ink-50">Fiber receipt</h2>
        <span className="text-xs text-ink-500">Held by nobody</span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink-400">
        The bounty was locked in a Fiber hold invoice, never sent to BeatMe. It can only be paid
        with the secret preimage, and the network checks that its SHA-256 hash is the payment hash.
      </p>

      <ol className="mt-5 space-y-3 border-l border-white/10 pl-4">
        {steps.map(({ event, text }) => (
          <li key={`${event.kind}-${event.at}-${event.fiberStatus}`} className="relative">
            <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-mint" />
            <p className="text-sm text-ink-100">{text}</p>
            <p className="font-mono text-[11px] text-ink-500">
              +{((Date.parse(event.at) - start) / 1000).toFixed(2)} s
            </p>
          </li>
        ))}
      </ol>

      <div className="mt-5 space-y-3">
        <Hash label="Payment hash" value={data.paymentHash} />
        {data.preimage ? (
          <>
            <Hash label="Preimage (revealed after the game)" value={data.preimage} />
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                onClick={() => {
                  void sha256Hex(data.preimage!).then((hash) =>
                    setVerified(hash === data.paymentHash),
                  );
                }}
              >
                Verify in this browser
              </Button>
              {verified === true && (
                <p className="text-sm text-mint">✓ sha256(preimage) matches the payment hash</p>
              )}
              {verified === false && (
                <p className="text-sm text-danger">✗ The preimage does not match</p>
              )}
            </div>
          </>
        ) : (
          <p className="text-xs text-ink-500">
            The preimage stays secret until the game ends: it is the key to the locked funds.
          </p>
        )}
      </div>
    </section>
  );
}
