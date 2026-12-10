import {
  MIN_WITHDRAW,
  ckbToShannons,
  formatCkb,
  type WalletTxn,
  type WalletTxnKind,
} from "@beatme/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { api } from "../api/client.js";
import { useMe, useWallet } from "../api/queries.js";
import { signOut } from "../auth/signIn.js";
import { useMessages } from "../i18n/I18n.js";
import { Badge } from "../ui/Badge.js";
import { Button } from "../ui/Button.js";
import { Amount, EmptyState, ErrorNote, Sheet, Spinner } from "../ui/kit.js";
import { DepositSheet } from "./DepositSheet.js";

const SIGN: Record<WalletTxnKind, "+" | "-" | ""> = {
  faucet: "+",
  deposit: "+",
  withdraw: "-",
  bounty_locked: "",
  bounty_released: "",
  bounty_paid_out: "-",
  bounty_won: "+",
};

function TxnRow({ txn }: { txn: WalletTxn }) {
  const m = useMessages();
  const label = m.wallet.history.kinds[txn.kind];
  const sign = SIGN[txn.kind];
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div>
        <p className="font-medium text-ink-100">{label}</p>
        <p className="text-xs text-ink-500">
          {new Date(txn.createdAt).toLocaleString()}{" "}
          {txn.status !== "succeeded" && `· ${m.wallet.history.statuses[txn.status]}`}
          {txn.reference && (
            <>
              {" · "}
              <a
                className="underline hover:text-ink-200"
                href={`https://testnet.explorer.nervos.org/transaction/${txn.reference}`}
                target="_blank"
                rel="noreferrer"
              >
                {m.wallet.history.explorer}
              </a>
            </>
          )}
        </p>
      </div>
      <span
        className={`font-display font-medium tabular-nums ${sign === "+" ? "text-mint" : sign === "-" ? "text-ink-300" : "text-ink-400"}`}
      >
        {m.wallet.history.amount(sign, formatCkb(txn.amount))}
      </span>
    </li>
  );
}

function WithdrawSheet({
  open,
  onClose,
  available,
}: {
  open: boolean;
  onClose: () => void;
  available: string;
}) {
  const m = useMessages();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  let shannons: bigint | null = null;
  try {
    shannons = amount ? ckbToShannons(amount) : null;
  } catch {
    shannons = null;
  }
  const problem =
    shannons === null
      ? null
      : shannons < MIN_WITHDRAW
        ? m.wallet.withdraw.tooSmall(formatCkb(MIN_WITHDRAW))
        : shannons > BigInt(available)
          ? m.wallet.withdraw.tooLarge(formatCkb(available))
          : null;
  const withdraw = useMutation({
    mutationFn: () => api("withdraw", { body: { amount: shannons!.toString() } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["wallet"] });
      setAmount("");
      onClose();
    },
  });
  return (
    <Sheet open={open} onClose={onClose} title={m.wallet.withdraw.title}>
      <p className="text-sm text-ink-300">{m.wallet.withdraw.intro(formatCkb(MIN_WITHDRAW))}</p>
      <div className="relative mt-5">
        <input
          inputMode="decimal"
          value={amount}
          placeholder={m.wallet.withdraw.amountPlaceholder}
          onChange={(e) => setAmount(e.target.value.replace(",", "."))}
          className="h-12 w-full rounded-md border border-white/10 bg-ink-900 px-4 pr-14 font-display text-xl text-ink-50 tabular-nums outline-none focus:border-mint"
          aria-label={m.wallet.withdraw.amountLabel}
        />
        <span className="absolute top-1/2 right-4 -translate-y-1/2 text-sm text-ink-400">
          {m.wallet.withdraw.unit}
        </span>
      </div>
      <button className="mt-2 text-sm text-mint" onClick={() => setAmount(formatCkb(available))}>
        {m.wallet.withdraw.useAll(formatCkb(available))}
      </button>
      {problem && <p className="mt-3 text-sm text-ink-100">{problem}</p>}
      <div className="mt-3">
        <ErrorNote error={withdraw.error} />
      </div>
      <Button
        size="lg"
        className="mt-5 w-full"
        disabled={!shannons || problem !== null || withdraw.isPending}
        onClick={() => withdraw.mutate()}
      >
        {withdraw.isPending && <Spinner />}
        {m.wallet.withdraw.submit}
      </Button>
    </Sheet>
  );
}

