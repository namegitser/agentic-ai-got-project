import type { Metadata } from "next";
import { Embers, ThroneOfBlades } from "@/frontend/components/Emblems";
import { LoginForm } from "@/frontend/forms/LoginForm";

export const metadata: Metadata = { title: "Log in · The Tribunal" };

export default function LoginPage() {
  return (
    <main className="relative mx-auto grid w-full max-w-5xl flex-1 items-center gap-12 px-6 py-16 md:grid-cols-[1.1fr_0.9fr]">
      <section className="relative flex flex-col items-center gap-5 text-center md:items-start md:text-left">
        <div className="relative w-full max-w-xs self-center">
          <Embers />
          <ThroneOfBlades className="relative w-full drop-shadow-[0_10px_30px_rgba(0,0,0,0.8)]" />
        </div>
        <h1 className="gilt font-display text-4xl leading-tight tracking-[0.12em] md:text-5xl">
          The Tribunal
        </h1>
        <p className="max-w-md text-lg text-parchment-dim">
          Was Jon Snow right to kill Daenerys? Four AI lawyers argue the case. Three AI judges
          each decide on their own.
        </p>
        <p className="max-w-md italic text-ash">
          You see all three answers side by side. They are never added up into one.
        </p>
      </section>

      <section className="sheet banner-top flex flex-col gap-5 p-8">
        <h2 className="font-display text-xl tracking-wider text-gold-bright">Log in</h2>
        <LoginForm />
      </section>
    </main>
  );
}
