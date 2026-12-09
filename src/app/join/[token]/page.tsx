"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Mail, Sparkles } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { db } from "@/lib/db";
import { api } from "@/lib/api";
import { firstName, isEmail } from "@/lib/format";
import { AuthFlow } from "@/components/AuthFlow";
import { GoldenExpressTicket } from "@/components/motion/NorthPoleScenes";
import { AuthShell, Splash } from "@/components/Shells";
import { Button, Field } from "@/components/ui";

type Info = { name: string; groupName: string; year: number | null; email: string | null; used: boolean };

const GOOGLE_CLIENT_NAME = process.env.NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT || "google-web";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 shrink-0" aria-hidden>
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.02c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.12A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27a7.2 7.2 0 0 1 0-4.54V6.61H1.28a12 12 0 0 0 0 10.78l4-3.12Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.78c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.12C6.23 6.89 8.88 4.78 12 4.78Z"
      />
    </svg>
  );
}

export default function JoinPage() {
  return (
    <Suspense fallback={<Splash label="Opening your invite" />}>
      <JoinInner />
    </Suspense>
  );
}

function JoinInner() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const { isLoading: authLoading, user } = db.useAuth();
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState("");
  const [claimError, setClaimError] = useState("");
  const [email, setEmail] = useState("");
  const [joining, setJoining] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const claiming = useRef(false);

  useEffect(() => {
    api<Info>("inviteInfo", { token })
      .then((data) => {
        setInfo(data);
        if (data.email) setEmail(data.email);
      })
      .catch((e) => setError(e.message));
  }, [token]);

  useEffect(() => {
    if (!user || !info || claiming.current) return;
    claiming.current = true;
    api<{ exchangeId: string | null }>("claimInvite", { token })
      .then((r) => router.replace(r.exchangeId ? `/x/${r.exchangeId}?welcome=1` : "/"))
      .catch((e) => {
        setClaimError(e.message);
        claiming.current = false;
      });
  }, [user, info, token, router]);

  const handleInstantJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (joining) return;
    const clean = (info?.email || email).trim().toLowerCase();
    if (clean && !isEmail(clean)) {
      setFormError("That email doesn't look right — fix it, or leave it blank if you don't use email.");
      return;
    }
    setJoining(true);
    setFormError("");
    try {
      const r = await api<{
        instant: boolean;
        requiresVerification?: boolean;
        token?: string;
        exchangeId?: string | null;
      }>("instantClaimInvite", { token, email: clean || undefined });

      if (r.instant && r.token) {
        claiming.current = true;
        await db.auth.signInWithToken(r.token);
        router.replace(r.exchangeId ? `/x/${r.exchangeId}?welcome=1` : "/");
        return;
      }

      if (r.requiresVerification) {
        setEmail(clean);
        setNeedsVerification(true);
        setJoining(false);
        return;
      }

      setFormError("Couldn't complete sign-in. Try Continue with Google below.");
      setJoining(false);
    } catch (err) {
      setFormError((err as Error).message || "That didn't work. Please try again.");
      setJoining(false);
    }
  };

  const signInWithGoogle = () => {
    setFormError("");
    setGoogleBusy(true);
    try {
      const url = db.auth.createAuthorizationURL({
        clientName: GOOGLE_CLIENT_NAME,
        redirectURL: window.location.href,
      });
      window.location.href = url;
    } catch (err) {
      setFormError((err as Error).message || "Could not open Google sign-in.");
      setGoogleBusy(false);
    }
  };

  if (error)
    return (
      <AuthShell>
        <h1 className="font-display text-[24px] font-semibold text-pine">This invite isn&apos;t working</h1>
        <p className="mt-2 text-[14px] text-muted">{error}</p>
        <p className="mt-4 text-[14px] text-muted">Already joined before? Just sign in with your email.</p>
        <Link href="/login" className="mt-5 block">
          <Button className="w-full">Sign in</Button>
        </Link>
      </AuthShell>
    );

  if (!info || authLoading) return <Splash label="Opening your invite" />;

  if (user && !claimError) return <Splash label="Joining" />;

  if (claimError)
    return (
      <AuthShell>
        <h1 className="font-display text-[24px] font-semibold text-pine">Almost there</h1>
        <p className="mt-2 text-[14px] text-ink/80">{claimError}</p>
        <div className="mt-5 flex flex-col gap-2">
          <Button variant="secondary" onClick={() => db.auth.signOut().then(() => setClaimError(""))}>
            Sign in with a different email
          </Button>
          <Link href="/">
            <Button variant="ghost" className="w-full">
              Go to my exchanges
            </Button>
          </Link>
        </div>
      </AuthShell>
    );

  if (info.used)
    return (
      <AuthShell>
        <h1 className="font-display text-[24px] font-semibold text-pine">This invite was already used</h1>
        <p className="mt-2 text-[14px] text-muted">
          If that was you, just sign in with your email. If it wasn&apos;t, let your organizer know so they can sort it out.
        </p>
        <Link href="/login" className="mt-5 block">
          <Button className="w-full">Sign in</Button>
        </Link>
      </AuthShell>
    );

  return (
    <AuthShell
      aside={
        <GoldenExpressTicket
          guestName={firstName(info.name)}
          groupName={info.groupName}
          year={info.year}
        />
      }
    >
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative mb-6 overflow-hidden rounded-2xl border border-[#b47c28] bg-gradient-to-br from-[#fae8b4] via-[#edbd62] to-[#d49238] p-4 text-pine-3 shadow-sm"
      >
        <span className="absolute -left-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-card" aria-hidden />
        <span className="absolute -right-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-card" aria-hidden />
        <div className="font-engraved text-[9.5px] font-bold uppercase text-[#7c4d12]">
          Golden Invite · {info.year ? `Christmas ${info.year}` : "North Pole Express"}
        </div>
        <div className="mt-1 font-display text-[22px] font-bold leading-tight text-pine-3">
          Hi {firstName(info.name)}! Join {info.groupName}
        </div>
      </motion.div>

      {needsVerification ? (
        <AuthFlow
          lockedEmail={info.email}
          defaultEmail={email}
          heading="Confirm your account"
          sub="You already have a Sealed Santa account with this email — confirm with Google or a quick 6-digit code to join."
        />
      ) : (
        <form onSubmit={handleInstantJoin}>
          <h1 className="font-display text-[26px] font-semibold text-pine">You&apos;re invited!</h1>
          <p className="mt-1 text-[14px] text-muted">
            Tap below to open your envelope right away — no password or email code needed.
          </p>

          <Field
            label={info.email ? "Your email" : "Your email (optional)"}
            hint={info.email ? undefined : "No email? Just leave this blank and tap Join below."}
            className="mt-5"
          >
            <input
              className="input"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={info.email ?? email}
              readOnly={!!info.email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com (optional)"
              autoFocus
            />
          </Field>

          {formError ? <p className="mt-2 text-[13px] font-medium text-coral-2">{formError}</p> : null}

          <Button
            type="submit"
            size="lg"
            variant="primary"
            className="mt-4 w-full"
            loading={joining}
            disabled={googleBusy}
            icon={<Sparkles className="h-4 w-4 text-gold" />}
          >
            Join &amp; open my envelope
          </Button>

          <div className="my-4 flex items-center gap-3 text-[12px] font-medium text-muted">
            <div className="h-px flex-1 bg-[var(--line)]" />
            <span>or sign in with Google</span>
            <div className="h-px flex-1 bg-[var(--line)]" />
          </div>

          <button
            type="button"
            disabled={joining || googleBusy}
            onClick={signInWithGoogle}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-[var(--line-2)] bg-white px-4 py-3 text-[14.5px] font-semibold text-ink shadow-xs transition hover:-translate-y-0.5 hover:border-pine/30 hover:bg-[#fffdf9] hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
          >
            <GoogleMark />
            <span>{googleBusy ? "Connecting to Google..." : "Continue with Google"}</span>
          </button>

          <button
            type="button"
            onClick={() => setNeedsVerification(true)}
            className="mt-4 flex w-full items-center justify-center gap-1.5 text-[12.5px] font-semibold text-muted hover:text-pine"
          >
            <Mail className="h-3.5 w-3.5" /> Prefer a 6-digit email code instead?
          </button>
        </form>
      )}
    </AuthShell>
  );
}
