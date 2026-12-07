"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Suspense, useState } from "react";
import { db } from "@/lib/db";
import { api } from "@/lib/api";
import { currentChristmasYear } from "@/lib/format";
import { AuthFlow } from "@/components/AuthFlow";
import { AuthShell, Splash } from "@/components/Shells";
import { Button, Field } from "@/components/ui";

export default function NewExchange() {
  return (
    <Suspense fallback={<Splash />}>
      <NewExchangeInner />
    </Suspense>
  );
}

function NewExchangeInner() {
  const { isLoading, user } = db.useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const initialMode = search.get("mode") === "wishlist-only" ? "wishlist-only" : "secret-santa";
  const [groupName, setGroupName] = useState("");
  const [yourName, setYourName] = useState("");
  const [mode, setMode] = useState<"secret-santa" | "wishlist-only">(initialMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (isLoading) return <Splash />;
  if (!user)
    return (
      <AuthShell>
        <AuthFlow
          heading={mode === "wishlist-only" ? "Start your family gift lists" : "Start your exchange"}
          sub="First, confirm your email. You'll be the organizer."
        />
      </AuthShell>
    );

  const year = currentChristmasYear();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!groupName.trim()) return setError('Give your group a name, like "The Miller Family".');
    if (!yourName.trim()) return setError("Enter your name as the family knows you.");
    setBusy(true);
    try {
      const r = await api<{ exchangeId: string }>("createGroup", {
        groupName,
        yourName,
        mode,
        budget: mode === "wishlist-only" ? "" : "50",
        year,
      });
      router.replace(`/x/${r.exchangeId}?tab=organize&created=1`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <form onSubmit={submit}>
        <div className="eyebrow text-coral-2">Christmas {year}</div>
        <h1 className="mt-1 font-display text-[36px] font-semibold leading-tight text-pine">Set up a swap</h1>
        <p className="mt-1 text-[14px] text-muted">
          Create as many separate swaps as you need (family swap, adults-only swap, or gift lists only). Everyone can join multiple swaps with the same email.
        </p>
        <div className="mt-5 grid gap-4">
          <Field label="How is this group using Sealed Santa?">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode("secret-santa")}
                className={`rounded-xl border p-3 text-left transition ${
                  mode === "secret-santa" ? "border-pine bg-pine/[0.06] ring-1 ring-pine" : "border-[var(--line)] bg-white hover:bg-paper"
                }`}
              >
                <div className="text-[13px] font-bold text-pine">Secret Santa + Lists</div>
                <div className="mt-0.5 text-[11.5px] text-muted">Draw names, private envelopes, wishlists &amp; gift chat.</div>
              </button>
              <button
                type="button"
                onClick={() => setMode("wishlist-only")}
                className={`rounded-xl border p-3 text-left transition ${
                  mode === "wishlist-only" ? "border-pine bg-pine/[0.06] ring-1 ring-pine" : "border-[var(--line)] bg-white hover:bg-paper"
                }`}
              >
                <div className="text-[13px] font-bold text-pine">Family Gift Lists Only</div>
                <div className="mt-0.5 text-[11.5px] text-muted">No draw — shared adult &amp; kid lists, no duplicates &amp; secret gift chat.</div>
              </button>
            </div>
          </Field>
          <Field label="Swap or group name" hint='Shows up on every invite (e.g. "Family Swap" or "Adults-Only Swap").'>
            <input className="input" value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Family Christmas Swap" maxLength={60} autoFocus />
          </Field>
          <Field label="Your name">
            <input className="input" value={yourName} onChange={(e) => setYourName(e.target.value)} placeholder="Sarah" maxLength={40} />
          </Field>
          <p className="rounded-xl bg-teal/20 px-3 py-2 text-[12.5px] text-pine ring-1 ring-teal/40">
            Next, a quick setup popup walks you through group size, names, price range, and who can&apos;t draw who.
          </p>
        </div>
        {error ? <p className="mt-3 text-[13px] font-medium text-coral-2">{error}</p> : null}
        <Button type="submit" size="lg" className="mt-6 w-full" loading={busy} icon={<Sparkles className="h-4 w-4 text-gold" />}>
          {mode === "wishlist-only" ? "Create family gift lists" : "Create exchange"}
        </Button>
      </form>
    </AuthShell>
  );
}