export function WalletTab() {
  const m = useMessages();
  const queryClient = useQueryClient();
  const me = useMe();
  const wallet = useWallet();
  const [withdrawing, setWithdrawing] = useState(false);
  const [depositing, setDepositing] = useState(false);
  const faucet = useMutation({
    mutationFn: () => api("faucet"),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["wallet"] }),
  });
  const logout = useMutation({
    mutationFn: signOut,
    onSettled: () => {
      queryClient.clear();
      queryClient.setQueryData(["me"], null);
    },
  });

  const data = wallet.data;
  return (
    <>
      <section className="surface relative overflow-hidden p-6">
        <div
          className="absolute -top-20 -right-16 size-56 rounded-full bg-mint/10 blur-3xl"
          aria-hidden
        />
        <div className="relative">
          <div className="flex items-center justify-between">
            <p className="eyebrow text-ink-400">{m.wallet.balance.available}</p>
            <Badge tone="white">{m.wallet.balance.hostedBadge}</Badge>
          </div>
          {data ? (
            <p className="mt-3 font-display text-5xl font-medium tracking-[-0.04em] text-ink-50">
              <Amount shannons={data.wallet.available} balance />
            </p>
          ) : wallet.isPending ? (
            <Spinner className="mt-4 size-6 text-ink-400" />
          ) : (
            <div className="mt-3">
              <ErrorNote error={wallet.error} />
            </div>
          )}
          {data && data.wallet.locked !== "0" && (
            <p className="mt-2 text-sm text-ink-300">
              {m.wallet.balance.lockedBefore}
              <Amount shannons={data.wallet.locked} />
              {m.wallet.balance.lockedAfter}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={() => faucet.mutate()} disabled={faucet.isPending}>
              {faucet.isPending && <Spinner />}
              {m.wallet.balance.claimTestCkb}
            </Button>
            <Button variant="secondary" onClick={() => setDepositing(true)}>
              {m.wallet.balance.deposit}
            </Button>
            <Button variant="secondary" onClick={() => setWithdrawing(true)} disabled={!data}>
              {m.wallet.balance.withdraw}
            </Button>
          </div>
          {faucet.isSuccess && (
            <p className="mt-3 text-sm text-mint">{m.wallet.balance.faucetSuccess}</p>
          )}
          <div className="mt-3">
            <ErrorNote error={faucet.error} />
          </div>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="eyebrow text-ink-400">{m.wallet.history.title}</h2>
        {data?.recent.length === 0 ? (
          <div className="mt-3">
            <EmptyState title={m.wallet.history.emptyTitle}>
              {m.wallet.history.emptyBody}
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-white/[0.06]">
            {data?.recent.map((txn) => (
              <TxnRow key={txn.id} txn={txn} />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10 border-t border-white/[0.06] pt-6 text-sm text-ink-400">
        <p>
          {m.wallet.account.signedInBefore}
          <span className="font-medium text-ink-200">{me.data?.displayName}</span>
          {m.wallet.account.signedInAfter}
        </p>
        <p className="mt-1 font-mono text-xs break-all text-ink-500">{me.data?.address}</p>
        <p className="mt-3 text-xs">{m.wallet.account.custodialNote}</p>
        <Button variant="ghost" className="mt-4 -ml-3" onClick={() => logout.mutate()}>
          {m.wallet.account.signOut}
        </Button>
      </section>

      <DepositSheet
        open={depositing}
        onClose={() => {
          setDepositing(false);
          void queryClient.invalidateQueries({ queryKey: ["wallet"] });
        }}
      />
      {data && (
        <WithdrawSheet
          open={withdrawing}
          onClose={() => setWithdrawing(false)}
          available={data.wallet.available}
        />
      )}
    </>
  );
}
