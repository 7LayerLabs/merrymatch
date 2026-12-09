"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { db } from "@/lib/db";
import { AuthFlow } from "@/components/AuthFlow";
import { AuthShell, Splash } from "@/components/Shells";

export default function LoginPage() {
  return (
    <Suspense fallback={<Splash />}>
      <LoginInner />
    </Suspense>
  );
}

function LoginInner() {
  const { isLoading, user } = db.useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const initialCode = search.get("code") || undefined;

  useEffect(() => {
    if (user) router.replace("/");
  }, [user, router]);

  if (isLoading || user) return <Splash />;
  return (
    <AuthShell>
      <AuthFlow
        initialSecretCode={initialCode}
        heading="Welcome back"
        sub="Sign in with Google, an email code, or a secret code from your organizer."
      />
      <p className="mt-6 border-t border-[var(--line)] pt-4 text-[12.5px] text-muted">
        Don&apos;t have an email? Ask your organizer for your secret code (like <span className="font-semibold text-pine">SNOW-4829</span>) and tap{" "}
        <span className="font-semibold text-pine">Sign in with a secret code</span> above.
      </p>
    </AuthShell>
  );
}
