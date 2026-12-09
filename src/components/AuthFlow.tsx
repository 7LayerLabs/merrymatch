"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, KeyRound, Mail, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { db } from "@/lib/db";
import { isEmail } from "@/lib/format";
import { Button, Field } from "./ui";

function friendly(e: unknown): string {
  const body = (e as { body?: { message?: string; hint?: { errors?: Array<{ message?: string }> } }; message?: string })?.body;
  const msg = String(body?.message ?? body?.hint?.errors?.[0]?.message ?? (e as Error)?.message ?? "");
  if (/expired|invalid|incorrect|not found|record-not-found/i.test(msg)) {
    return "That code didn't match or expired. Make sure you're entering the newest 6-digit email code for this exact email, or tap Send a new code.";
  }
  if (/rate|too many/i.test(msg)) return "Too many tries. Wait a minute, then try again.";
  if (/network|fetch/i.test(msg)) return "We couldn't reach Sealed Santa. Check your connection.";
  return msg || "That didn't work. Please try again.";
}

const PENDING_KEY = "ss_pending_code_v1";

function readPending(lockedEmail?: string | null): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { email?: string; at?: number };
    if (!parsed.email || !parsed.at || Date.now() - parsed.at > 15 * 60 * 1000) return null;
    if (lockedEmail && parsed.email.toLowerCase() !== lockedEmail.toLowerCase()) return null;
    return parsed.email;
  } catch {
    return null;
  }
}

function savePending(email: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (!email) window.sessionStorage.removeItem(PENDING_KEY);
    else window.sessionStorage.setItem(PENDING_KEY, JSON.stringify({ email, at: Date.now() }));
  } catch {
    /* ignore private mode storage limits */
  }
}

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

