import { formatCkb } from "@beatme/shared";
import qrcode from "qrcode-generator";
import { useState } from "react";

import { useDeposit } from "../api/queries.js";
import { useMessages } from "../i18n/I18n.js";
import { Badge } from "../ui/Badge.js";
import { Button } from "../ui/Button.js";
import { ErrorNote, Sheet, Spinner } from "../ui/kit.js";

const FAUCET_URL = "https://faucet.nervos.org/";

/** The address as a QR code, drawn as SVG squares (no HTML strings). */
function QrCode({ text }: { text: string }) {
  const m = useMessages();
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const cells: string[] = [];
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) if (qr.isDark(row, col)) cells.push(`M${col} ${row}h1v1h-1z`);
  }
  return (
    <svg
      viewBox={`-2 -2 ${n + 4} ${n + 4}`}
      className="size-44 rounded-lg bg-ink-50"
      role="img"
      aria-label={m.wallet.deposit.qrLabel}
      shapeRendering="crispEdges"
    >
      <path d={cells.join("")} fill="#08080a" />
    </svg>
  );
}

/** Fund the game wallet with on-chain CKB, for example from the CKB testnet faucet. */
export function DepositSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const m = useMessages();
  const deposit = useDeposit(open);
  const [copied, setCopied] = useState(false);
  const data = deposit.data;

  return (
    <Sheet open={open} onClose={onClose} title={m.wallet.deposit.title}>
      <p className="text-sm text-ink-300">{m.wallet.deposit.intro}</p>
      {deposit.isPending ? (
        <Spinner className="mt-6 size-6 text-ink-400" />
      ) : data ? (
        <div className="mt-5 space-y-5">
          <div className="flex justify-center">
            <QrCode text={data.address} />
          </div>
          <div>
            <p className="eyebrow text-ink-500">{m.wallet.deposit.addressLabel}</p>
            <p className="mt-2 rounded-md bg-ink-900 p-3 font-mono text-xs break-all text-ink-100">
              {data.address}
            </p>
            <Button
              variant="secondary"
              className="mt-3 w-full"
              onClick={() => {
                void navigator.clipboard.writeText(data.address).then(() => setCopied(true));
              }}
            >
              {copied ? m.wallet.deposit.copied : m.wallet.deposit.copy}
            </Button>
          </div>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-300">
            <li>{m.wallet.deposit.steps.copy}</li>
            <li>
              {m.wallet.deposit.steps.faucetBefore}
              <a className="text-mint underline" href={FAUCET_URL} target="_blank" rel="noreferrer">
                {m.wallet.deposit.steps.faucetLink}
              </a>
              {m.wallet.deposit.steps.faucetAfter}
            </li>
            <li>{m.wallet.deposit.steps.comeBack}</li>
          </ol>
          {data.pending !== "0" && (
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-3 text-sm text-ink-200">
              <Badge tone="white">{m.wallet.deposit.pendingBadge}</Badge>{" "}
              {m.wallet.deposit.pendingNote(formatCkb(data.pending))}
            </div>
          )}
          <p className="flex items-center gap-2 text-xs text-ink-500">
            <Spinner className="size-3" /> {m.wallet.deposit.watching}
          </p>
        </div>
      ) : (
        <div className="mt-4">
          <ErrorNote error={deposit.error} />
        </div>
      )}
    </Sheet>
  );
}
