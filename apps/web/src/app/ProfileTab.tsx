/** The player's profile: name, record, and settings (language, account, sign out). */
import { DisplayNameSchema, formatCkb } from "@beatme/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { api } from "../api/client.js";
import { useMe, useMyStats } from "../api/queries.js";
import { signOut } from "../auth/signIn.js";
import { useI18n } from "../i18n/I18n.js";
import { LanguageList } from "../i18n/LanguagePicker.js";
import { Button } from "../ui/Button.js";
import { Avatar, ErrorNote, Spinner } from "../ui/kit.js";

const shortAddress = (address: string) => `${address.slice(0, 10)}…${address.slice(-6)}`;

export function ProfileTab() {
  const { m, lang } = useI18n();
  const queryClient = useQueryClient();
  const me = useMe();
  const stats = useMyStats();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const rename = useMutation({
    mutationFn: (displayName: string) => api("updateProfile", { body: { displayName } }),
    onSuccess: ({ me: updated }) => {
      queryClient.setQueryData(["me"], updated);
      // Names show on bounties and in games.
      void queryClient.invalidateQueries({ queryKey: ["bounties"] });
      setEditing(false);
      setSaved(true);
    },
  });
  const logout = useMutation({
    mutationFn: signOut,
    onSettled: () => {
      queryClient.clear();
      queryClient.setQueryData(["me"], null);
    },
  });

  useEffect(() => {
    if (!copied && !saved) return;
    const timer = setTimeout(() => {
      setCopied(false);
      setSaved(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, [copied, saved]);

  if (!me.data) return null;
  const user = me.data;
  const nameCheck = DisplayNameSchema.safeParse(name);
  // Where the browser has no month names for the language, a numeric date reads better than
  // falling back to English ones.
  const locale = lang === "pcm" ? "en-NG" : lang;
  const since = new Date(user.createdAt).toLocaleDateString(
    locale,
    Intl.DateTimeFormat.supportedLocalesOf(locale).length > 0
      ? { month: "long", year: "numeric" }
      : { month: "2-digit", year: "numeric" },
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(user.address);
      setCopied(true);
    } catch {
      // Clipboard blocked: the full address is still selectable below.
    }
  };

  const record = stats.data;
  const winRate =
    record && record.won + record.lost > 0
      ? Math.round((record.won / (record.won + record.lost)) * 100)
      : null;

  return (
    <div className="space-y-10">
      <section className="surface relative overflow-hidden p-6">
        <div
          className="absolute -top-20 -right-16 size-56 rounded-full bg-mint/10 blur-3xl"
          aria-hidden
        />
        <div className="relative flex items-start gap-4">
          <Avatar name={user.displayName} id={user.id} size={56} />
          <div className="min-w-0 flex-1">
            {editing ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (nameCheck.success) rename.mutate(nameCheck.data);
                }}
              >
                <label className="block">
                  <span className="eyebrow text-ink-400">{m.profile.nameLabel}</span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={24}
                    autoFocus
                    className="mt-2 h-11 w-full rounded-md border border-white/10 bg-ink-900 px-3 font-display text-lg font-semibold text-ink-50 outline-none focus:border-mint"
                  />
                </label>
                <p className="mt-2 text-xs text-ink-400">{m.profile.nameHint}</p>
                <div className="mt-3 flex gap-2">
                  <Button type="submit" disabled={!nameCheck.success || rename.isPending}>
                    {rename.isPending && <Spinner />}
                    {m.profile.save}
                  </Button>
                  <Button
                    type="button"

                    variant="ghost"
                    onClick={() => {
                      setEditing(false);
                      rename.reset();
                    }}
                  >
                    {m.profile.cancel}
                  </Button>
                </div>
                <div className="mt-3">
                  <ErrorNote error={rename.error} />
                </div>
              </form>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-display text-2xl font-semibold text-ink-50">
                    {user.displayName}
                  </h1>
                  <button
                    type="button"
                    onClick={() => {
                      setName(user.displayName);
                      setEditing(true);
                    }}
                    className="rounded-md p-1.5 text-ink-400 transition hover:bg-white/5 hover:text-ink-50"
                    aria-label={m.profile.edit}
                    title={m.profile.edit}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="size-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden
                    >
                      <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
                    </svg>
                  </button>
                  {saved && <span className="text-xs text-mint">{m.profile.saved}</span>}
                </div>
                <p className="mt-1 text-sm text-ink-400">{m.profile.memberSince(since)}</p>
                <button
                  type="button"
                  onClick={() => void copy()}
                  className="mt-3 inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-xs text-ink-300 transition hover:border-white/25 hover:text-ink-50"
                  aria-label={m.profile.copyAddress}
                >
                  {shortAddress(user.address)}
                  <span className="font-sans text-[11px] font-semibold text-mint">
                    {copied ? m.profile.copied : m.profile.copyAddress}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      <section>
        <h2 className="eyebrow text-ink-400">{m.profile.record.title}</h2>
        {stats.isPending ? (
          <Spinner className="mt-4 size-6 text-ink-400" />
        ) : stats.error ? (
          <div className="mt-3">
            <ErrorNote error={stats.error} />
          </div>
        ) : record?.played === 0 ? (
          <p className="mt-3 text-sm text-ink-400">{m.profile.record.none}</p>
        ) : record ? (
          <>
            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label={m.profile.record.played} value={String(record.played)} />
              <Stat label={m.profile.record.won} value={String(record.won)} accent />
              <Stat label={m.profile.record.lost} value={String(record.lost)} />
              <Stat label={m.profile.record.drawn} value={String(record.drawn)} />
            </dl>
            <dl className="mt-2 grid grid-cols-2 gap-2">
              <Stat
                label={m.profile.record.winRate}
                value={winRate === null ? "–" : `${winRate}%`}
              />
              <Stat
                label={m.profile.record.earned}
                value={`${formatCkb(record.earned)} CKB`}
                accent={record.earned !== "0"}
              />
            </dl>
          </>
        ) : null}
      </section>

      <section>
        <h2 className="eyebrow text-ink-400">{m.profile.settings.title}</h2>
        <div className="mt-4">
          <p className="font-semibold text-ink-50">{m.profile.settings.language}</p>
          <p className="mt-1 text-sm text-ink-400">{m.profile.settings.languageHint}</p>
          <div className="mt-3">
            <LanguageList />
          </div>
        </div>

        <div className="mt-8">
          <p className="font-semibold text-ink-50">{m.profile.settings.account}</p>
          <dl className="mt-3 divide-y divide-white/[0.06] rounded-lg border border-white/[0.08] text-sm">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-ink-400">{m.profile.settings.network}</dt>
              <dd className="text-ink-100">{m.profile.settings.networkValue}</dd>
            </div>
            <div className="px-4 py-3">
              <dt className="sr-only">{m.profile.copyAddress}</dt>
              <dd className="font-mono text-xs break-all text-ink-400">{user.address}</dd>
            </div>
          </dl>
          <Button
            variant="secondary"
            className="mt-4"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            {logout.isPending && <Spinner />}
            {m.profile.settings.signOut}
          </Button>
          <p className="mt-2 text-xs text-ink-500">{m.profile.settings.signOutHint}</p>
        </div>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="surface surface-lift rounded-lg px-4 py-3.5">
      <dt className="text-xs text-ink-400">{label}</dt>
      <dd
        className={`mt-1 font-display text-2xl font-semibold tabular-nums ${accent ? "text-mint" : "text-ink-50"}`}
      >
        {value}
      </dd>
    </div>
  );
}
