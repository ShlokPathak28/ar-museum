import type { ReactNode } from "react";

const PERKS = [
  { title: "Your stamps follow you", body: "Switch phones and the passport comes with you." },
  { title: "Review what you saw", body: "One review per exhibit, written by someone who was there." },
  { title: "Nothing is locked away", body: "Browsing, 3D and AR never need an account." },
];

/**
 * The frame shared by the sign-in and register pages: what an account is for on
 * the left, the form on the right, both on the page's own 6xl grid so they line
 * up with the title wall above them.
 */
export default function AuthShell({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
      <div className="grid gap-12 lg:grid-cols-[1fr_28rem] lg:gap-20">
        <aside className="order-2 lg:order-1">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-oxblood">
            With an account
          </p>
          <ul className="mt-6 space-y-7">
            {PERKS.map((perk) => (
              <li key={perk.title} className="border-l-2 border-brass pl-5">
                <p className="font-serif text-2xl leading-tight tracking-tight">{perk.title}</p>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">{perk.body}</p>
              </li>
            ))}
          </ul>
        </aside>

        <div className="order-1 lg:order-2">
          <div className="border border-ink/12 bg-paper p-6 shadow-[0_32px_70px_-45px_rgba(22,20,15,0.6)] sm:p-8">
            <h2 className="mb-6 font-serif text-3xl tracking-tight">{heading}</h2>
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}
