import { useMessages } from "../i18n/I18n.js";
import { ButtonLink } from "../ui/Button.js";

export function NotFound() {
  const m = useMessages();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="eyebrow text-mint">404</p>
      <h1 className="mt-4 text-3xl font-semibold text-ink-50">{m.landing.notFound.title}</h1>
      <p className="mt-3 text-ink-300">{m.landing.notFound.body}</p>
      <ButtonLink href="/" className="mt-8">
        {m.landing.notFound.back}
      </ButtonLink>
    </main>
  );
}
