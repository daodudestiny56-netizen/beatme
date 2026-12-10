import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { api } from "../api/client.js";
import { useMessages } from "../i18n/I18n.js";
import { Button } from "../ui/Button.js";
import { ErrorNote, Spinner } from "../ui/kit.js";

/** Bounties need an 18+ confirmation (PRD section 12). Shown once, after the first sign-in. */
export function AgeGate() {
  const m = useMessages();
  const queryClient = useQueryClient();
  const [checked, setChecked] = useState(false);
  const confirm = useMutation({
    mutationFn: () => api("confirmAge", { body: { confirmed: true } }),
    onSuccess: ({ me }) => queryClient.setQueryData(["me"], me),
  });

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <p className="eyebrow text-mint">{m.shell.ageGate.eyebrow}</p>
      <h1 className="mt-4 text-3xl font-semibold text-ink-50">{m.shell.ageGate.title}</h1>
      <ul className="mt-6 space-y-3 text-ink-300">
        {m.shell.ageGate.points.map((point) => (
          <li key={point}>• {point}</li>
        ))}
      </ul>
      <label className="surface mt-8 flex cursor-pointer items-start gap-3 p-4">
        <input
          type="checkbox"
          className="mt-0.5 size-5 accent-mint"
          checked={checked}
          onChange={(event) => setChecked(event.target.checked)}
        />
        <span className="text-ink-100">{m.shell.ageGate.confirm}</span>
      </label>
      <Button
        size="lg"
        className="mt-6"
        disabled={!checked || confirm.isPending}
        onClick={() => confirm.mutate()}
      >
        {confirm.isPending && <Spinner />}
        {m.shell.ageGate.continue}
      </Button>
      <div className="mt-4">
        <ErrorNote error={confirm.error} />
      </div>
    </main>
  );
}
