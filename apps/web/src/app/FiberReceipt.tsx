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
import type { Messages } from "../i18n/en/index.js";
import { useMessages } from "../i18n/I18n.js";
import { Button } from "../ui/Button.js";

type Event = BountyReceipt["events"][number];

function describe(m: Messages, event: Event): string | null {
  const steps = m.games.receipt.steps;
  const status = event.fiberStatus;
  switch (event.kind) {
    case "invoice":
      return steps.invoice;
    case "send":
      return steps.send;
    case "poll":
      if (status === "Received") return steps.received;
      if (status === "payer Success") return steps.payerSuccess;
      if (status === "payer Failed") return steps.payerFailed;
      return null;
    case "settle":
      return status === "Paid" ? steps.settled : null;
    case "cancel":
      return status === "Cancelled" || status === "Expired" ? steps.cancelled : null;
  }
}

function Hash({ label, value }: { label: string; value: string }) {
  const m = useMessages();
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-500 uppercase">{label}</p>
      <button
        className="mt-1 w-full rounded-md bg-ink-900 px-3 py-2 text-left font-mono text-xs break-all text-ink-200 transition hover:bg-ink-800"
        onClick={() => {
          void navigator.clipboard.writeText(value).then(() => setCopied(true));
        }}
        title={m.games.receipt.copy}
      >
        {value}
        {copied && <span className="ml-2 font-sans text-mint">{m.games.receipt.copied}</span>}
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
  const m = useMessages();
  const t = m.games.receipt;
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
    .map((event) => ({ event, text: describe(m, event) }))
    .filter((step): step is { event: Event; text: string } => step.text !== null);

  return (
    <section className="surface p-5" id="receipt">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl text-ink-50">{t.title}</h2>
        <span className="text-xs text-ink-500">{t.heldBy}</span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink-400">{t.intro}</p>

      <ol className="mt-5 space-y-3 border-l border-white/10 pl-4">
        {steps.map(({ event, text }) => (
          <li key={`${event.kind}-${event.at}-${event.fiberStatus}`} className="relative">
            <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-mint" />
            <p className="text-sm text-ink-100">{text}</p>
            <p className="font-mono text-[11px] text-ink-500">
              {t.elapsed(((Date.parse(event.at) - start) / 1000).toFixed(2))}
            </p>
          </li>
        ))}
      </ol>

      <div className="mt-5 space-y-3">
        <Hash label={t.paymentHash} value={data.paymentHash} />
        {data.preimage ? (
          <>
            <Hash label={t.preimage} value={data.preimage} />
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                onClick={() => {
                  void sha256Hex(data.preimage!).then((hash) =>
                    setVerified(hash === data.paymentHash),
                  );
                }}
              >
                {t.verify}
              </Button>
              {verified === true && <p className="text-sm text-mint">{t.matches}</p>}
              {verified === false && <p className="text-sm text-danger">{t.noMatch}</p>}
            </div>
          </>
        ) : (
          <p className="text-xs text-ink-500">{t.secret}</p>
        )}
      </div>
    </section>
  );
}
