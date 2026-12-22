"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/frontend/supabaseBrowser";

type Mode = "login" | "signup";

const MIN_PASSWORD = 6;

export function LoginForm() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);

    if (!email.trim()) return setError("Enter your email address.");
    if (password.length < MIN_PASSWORD) {
      return setError(`Password must be at least ${MIN_PASSWORD} characters.`);
    }

    setBusy(true);
    const supabase = createClient();
    const result =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });

    if (result.error) {
      setBusy(false);
      return setError(friendlyError(result.error.message));
    }
    if (!result.data.session) {
      setBusy(false);
      return setError(
        "Account created, but you're not signed in yet. Check your email to confirm it, then log in.",
      );
    }
    // Full page load, not router.replace: the client router may still hold
    // the logged-out redirect for "/" and would never ask the server again.
    window.location.replace("/");
  }

  function switchMode() {
    setMode(mode === "login" ? "signup" : "login");
    setError(null);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1.5">
        <span className="smallcaps text-sm text-parchment-dim">Email</span>
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@example.com"
          className="field"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="smallcaps text-sm text-parchment-dim">Password</span>
        <input
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="field"
        />
        {mode === "signup" && (
          <span className="text-sm italic text-ash">At least {MIN_PASSWORD} characters.</span>
        )}
      </label>

      {error && (
        <p role="alert" className="border-l-2 border-blood-bright bg-blood/15 px-3 py-2 text-[0.95rem] text-parchment">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="btn-seal mt-1"
      >
        {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
      </button>

      <p className="text-center text-[0.95rem] text-ash">
        {mode === "login" ? "New here?" : "Already have an account?"}{" "}
        <button type="button" onClick={switchMode} className="text-gold-bright underline decoration-gold/50 underline-offset-4 hover:text-parchment">
          {mode === "login" ? "Create an account" : "Log in"}
        </button>
      </p>
    </form>
  );
}

function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email or password is wrong. Try again.";
  if (m.includes("already registered")) return "That email already has an account. Log in instead.";
  if (m.includes("rate limit")) return "Too many attempts. Wait a minute and try again.";
  return message;
}
