import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG, no optimisation needed */}
      <img src="/logo.svg" alt="" width={48} height={48} />
      <h1 className="text-2xl font-extrabold text-ink">Page not found</h1>
      <p className="max-w-sm text-muted">
        This address doesn&apos;t exist. BriefReady has one page: paste a client request there to review it.
      </p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 font-semibold text-white"
      >
        Go to BriefReady
      </Link>
    </main>
  );
}
