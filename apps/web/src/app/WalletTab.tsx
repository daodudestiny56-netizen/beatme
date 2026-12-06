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
import { Badge } from "../ui/Badge.js";
import { Button } from "../ui/Button.js";
import { Amount, EmptyState, ErrorNote, Sheet, Spinner } from "../ui/kit.js";
import { DepositSheet } from "./DepositSheet.js";

const KIND: Record<WalletTxnKind, { label: string; sign: "+" | "-" | "" }> = {
  faucet: { label: "Test CKB claimed", sign: "+" },
  deposit: { label: "Deposit", sign: "+" },
  withdraw: { label: "Withdrawn", sign: "-" },
  bounty_locked: { label: "Bounty locked", sign: "" },
  bounty_released: { label: "Bounty released", sign: "" },
  bounty_paid_out: { label: "Bounty paid to opponent", sign: "-" },
  bounty_won: { label: "Bounty won", sign: "+" },
};

function TxnRow({ txn }: { txn: WalletTxn }) {
  const { label, sign } = KIND[txn.kind];
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div>
        <p className="font-medium text-ink-100">{label}</p>
        <p className="text-xs text-ink-500">
          {new Date(txn.createdAt).toLocaleString()}{" "}
          {txn.status !== "succeeded" && `· ${txn.status}`}
          {txn.reference && (
            <>
              {" · "}
              <a
                className="underline hover:text-ink-200"
                href={`https://testnet.explorer.nervos.org/transaction/${txn.reference}`}
                target="_blank"
                rel="noreferrer"
              >
                explorer
              </a>
            </>
          )}
        </p>
      </div>
      <span
        className={`font-display font-medium tabular-nums ${sign === "+" ? "text-mint" : sign === "-" ? "text-ink-300" : "text-ink-400"}`}
      >
        {sign}
        {formatCkb(txn.amount)} CKB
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
        ? `The smallest withdrawal is ${formatCkb(MIN_WITHDRAW)} CKB.`
        : shannons > BigInt(available)
          ? `You have ${formatCkb(available)} CKB available.`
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
    <Sheet open={open} onClose={onClose} title="Withdraw to your wallet">
      <p className="text-sm text-ink-300">
        CKB goes to the address you signed in with, on-chain. Minimum {formatCkb(MIN_WITHDRAW)} CKB.
      </p>
      <div className="relative mt-5">
        <input
          inputMode="decimal"
          value={amount}
          placeholder="0"
          onChange={(e) => setAmount(e.target.value.replace(",", "."))}
          className="h-12 w-full rounded-md border border-white/10 bg-ink-900 px-4 pr-14 font-display text-xl text-ink-50 tabular-nums outline-none focus:border-mint"
          aria-label="Amount in CKB"
        />
        <span className="absolute top-1/2 right-4 -translate-y-1/2 text-sm text-ink-400">CKB</span>
      </div>
      <button className="mt-2 text-sm text-mint" onClick={() => setAmount(formatCkb(available))}>
        Use all {formatCkb(available)} CKB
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
        Withdraw
      </Button>
    </Sheet>
  );
}

export function WalletTab() {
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

  if (me.data?.wallet === "waitlisted") {
    return (
      <EmptyState title="You're on the waiting list">
        Every game wallet is in use right now. Sign in again a little later and you&apos;ll get one.
      </EmptyState>
    );
  }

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
            <p className="eyebrow text-ink-400">Available</p>
            <Badge tone="white">Hosted · Testnet</Badge>
          </div>
          {data ? (
            <p className="mt-3 font-display text-5xl font-medium tracking-[-0.04em] text-ink-50">
              <Amount shannons={data.wallet.available} />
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
              + <Amount shannons={data.wallet.locked} /> locked in bounties
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={() => faucet.mutate()} disabled={faucet.isPending}>
              {faucet.isPending && <Spinner />}
              Claim test CKB
            </Button>
            <Button variant="secondary" onClick={() => setDepositing(true)}>
              Deposit
            </Button>
            <Button variant="secondary" onClick={() => setWithdrawing(true)} disabled={!data}>
              Withdraw
            </Button>
          </div>
          {faucet.isSuccess && (
            <p className="mt-3 text-sm text-mint">100 test CKB added over Fiber.</p>
          )}
          <div className="mt-3">
            <ErrorNote error={faucet.error} />
          </div>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="eyebrow text-ink-400">History</h2>
        {data?.recent.length === 0 ? (
          <div className="mt-3">
            <EmptyState title="Nothing yet">Claim test CKB to get started.</EmptyState>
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
          Signed in as <span className="font-medium text-ink-200">{me.data?.displayName}</span>
        </p>
        <p className="mt-1 font-mono text-xs break-all text-ink-500">{me.data?.address}</p>
        <p className="mt-3 text-xs">
          Your game wallet is hosted by BeatMe on CKB testnet, so it is custodial. Withdraw to your
          own wallet any time.
        </p>
        <Button variant="ghost" className="mt-4 -ml-3" onClick={() => logout.mutate()}>
          Sign out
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
