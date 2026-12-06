import { ButtonLink } from "../ui/Button.js";

export function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="eyebrow text-mint">404</p>
      <h1 className="mt-4 text-3xl font-semibold text-ink-50">That square is empty.</h1>
      <p className="mt-3 text-ink-300">The page you were looking for isn&apos;t here.</p>
      <ButtonLink href="/" className="mt-8">
        Back to BeatMe
      </ButtonLink>
    </main>
  );
}
