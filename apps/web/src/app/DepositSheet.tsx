import { formatCkb } from "@beatme/shared";
import qrcode from "qrcode-generator";
import { useState } from "react";

import { useDeposit } from "../api/queries.js";
import { Badge } from "../ui/Badge.js";
import { Button } from "../ui/Button.js";
import { ErrorNote, Sheet, Spinner } from "../ui/kit.js";

const FAUCET_URL = "https://faucet.nervos.org/";

/** The address as a QR code, drawn as SVG squares (no HTML strings). */
function QrCode({ text }: { text: string }) {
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
      aria-label="QR code of your deposit address"
      shapeRendering="crispEdges"
    >
      <path d={cells.join("")} fill="#08080a" />
    </svg>
  );
}

/** Fund the game wallet with on-chain CKB, for example from the CKB testnet faucet. */
export function DepositSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const deposit = useDeposit(open);
  const [copied, setCopied] = useState(false);
  const data = deposit.data;

  return (
    <Sheet open={open} onClose={onClose} title="Deposit CKB">
      <p className="text-sm text-ink-300">
        Send testnet CKB to your own deposit address. It is added to your game wallet within a
        minute of arriving.
      </p>
      {deposit.isPending ? (
        <Spinner className="mt-6 size-6 text-ink-400" />
      ) : data ? (
        <div className="mt-5 space-y-5">
          <div className="flex justify-center">
            <QrCode text={data.address} />
          </div>
          <div>
            <p className="eyebrow text-ink-500">Your deposit address</p>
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
              {copied ? "Copied" : "Copy address"}
            </Button>
          </div>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-300">
            <li>Copy your deposit address.</li>
            <li>
              Open the{" "}
              <a className="text-mint underline" href={FAUCET_URL} target="_blank" rel="noreferrer">
                CKB testnet faucet
              </a>
              , paste it and claim.
            </li>
            <li>Come back here: we check for it every few seconds.</li>
          </ol>
          {data.pending !== "0" && (
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-3 text-sm text-ink-200">
              <Badge tone="white">Pending</Badge> {formatCkb(data.pending)} CKB arrived but does not
              fit in your game wallet yet. It is added automatically as soon as there is room.
            </div>
          )}
          <p className="flex items-center gap-2 text-xs text-ink-500">
            <Spinner className="size-3" /> Watching for deposits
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