export function AuthFlow({
  lockedEmail,
  defaultEmail,
  initialSecretCode,
  heading = "Sign in",
  sub = "One tap with Google, an email code, or a secret code from your organizer.",
}: {
  lockedEmail?: string | null;
  defaultEmail?: string;
  initialSecretCode?: string;
  heading?: string;
  sub?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(lockedEmail ?? defaultEmail ?? "");
  const [step, setStep] = useState<"email" | "code" | "secret">(initialSecretCode ? "secret" : "email");
  const [code, setCode] = useState("");
  const [secretCode, setSecretCode] = useState(initialSecretCode ?? "");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentNote, setSentNote] = useState("");
  const [resent, setResent] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const secretRef = useRef<HTMLInputElement>(null);
  const verifyingRef = useRef(false);

  // Restore pending code screen if iPhone/Safari reloaded the tab while checking Mail
  useEffect(() => {
    if (initialSecretCode) return;
    const pending = readPending(lockedEmail);
    if (!pending) return;
    const t = window.setTimeout(() => {
      setEmail(pending);
      setStep("code");
    }, 0);
    return () => clearTimeout(t);
  }, [lockedEmail, initialSecretCode]);

  const signInWithGoogle = () => {
    setError("");
    setGoogleBusy(true);
    try {
      const url = db.auth.createAuthorizationURL({
        clientName: GOOGLE_CLIENT_NAME,
        redirectURL: window.location.href,
      });
      window.location.href = url;
    } catch (err) {
      setError(friendly(err));
      setGoogleBusy(false);
    }
  };

  useEffect(() => {
    if (step === "code") setTimeout(() => codeRef.current?.focus(), 120);
    if (step === "secret") setTimeout(() => secretRef.current?.focus(), 120);
  }, [step]);

  const send = async () => {
    if (busy || resending) return;
    const e = email.trim().toLowerCase();
    if (!isEmail(e)) return setError("Enter your email address.");
    verifyingRef.current = false;
    setBusy(true);
    setError("");
    setSentNote("");
    try {
      await db.auth.sendMagicCode({ email: e });
      setEmail(e);
      setCode("");
      savePending(e);
      setStep("code");
    } catch (err) {
      setError(friendly(err));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (busy || resending) return;
    const e = email.trim().toLowerCase();
    if (!isEmail(e)) {
      setError("Go back and enter your email address first.");
      return;
    }
    verifyingRef.current = false;
    setResending(true);
    setError("");
    setSentNote("");
    try {
      await db.auth.sendMagicCode({ email: e });
      savePending(e);
      setCode("");
      setResent((n) => n + 1);
      setSentNote(`Fresh 6-digit code sent to ${e}. Use this newest email (check Spam/Junk if it takes a minute).`);
      setTimeout(() => codeRef.current?.focus(), 100);
    } catch (err) {
      setError(friendly(err));
    } finally {
      setResending(false);
    }
  };

  const verify = async (value = code) => {
    if (verifyingRef.current || resending) return;
    const c = value.replace(/\D/g, "");
    if (c.length !== 6) return setError("Enter the 6-digit code from your email.");
    const e = email.trim().toLowerCase();
    if (!isEmail(e)) return setError("Enter your email address first.");
    verifyingRef.current = true;
    setBusy(true);
    setError("");
    setSentNote("");
    try {
      await db.auth.signInWithMagicCode({ email: e, code: c });
      savePending(null);
      // useAuth picks it up from here.
    } catch (err) {
      setError(friendly(err));
      setCode("");
      setBusy(false);
      verifyingRef.current = false;
    }
  };

  const submitSecretCode = async () => {
    if (busy) return;
    const trimmed = secretCode.trim();
    if (!trimmed) return setError("Enter the secret code your organizer texted you (like SNOW-4829).");
    setBusy(true);
    setError("");
    try {
      const r = await api<{ instant: boolean; token?: string; exchangeId?: string | null }>("claimSecretCode", {
        code: trimmed,
      });
      if (r.instant && r.token) {
        savePending(null);
        await db.auth.signInWithToken(r.token);
        router.replace(r.exchangeId ? `/x/${r.exchangeId}` : "/");
        return;
      }
      setError("That secret code didn't work. Ask your organizer for a fresh code.");
      setBusy(false);
    } catch (err) {
      setError((err as Error).message || "That secret code didn't work.");
      setBusy(false);
    }
  };

  return (
    <div>
      <AnimatePresence mode="wait">
        {step === "secret" ? (
          <motion.form
            key="secret"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              void submitSecretCode();
            }}
          >
            <button
              type="button"
              onClick={() => {
                setError("");
                setStep("email");
              }}
              className="mb-3 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-pine"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to email &amp; Google
            </button>
            <h1 className="font-display text-[26px] font-semibold text-pine">Enter your secret code</h1>
            <p className="mt-1 text-[14px] text-muted">
              Type the secret code your organizer texted you — no email address or password needed.
            </p>
            <Field label="Secret code" className="mt-5">
              <input
                ref={secretRef}
                className="input text-center font-display text-[24px] font-bold uppercase tracking-[0.2em]"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                maxLength={24}
                value={secretCode}
                onChange={(e) => setSecretCode(e.target.value.toUpperCase())}
                placeholder="SNOW-4829"
              />
            </Field>
            {error ? <p className="mt-2 text-[13px] font-medium text-coral-2">{error}</p> : null}
            <Button type="submit" size="lg" className="mt-5 w-full" loading={busy} icon={<Sparkles className="h-4 w-4 text-gold" />}>
              Sign in &amp; open my envelope
            </Button>
          </motion.form>
        ) : step === "email" ? (
          <motion.form
            key="email"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <h1 className="font-display text-[26px] font-semibold text-pine">{heading}</h1>
            <p className="mt-1 text-[14px] text-muted">{sub}</p>

            {!lockedEmail ? (
              <button
                type="button"
                disabled={busy || googleBusy}
                onClick={() => {
                  setError("");
                  setStep("secret");
                }}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-gold/60 bg-gold/20 px-4 py-3 text-[14.5px] font-semibold text-pine shadow-xs transition hover:-translate-y-0.5 hover:bg-gold/30 disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4 text-coral-2" />
                <span>Sign in with a secret code (no email needed)</span>
              </button>
            ) : null}

            <button
              type="button"
              disabled={busy || googleBusy}
              onClick={signInWithGoogle}
              className="mt-3 flex w-full items-center justify-center gap-2.5 rounded-2xl border border-[var(--line-2)] bg-white px-4 py-3 text-[14.5px] font-semibold text-ink shadow-xs transition hover:-translate-y-0.5 hover:border-pine/30 hover:bg-[#fffdf9] hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              <GoogleMark />
              <span>{googleBusy ? "Connecting to Google..." : "Continue with Google"}</span>
            </button>

            <div className="my-4 flex items-center gap-3 text-[12px] font-medium text-muted">
              <div className="h-px flex-1 bg-[var(--line)]" />
              <span>or use email code</span>
              <div className="h-px flex-1 bg-[var(--line)]" />
            </div>

            <Field label="Email">
              <input
                className="input"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                readOnly={!!lockedEmail}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </Field>
            {error ? <p className="mt-2 text-[13px] font-medium text-coral-2">{error}</p> : null}
            <Button type="submit" size="lg" variant="secondary" className="mt-4 w-full" loading={busy} disabled={googleBusy} icon={<Mail className="h-4 w-4" />}>
              Email me a code
            </Button>
            {isEmail(email.trim()) ? (
              <button
                type="button"
                onClick={() => {
                  const e = email.trim().toLowerCase();
                  setEmail(e);
                  setError("");
                  savePending(e);
                  setStep("code");
                }}
                className="mt-3 w-full text-center text-[12.5px] font-semibold text-muted hover:text-pine"
              >
                Already have a 6-digit code? Enter it here
              </button>
            ) : null}
          </motion.form>
        ) : (
          <motion.form
            key="code"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              void verify();
            }}
          >
            <button
              type="button"
              onClick={() => {
                savePending(null);
                setError("");
                setSentNote("");
                setStep("email");
              }}
              className="mb-3 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-pine"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> {lockedEmail ? "Back" : "Use a different email"}
            </button>
            <h1 className="font-display text-[26px] font-semibold text-pine">Check your email</h1>
            <p className="mt-1 text-[14px] text-muted">
              We sent a 6-digit code to <span className="font-semibold text-ink">{email}</span>. It can take a minute, and sometimes lands in spam.
            </p>
            <Field label="Code" className="mt-5">
              <input
                ref={codeRef}
                className="input text-center font-display text-[26px] tracking-[0.5em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                  setCode(v);
                  if (v.length === 6) void verify(v);
                }}
                placeholder="000000"
              />
            </Field>
            {error ? <p className="mt-2 text-[13px] font-medium text-coral-2">{error}</p> : null}
            {sentNote ? (
              <p className="mt-2 rounded-xl bg-teal/20 px-3 py-2 text-[13px] font-medium text-pine ring-1 ring-teal/40">{sentNote}</p>
            ) : null}
            <Button type="submit" size="lg" className="mt-5 w-full" loading={busy} disabled={resending || googleBusy}>
              Sign in
            </Button>
            <Button
              type="button"
              size="md"
              variant="secondary"
              className="mt-3 w-full"
              loading={resending}
              disabled={busy || googleBusy}
              icon={<Mail className="h-4 w-4" />}
              onClick={resend}
            >
              {resent ? `Send another code (${resent} sent)` : "Send a new code"}
            </Button>
            <button
              type="button"
              disabled={busy || resending || googleBusy}
              onClick={signInWithGoogle}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-[13.5px] font-semibold text-ink transition hover:border-pine/30 hover:bg-[#fffdf9] disabled:opacity-60"
            >
              <GoogleMark />
              <span>{googleBusy ? "Connecting to Google..." : "Or continue with Google instead"}</span>
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
