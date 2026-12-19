import type { Metadata } from "next";
import Link from "next/link";
import { NAV, Navbar } from "@/components/landing/Navbar";
import { ProductPreview } from "@/components/landing/ProductPreview";
import { example, exampleText } from "@/components/landing/example";
import { Icon, Logo, STATUS, ghostBtn, primaryBtn } from "@/components/landing/ui";

export const metadata: Metadata = {
  title: "BriefReady: turn vague client requests into clear project briefs",
  description:
    "Paste a client's message. BriefReady checks it, scores how clear it is, quotes the client's own words as evidence and writes the questions to send back. Free, no sign-up.",
  openGraph: {
    title: "BriefReady",
    description: "Turn vague client requests into clear project briefs, with the questions to send back.",
    type: "website",
  },
};

const STEPS = [
  { title: "Paste the request", body: "Exactly as the client sent it." },
  { title: "Review it", body: "10 items marked Confirmed, Unclear or Missing." },
  { title: "Send the questions", body: "Copy them, or share a link for answers." },
];

const FEATURES = [
  { icon: "scan", title: "Requirement check", body: "Pages, budget, deadline and 7 more." },
  { icon: "gauge", title: "Clarity Score", body: "Ready to quote, or not, out of 100." },
  { icon: "quote", title: "Client's own words", body: "Every Confirmed item quotes the message." },
  { icon: "message", title: "Questions", body: "Costliest gaps first, in your tone." },
  { icon: "file", title: "Project brief", body: "Agreed vs still to confirm." },
  { icon: "download", title: "Export", body: "Copy, Markdown or PDF." },
  { icon: "link", title: "Client link", body: "Client answers and approves online." },
  { icon: "shield", title: "Scope check", body: "Flags new asks after approval." },
] as const;

const AUDIENCE = [
  { icon: "user", title: "Freelancers", body: "Quote without guessing." },
  { icon: "code", title: "Developers", body: "A checklist made for apps." },
  { icon: "rocket", title: "Founders", body: "Turn an idea into a priced brief." },
  { icon: "kanban", title: "Project managers", body: "Find gaps before kickoff." },
  { icon: "building", title: "Agencies", body: "Same check on every enquiry." },
] as const;

const FAQ = [
  { q: "Is it free?", a: "Yes. No sign-up." },
  { q: "Is my client's message stored?", a: "No, unless you create a client link (kept 14 days, deletable). Emails and phone numbers are removed before review." },
  { q: "What if the AI is down?", a: "Built-in rules take over, and the page says so." },
  { q: "Hinglish?", a: "Partly. Some phrases, like \u201cnext week tak\u201d, aren't read yet, so check every item." },
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
      <h2 id={`${id}-h`} className="max-w-2xl font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
        {title}
      </h2>
      <div className="mt-10">{children}</div>
    </section>
  );
}

export default function Landing() {
  return (
    <div className="flex min-h-full flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Navbar />

      <main id="main" className="flex-1">
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 overflow-x-clip px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1 text-sm text-muted">
              <span aria-hidden="true">✨</span> AI-Powered Requirement Intelligence
            </p>
            <h1 className="mt-6 font-display text-4xl font-bold leading-[1.05] tracking-tight text-ink sm:text-5xl lg:text-6xl">
              Turn Vague Client Requests Into{" "}
              <span className="bg-gradient-to-r from-link to-cyan bg-clip-text text-transparent">Crystal-Clear Project Briefs.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
              Stop guessing what your clients mean. BriefReady analyzes messy requirements, identifies missing details, and generates structured
              project briefs in seconds.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/workspace" data-testid="hero-cta" className={`${primaryBtn} min-h-12 px-6 text-base`}>
                Analyze Your First Request <span aria-hidden="true">→</span>
              </Link>
              <a href="#features" className={`${ghostBtn} min-h-12 px-6 text-base`}>
                Explore Features
              </a>
            </div>
            <p className="mt-5 text-sm text-muted">Free. No sign-up.</p>
          </div>
          <ProductPreview />
        </section>

        <Section id="how" title="How it works">
          <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative rounded-3xl border border-line bg-surface p-6">
                <span className="flex size-9 items-center justify-center rounded-full border border-link/40 font-display font-bold text-link">{i + 1}</span>
                <h3 className="mt-4 text-lg font-semibold text-ink">{s.title}</h3>
                <p className="mt-2 text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="features" title="Features">
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <li key={f.title} className="group rounded-3xl border border-line bg-surface p-6 transition-colors hover:border-link/50">
                <span className="flex size-10 items-center justify-center rounded-2xl bg-primary/15 text-link">
                  <Icon name={f.icon} />
                </span>
                <h3 className="mt-4 font-semibold text-ink">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="before-after" title="Before and after">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.3fr]">
            <div className="rounded-3xl border border-line bg-surface p-6">
              <h3 className="text-sm font-semibold text-muted">Before</h3>
              <blockquote className="mt-4 border-l-2 border-line pl-4 text-lg leading-relaxed text-ink">{exampleText}</blockquote>
            </div>
            <div className="rounded-3xl border border-line bg-surface p-6">
              <h3 className="text-sm font-semibold text-muted">After</h3>
              <ul className="mt-4 divide-y divide-line">
                {example.checklist.map((c) => (
                  <li key={c.field} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="text-ink">{c.title}</span>
                    <span className="flex min-w-0 items-center gap-3">
                      {c.status === "confirmed" && <q className="truncate text-muted">{c.value}</q>}
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[c.status].bg} ${STATUS[c.status].text}`}>
                        {STATUS[c.status].word}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>

        <Section id="benefits" title="Who it's for">
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {AUDIENCE.map((a) => (
              <li key={a.title} className="rounded-3xl border border-line bg-surface p-5">
                <span className="text-cyan">
                  <Icon name={a.icon} />
                </span>
                <h3 className="mt-3 font-semibold text-ink">{a.title}</h3>
                <p className="mt-1.5 text-sm text-muted">{a.body}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="faq" title="FAQ">
          <div className="max-w-3xl divide-y divide-line rounded-3xl border border-line bg-surface">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-6">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold text-ink">
                  {f.q}
                  <Icon name="chevron" className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" />
                </summary>
                <p className="pb-5 leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="relative overflow-hidden rounded-[32px] border border-line bg-surface px-6 py-14 text-center sm:px-12">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_240px_at_50%_0%,rgb(139_92_246/0.25),transparent)]" />
            <h2 className="relative font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">Stop Guessing. Start Building With Clarity.</h2>
            <Link href="/workspace" data-testid="final-cta" className={`${primaryBtn} relative mt-8 min-h-12 px-6 text-base`}>
              Try BriefReady Free <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-start sm:justify-between sm:px-6">
          <div className="max-w-xs">
            <Logo />
            <p className="mt-3 text-sm text-muted">Clear briefs from vague requests.</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-1 text-sm">
            <Link href="/workspace" className="flex min-h-11 items-center text-muted hover:text-ink">Workspace</Link>
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="flex min-h-11 items-center text-muted hover:text-ink">
                {n.label}
              </a>
            ))}
            <a href="https://github.com/Jeevanmgowda/HackVortex_BreifReady" className="flex min-h-11 items-center text-muted hover:text-ink">
              Source on GitHub
            </a>
          </nav>
        </div>
        <p className="mx-auto max-w-6xl px-4 pb-8 text-xs text-muted sm:px-6">Built for the We Code Coders hackathon.</p>
      </footer>
    </div>
  );
}
