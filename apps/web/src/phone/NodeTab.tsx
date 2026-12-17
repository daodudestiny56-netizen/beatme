/** "My node": start the phone's Fiber node and walk it to "ready to play for bounties". */
import { useState, useSyncExternalStore } from "react";

import { useMessages } from "../i18n/I18n.js";
import { Button } from "../ui/Button.js";
import { ErrorNote, Spinner } from "../ui/kit.js";
import { FAUCET_URL, OPEN_NEEDS } from "./config.js";
import { ckb, useNode } from "./hooks.js";
import { makeInboundRoom, openChannel, startNode } from "./node.js";
import { autoFundingStore, setAutoFundingEnabled } from "./phone-faucet-api.js";

const STEPS = ["start", "fund", "open", "inbound", "ready"] as const;

export function NodeTab() {
  const m = useMessages();
  const t = m.phone.node;
  const node = useNode();
  const autoFunding = useSyncExternalStore(autoFundingStore.subscribe, autoFundingStore.get);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [preferenceError, setPreferenceError] = useState(false);

  const stepIndex = STEPS.indexOf(node.step === "opening" ? "open" : node.step);
  const status = {
    off: t.statusOff,
    loading: t.statusLoading,
    starting: t.statusStarting,
    running: t.statusRunning,
    error: t.statusError,
    "busy-elsewhere": t.statusError,
  }[node.phase];

  const run = (task: () => Promise<void>) => async () => {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!node.address) return;
    try {
      await navigator.clipboard.writeText(node.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // the address is selectable below
    }
  };

  return (
    <div className="space-y-8">
      <section className="surface relative overflow-hidden p-6">
        <div
          className="absolute -top-20 -right-16 size-56 rounded-full bg-mint/10 blur-3xl"
          aria-hidden
        />
        <div className="relative">
          <h1 className="font-display text-2xl font-semibold text-ink-50">{t.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">{t.intro}</p>
          <p className="mt-4 flex items-center gap-2 text-sm text-ink-200">
            {(node.phase === "loading" || node.phase === "starting") && (
              <Spinner className="size-4 text-mint" />
            )}
            <span
              className={`size-2 rounded-full ${node.phase === "running" ? "bg-mint" : node.phase === "error" ? "bg-danger" : "bg-ink-500"}`}
              aria-hidden
            />
            {status}
            {node.phase === "running" && node.startMs !== null && (
              <span className="text-ink-500">· {(node.startMs / 1000).toFixed(1)} s</span>
            )}
          </p>
          {node.phase === "busy-elsewhere" && (
            <p className="mt-3 text-sm text-ink-200">{t.busyElsewhere}</p>
          )}
          {node.error && <ErrorNote error={new Error(node.error)} />}
          {autoFunding.status !== "idle" && (
            <p role="status" className="mt-3 text-sm text-ink-300">
              {autoFunding.status === "claiming"
                ? t.autoFundingClaiming
                : autoFunding.status === "funded"
                  ? t.autoFundingSent
                  : autoFunding.status === "pending"
                    ? t.autoFundingPending
                    : autoFunding.status === "not-configured"
                      ? t.autoFundingNotConfigured
                      : (autoFunding.message ?? t.autoFundingError)}
            </p>
          )}
          {autoFunding.txHash && (
            <a
              href={`https://testnet.explorer.nervos.org/transaction/${autoFunding.txHash}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-xs text-mint underline"
            >
              {t.autoFundingViewTransaction}
            </a>
          )}
          <div className="mt-4 rounded-lg border border-white/10 bg-ink-850 p-3">
            <p className="text-sm text-ink-200">{t.autoFundingIntro}</p>
            <Button
              className="mt-3"
              variant={autoFunding.enabled ? "secondary" : "primary"}
              onClick={() => {
                setPreferenceError(!setAutoFundingEnabled(!autoFunding.enabled));
              }}
            >
              {autoFunding.enabled ? t.autoFundingDisable : t.autoFundingEnable}
            </Button>
            {preferenceError && (
              <p role="status" className="mt-2 text-sm text-danger">
                {t.autoFundingStorageError}
              </p>
            )}
          </div>
          {(node.phase === "off" || node.phase === "error") && (
            <Button className="mt-5" onClick={() => void startNode()}>
              {node.phase === "error" ? t.retry : t.start}
            </Button>
          )}
        </div>
      </section>

      <ol className="space-y-3">
        {STEPS.map((key, i) => {
          const state = i < stepIndex ? "done" : i === stepIndex ? "now" : "later";
          return (
            <li
              key={key}
              className={`rounded-lg border p-4 ${state === "now" ? "border-mint/40 bg-mint/[0.04]" : "border-white/[0.07]"}`}
            >
              <p className="flex items-center gap-3 font-semibold text-ink-50">
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${state === "done" ? "bg-mint text-ink-950" : state === "now" ? "border border-mint/50 text-mint" : "border border-white/15 text-ink-500"}`}
                >
                  {state === "done" ? "✓" : i + 1}
                </span>
                <span className={state === "later" ? "text-ink-500" : ""}>{t.steps[key]}</span>
              </p>

              {state === "now" && key === "fund" && node.address && (
                <div className="mt-4 space-y-3 pl-10">
                  <p className="text-sm text-ink-300">{t.fundIntro}</p>
                  <p className="text-xs text-ink-400">{t.address}</p>
                  <p className="rounded-md border border-white/10 bg-ink-900 p-3 font-mono text-xs break-all text-ink-100 select-all">
                    {node.address}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => void copy()}>
                      {copied ? t.copied : t.copy}
                    </Button>
                    <a
                      href={FAUCET_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold text-mint hover:bg-mint/10"
                    >
                      {t.openFaucet} ↗
                    </a>
                  </div>
                  <p className="text-sm text-ink-200 tabular-nums">
                    {node.onchain === null ? t.checking : t.onchain(ckb(node.onchain))}
                    <span className="text-ink-500"> / {ckb(OPEN_NEEDS)}</span>
                  </p>
                </div>
              )}

              {state === "now" && key === "open" && (
                <div className="mt-4 space-y-3 pl-10">
                  {node.step === "opening" ? (
                    <p className="flex items-center gap-2 text-sm text-ink-200">
                      <Spinner className="size-4 text-mint" />
                      {t.opening(node.channel?.state ?? "…")}
                    </p>
                  ) : (
                    <>
                      <p className="text-sm text-ink-300">{t.openIntro}</p>
                      <Button onClick={() => void run(openChannel)()} disabled={busy}>
                        {busy && <Spinner />}
                        {t.openChannel}
                      </Button>
                    </>
                  )}
                </div>
              )}

              {state === "now" && key === "inbound" && (
                <div className="mt-3 space-y-2 text-sm text-ink-300 sm:pl-10">
                  <Button className="w-full sm:w-auto" aria-busy={busy} aria-describedby="hub-action-detail" disabled={busy || !node.connected} onClick={() => void run(makeInboundRoom)()}>
                    {busy && <Spinner />}
                    {t.sendToHub}
                  </Button>
                  <p id="hub-action-detail" role="status">{!node.connected ? t.notConnected : busy ? t.sendingToHub : t.inboundIntro}</p>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <ErrorNote error={error} />

      {node.channel?.ready && (
        <section>
          <dl className="grid grid-cols-2 gap-2">
            <div className="surface rounded-lg px-4 py-3.5">
              <dt className="text-xs text-ink-400">{t.canSpend}</dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-ink-50 tabular-nums">
                {ckb(node.channel.local)} <span className="text-sm opacity-60">CKB</span>
              </dd>
            </div>
            <div className="surface rounded-lg px-4 py-3.5">
              <dt className="text-xs text-ink-400">{t.canReceive}</dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-mint tabular-nums">
                {ckb(node.channel.remote)} <span className="text-sm opacity-60">CKB</span>
              </dd>
            </div>
          </dl>
        </section>
      )}

      {node.phase === "running" && (
        <section className="space-y-2 border-t border-white/[0.06] pt-6 text-sm text-ink-400">
          <p className="flex items-center gap-2">
            <span
              className={`size-2 rounded-full ${node.connected ? "bg-mint" : "bg-ink-500"}`}
              aria-hidden
            />
            {node.connected ? t.connected : t.notConnected}
          </p>
          <p>
            {t.pubkey}:{" "}
            <span className="font-mono text-xs break-all text-ink-300">{node.pubkey}</span>
          </p>
          <p className="text-xs text-ink-500">{t.keepOpen}</p>
        </section>
      )}
    </div>
  );
}
