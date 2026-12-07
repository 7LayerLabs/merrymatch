"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { playChime, playWhistle } from "@/lib/sound";
import { Snow, Starburst } from "../art";
import { Avatar, Button } from "../ui";
import { PolarAuroraSky } from "./NorthPoleScenes";

type CeremonyPerson = { id: string; name: string; avatar?: string | null };

/**
 * Full-screen North Pole Conductor Draw Night Ceremony!
 * Whirls family character avatars around a golden Polar Compass, stamps wax seals,
 * plays a soft brass steam whistle + sleigh-bell chime (when sound is enabled),
 * and smoothly hands off to the user's waiting sealed envelope.
 */
export function DrawCeremony({
  open,
  people,
  onDone,
}: {
  open: boolean;
  people: CeremonyPerson[];
  onDone: () => void;
}) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<"shuffle" | "seal" | "ready">("shuffle");

  useEffect(() => {
    if (!open) return;
    playWhistle();
    if (reduce) {
      const t = window.setTimeout(() => setPhase("ready"), 300);
      return () => clearTimeout(t);
    }
    const t0 = window.setTimeout(() => setPhase("shuffle"), 0);
    const t1 = window.setTimeout(() => setPhase("seal"), 1900);
    const t2 = window.setTimeout(() => {
      setPhase("ready");
      playChime();
    }, 3400);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [open, reduce]);

  const ring = people.slice(0, 10);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#071419]/92 p-5 text-cream backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label="North Pole draw ceremony"
        >
          <PolarAuroraSky intensity={1.25} shootingStar />
          <Snow count={40} />
          <Starburst size={26} className="left-[12%] top-[14%]" />
          <Starburst size={18} color="#ce7e69" className="bottom-[16%] right-[14%]" delay={0.9} />

          <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
            <div className="eyebrow text-gold">
              {phase === "shuffle"
                ? "Drawing names"
                : phase === "seal"
                  ? "Sealing matches"
                  : "Ready to reveal"}
            </div>
            <h2 className="mt-2 font-display text-[36px] font-semibold leading-tight sm:text-[42px]">
              {phase === "shuffle" ? (
                <>
                  Shuffling the <em className="italic font-medium text-gold">family</em> list
                </>
              ) : phase === "seal" ? (
                <>
                  Locking every <em className="italic font-medium text-gold">secret</em> match
                </>
              ) : (
                <>
                  Names are <em className="italic font-medium text-gold">drawn!</em>
                </>
              )}
            </h2>

            {/* Orbiting Polar Compass of Family Characters */}
            <div className="relative my-8 flex h-64 w-64 items-center justify-center">
              <div className="absolute inset-0 rounded-full border border-dashed border-gold/40" />
              <div className="absolute inset-6 rounded-full border border-white/10" />

              <motion.div
                className="absolute inset-0"
                animate={
                  reduce
                    ? undefined
                    : phase === "shuffle"
                      ? { rotate: 720 }
                      : phase === "seal"
                        ? { rotate: 780 }
                        : { rotate: 810 }
                }
                transition={
                  phase === "shuffle"
                    ? { duration: 1.9, ease: [0.35, 0.05, 0.25, 1] }
                    : { duration: 1.6, ease: "easeOut" }
                }
              >
                {ring.map((p, idx) => {
                  const angle = (idx / Math.max(ring.length, 1)) * Math.PI * 2 - Math.PI / 2;
                  const x = 128 + Math.cos(angle) * 104 - 22;
                  const y = 128 + Math.sin(angle) * 104 - 22;
                  return (
                    <motion.div
                      key={p.id}
                      className="absolute"
                      style={{ left: x, top: y }}
                      animate={phase === "seal" || phase === "ready" ? { scale: [1, 1.16, 1] } : undefined}
                      transition={{ duration: 0.45, delay: idx * 0.08 }}
                    >
                      <Avatar name={p.name} avatar={p.avatar} size={44} ring={phase !== "shuffle"} />
                    </motion.div>
                  );
                })}
              </motion.div>

              {/* Center Wax Seal Stamp */}
              <motion.div
                className="relative z-10 flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#a24d3a] bg-coral shadow-[0_0_40px_rgba(237,189,98,0.45)]"
                animate={
                  phase === "seal"
                    ? { scale: [1.35, 0.92, 1.06, 1] }
                    : phase === "ready"
                      ? { scale: [1, 1.08, 1] }
                      : { scale: [0.95, 1.04, 0.95] }
                }
                transition={{ duration: phase === "ready" ? 2.4 : 0.7, repeat: phase === "seal" ? 0 : Infinity }}
              >
                <span className="font-display text-[32px] font-bold text-paper">S</span>
              </motion.div>
            </div>

            {phase === "ready" ? (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <p className="mb-5 text-[14px] text-cream/80">
                  Not even the organizer can peek at the list. Your private envelope is ready to open.
                </p>
                <Button variant="gold" size="lg" onClick={onDone} icon={<Sparkles className="h-4 w-4" />}>
                  Open my envelope
                </Button>
              </motion.div>
            ) : (
              <p className="text-[13.5px] text-cream/70">
                Checking every family rule, spouse pair, and last year&apos;s matches...
              </p>
            )}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
