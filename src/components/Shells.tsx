"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { HeroScene, Logo, Snow, Starburst } from "./art";
import { PolarAuroraSky } from "./motion/NorthPoleScenes";
import { Button } from "./ui";

export function Splash({ label = "Loading" }: { label?: string }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-5">
      <div className="relative flex h-20 w-20 items-center justify-center">
        <Starburst size={18} color="#edbd62" className="-right-1 -top-1" />
        <Starburst size={12} color="#ce7e69" className="-left-1 bottom-1" delay={0.8} />
        <motion.svg
          viewBox="0 0 40 40"
          className="h-14 w-14 overflow-visible drop-shadow-[0_10px_18px_rgba(33,67,55,0.2)]"
          animate={reduce ? undefined : { y: [0, -7, 0], rotate: [-3, 3, -3] }}
          transition={{ duration: 1.9, repeat: Infinity, ease: "easeInOut" }}
          aria-hidden
        >
          <rect x="6" y="13" width="28" height="21" rx="3.5" fill="#edbd62" stroke="#87583f" strokeWidth="1.8" />
          <motion.g
            animate={reduce ? undefined : { y: [0, -3.5, 0] }}
            transition={{ duration: 1.9, repeat: Infinity, ease: "easeInOut" }}
          >
            <rect x="4" y="9" width="32" height="7" rx="2.5" fill="#f3ca79" stroke="#87583f" strokeWidth="1.8" />
            <path d="M20 9c-3.5-6-10-4.8-8.8-.8.8 2.6 5.4 1.6 8.8.8zm0 0c3.5-6 10-4.8 8.8-.8-.8 2.6-5.4 1.6-8.8.8z" fill="#ce7e69" stroke="#87583f" strokeWidth="1.5" />
          </motion.g>
          <rect x="17.5" y="9" width="5" height="25" fill="#9d5241" />
        </motion.svg>
      </div>
      <motion.div
        className="eyebrow text-muted"
        animate={reduce ? undefined : { opacity: [0.55, 1, 0.55] }}
        transition={{ duration: 1.9, repeat: Infinity, ease: "easeInOut" }}
      >
        {label}
      </motion.div>
    </div>
  );
}

/* Platform 1 Midnight Polar Express two-column layout for sign in / join / create. */
export function AuthShell({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-1 flex-col overflow-hidden bg-[#071419] text-cream">
      <PolarAuroraSky intensity={0.95} shootingStar />
      <Snow count={26} />
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-5">
        <Link href="/">
          <Logo light />
        </Link>
        <Link href="/demo">
          <Button variant="glass" size="sm">
            Try live demo
          </Button>
        </Link>
      </header>
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-5 pb-16 pt-2 md:grid-cols-[1fr_1.05fr]">
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="card mx-auto w-full max-w-md p-6 text-ink shadow-[0_30px_70px_-20px_rgba(0,0,0,0.65)] ring-1 ring-gold/30 sm:p-8"
        >
          {children}
        </motion.div>
        <div className="relative hidden justify-items-center md:grid">
          {aside ?? <HeroScene />}
        </div>
      </main>
    </div>
  );
}

export function NightBand({ children }: { children: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-[#122b23] text-cream ring-1 ring-gold/15">
      <PolarAuroraSky intensity={0.85} />
      <Snow count={24} />
      <div className="relative">{children}</div>
    </div>
  );
}
