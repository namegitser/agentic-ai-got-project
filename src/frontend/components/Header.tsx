"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ScalesEmblem } from "@/frontend/components/Emblems";
import { createClient } from "@/frontend/supabaseBrowser";

// Top bar: the court's name, the two places you can go, who is signed
// in, and leaving. Hidden on the login page.
export function Header() {
  const pathname = usePathname();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    if (pathname === "/login") return;
    createClient()
      .auth.getUser()
      .then(({ data }) => setEmail(data.user?.email ?? null));
  }, [pathname]);

  if (pathname === "/login") return null;

  async function logout() {
    await createClient().auth.signOut();
    // Full page load so no page cached while signed in is reused.
    window.location.replace("/login");
  }

  const link = (href: string, label: string) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return (
      <Link
        href={href}
        className={`smallcaps transition-colors ${active ? "text-gold-bright" : "text-parchment-dim hover:text-parchment"}`}
      >
        {label}
      </Link>
    );
  };

  return (
    <header className="border-b border-rule/70 bg-iron/80">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-3">
        <Link href="/" className="flex items-center gap-2 text-parchment">
          <ScalesEmblem className="h-6 w-6 text-gold" />
          <span className="gilt font-display text-lg tracking-[0.12em]">THE TRIBUNAL</span>
        </Link>
        <nav className="flex items-center gap-5 text-[0.95rem]">
          {link("/", "New trial")}
          {link("/runs", "My trials")}
          <span className="hidden h-4 w-px bg-rule sm:block" />
          {email && <span className="hidden text-sm italic text-ash sm:inline">{email}</span>}
          <button type="button" onClick={logout} className="smallcaps text-parchment-dim hover:text-blood-bright">
            Log out
          </button>
        </nav>
      </div>
    </header>
  );
}
