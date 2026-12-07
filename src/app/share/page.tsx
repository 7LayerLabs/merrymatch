"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ClipboardCheck, Sparkles } from "lucide-react";
import { Suspense, useEffect } from "react";
import { db } from "@/lib/db";
import { savePendingShare } from "@/lib/shareBuffer";
import { AuthShell, Splash } from "@/components/Shells";
import { Button } from "@/components/ui";

/**
 * PWA Web Share Target receiver (Samsung/Android Share -> Sealed Santa, or iOS Shortcut URL).
 * Saves shared note/link to sessionStorage and forwards straight to the user's wishlist importer.
 */
export default function ShareReceiverPage() {
  return (
    <Suspense fallback={<Splash label="Receiving your wishlist" />}>
      <ShareInner />
    </Suspense>
  );
}

function ShareInner() {
  const search = useSearchParams();
  const router = useRouter();
  const { isLoading, user } = db.useAuth();

  const title = search.get("title") || "";
  const text = search.get("text") || "";
  const url = search.get("url") || "";
  const combined = [title, text, url].map((s) => s.trim()).filter(Boolean).join("\n").trim();

  useEffect(() => {
    if (combined) savePendingShare(combined);
  }, [combined]);

  const { data } = db.useQuery(
    user
      ? { members: { $: { where: { "user.id": user.id } }, group: { exchanges: {} }, exchanges: {} } }
      : null,
  );

  useEffect(() => {
    if (!user || !combined || !data) return;
    const m = (data.members ?? []).find((x) => x.group);
    if (!m) return;
    const mine = (m.exchanges ?? []).slice().sort((a, b) => b.year - a.year);
    const latest = mine[0] ?? (m.group!.exchanges ?? []).slice().sort((a, b) => b.year - a.year)[0];
    if (latest) {
      router.replace(`/x/${latest.id}?tab=list&import=1`);
    }
  }, [user, combined, data, router]);

  if (isLoading) return <Splash label="Opening your wishlist" />;

  return (
    <AuthShell>
      <div className="flex items-center gap-2 text-coral-2">
        <ClipboardCheck className="h-5 w-5" />
        <span className="eyebrow">Shared from your phone</span>
      </div>
      <h1 className="mt-2 font-display text-[32px] font-semibold leading-tight text-pine">
        Ready to add to your wishlist
      </h1>
      <p className="mt-2 text-[14px] text-muted">
        {combined
          ? "We grabbed what you shared. Sign in or open your exchange to review and save it."
          : "Share any Apple Note, Samsung Note, or shopping link into Sealed Santa to import it in one tap."}
      </p>
      {combined ? (
        <pre className="mt-4 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-paper p-3 font-mono text-[12.5px] text-ink ring-1 ring-[var(--line)]">
          {combined}
        </pre>
      ) : null}
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href={user ? "/" : "/login"} className="flex-1">
          <Button className="w-full" icon={<Sparkles className="h-4 w-4 text-gold" />}>
            {user ? "Open my exchange" : "Sign in to save"}
          </Button>
        </Link>
        <Link href="/demo">
          <Button variant="secondary">Try in demo</Button>
        </Link>
      </div>
    </AuthShell>
  );
}
