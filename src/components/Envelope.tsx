"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  buzz,
  playChime,
  playGlide,
  playRattle,
  playRip,
  primeAudio,
  setSoundOn,
  soundOn,
  subscribeSound,
} from "@/lib/sound";
import { Snow, Starburst } from "./art";
import { CameraStage, DepthLayer } from "./motion/CameraRig";
import { PolarAuroraSky } from "./motion/NorthPoleScenes";

type Stage = "idle" | "shake" | "breaking" | "flap" | "rising" | "revealed";

const CONFETTI_COLORS = ["#edbd62", "#ce7e69", "#96bdb0", "#fdf6ea", "#d89136", "#c6d8bd", "#e6a08b"];

type Piece = ReturnType<typeof makePieces>[number];

function makePieces() {
  return Array.from({ length: 84 }, (_, i) => {
    const angle = (i / 84) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
    const dist = 125 + Math.random() * 265;
    const ribbon = i % 7 === 0;
    return {
      i,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist * 0.72 - 70,
      fall: 140 + Math.random() * 220,
      rot: (Math.random() - 0.5) * 900,
      rotX: (Math.random() - 0.5) * 720,
      rotY: (Math.random() - 0.5) * 720,
      w: ribbon ? 4 : 6 + Math.random() * 6,
      h: ribbon ? 18 + Math.random() * 10 : Math.random() > 0.5 ? 6 + Math.random() * 6 : 3 + Math.random() * 3,
      round: !ribbon && Math.random() > 0.72,
      star: !ribbon && Math.random() > 0.85,
      front: i % 3 !== 0,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      delay: Math.random() * 0.24,
      dur: 1.9 + Math.random() * 1.4,
    };
  });
}

function ConfettiLayer({ fire, pieces, front }: { fire: number; pieces: Piece[]; front: boolean }) {
  if (!fire) return null;
  const subset = pieces.filter((p) => p.front === front);
  return (
    <div
      className={`pointer-events-none absolute left-1/2 top-[46%] ${front ? "z-40" : "z-[12] opacity-75"}`}
      aria-hidden
      key={`${fire}-${front ? "f" : "b"}`}
    >
      {subset.map((p) => (
        <motion.span
          key={p.i}
          className={`absolute block ${p.star ? "starburst" : ""}`}
          style={{
            width: p.star ? 15 : p.w,
            height: p.star ? 15 : p.h,
            background: p.color,
            borderRadius: p.round ? 999 : 2,
          }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, rotateX: 0, rotateY: 0, scale: 0.35 }}
          animate={{
            x: [0, p.x, p.x * 1.08],
            y: [0, p.y, p.y + p.fall],
            rotate: p.rot,
            rotateX: p.rotX,
            rotateY: p.rotY,
            opacity: [1, 1, 0],
            scale: [0.35, 1.05, 0.85],
          }}
          transition={{ duration: p.dur, delay: p.delay, ease: [0.15, 0.72, 0.38, 1], times: [0, 0.34, 1] }}
        />
      ))}
    </div>
  );
}

const WAX_SHARDS = [
  { x: -58, y: -38, rot: -115, path: "M32 4 L48 16 L34 32 L14 22 Z" },
  { x: 64, y: -30, rot: 135, path: "M48 16 L60 36 L34 32 Z" },
  { x: -46, y: 52, rot: -150, path: "M14 22 L34 32 L26 58 L8 42 Z" },
  { x: 54, y: 48, rot: 120, path: "M34 32 L60 36 L44 58 L26 58 Z" },
];

type RevealProps = {
  name: string;
  forName?: string; // person opening the envelope ("To: Sarah")
  subtitle?: string;
  startOpen?: boolean; // already revealed: show the card, allow replay
  autoOpen?: boolean; // automatically open on mount (e.g. straight from Draw Ceremony or Party Mode)
  hideSoundButton?: boolean; // hide duplicate sound pill when parent header already shows one
  hideReplay?: boolean; // hide "Open it again" in Pass-the-Phone Party Mode
  onOpened?: () => void;
  children?: React.ReactNode; // actions under the card once revealed
};

// Directed camera keyframes per reveal beat — keeps the camera alive & moving through the entire reveal.
const CAMERA_BEATS: Record<
  Stage,
  { zoom: number; x: number; y: number; rx: number; ry: number; roll: number; drift: number; speed: "gentle" | "cinematic" | "snappy" }
> = {
  idle: { zoom: 1, x: 0, y: 0, rx: 2, ry: 0, roll: 0, drift: 1.1, speed: "gentle" },
  shake: { zoom: 1.07, x: 0, y: 8, rx: 5, ry: -3.5, roll: -1.4, drift: 0.45, speed: "snappy" },
  breaking: { zoom: 1.13, x: 0, y: 11, rx: 7, ry: 2.5, roll: 1.9, drift: 0.25, speed: "snappy" },
  flap: { zoom: 1.06, x: 0, y: 4, rx: -6, ry: -3, roll: -0.6, drift: 0.65, speed: "cinematic" },
  rising: { zoom: 1.03, x: 0, y: -16, rx: -3.5, ry: 3.5, roll: -1.1, drift: 0.85, speed: "cinematic" },
  revealed: { zoom: 1.04, x: 0, y: -2, rx: 0, ry: 0, roll: 0, drift: 1.0, speed: "cinematic" },
};

// Each replay mounts a fresh envelope, so every run starts from a clean, sealed state.
export function EnvelopeReveal(props: RevealProps) {
  const [run, setRun] = useState(0);
  return (
    <EnvelopeInner
      key={run}
      {...props}
      startOpen={run === 0 ? props.startOpen : false}
      autoPlay={run > 0 || (run === 0 && !!props.autoOpen && !props.startOpen)}
      onOpened={run === 0 ? props.onOpened : undefined}
      onReplay={() => setRun((r) => r + 1)}
    />
  );
}

function EnvelopeInner({
  name,
  forName,
  subtitle,
  startOpen,
  hideSoundButton,
  hideReplay,
  onOpened,
  children,
  autoPlay,
  onReplay,
}: RevealProps & { autoPlay: boolean; onReplay: () => void }) {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<Stage>(startOpen ? "revealed" : "idle");
  const [fire, setFire] = useState(0);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const timers = useRef<number[]>([]);
  const opened = useRef(false);
  const sound = useSyncExternalStore(subscribeSound, soundOn, () => false);

  const toggleSound = () => {
    const next = !sound;
    setSoundOn(next);
    if (next) {
      primeAudio();
      playChime();
    }
  };

  const clearTimers = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  };

  useEffect(() => clearTimers, []);

  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));

  const open = () => {
    if (stage !== "idle") return;
    clearTimers();
    if (reduce) {
      setStage("revealed");
      if (!opened.current) {
        opened.current = true;
        onOpened?.();
      }
      return;
    }
    primeAudio();
    buzz(15);
    playRattle();
    setStage("shake");
    later(860, () => {
      setStage("breaking");
      playRip();
      buzz(28);
    });
    later(1320, () => setStage("flap"));
    later(1920, () => {
      setStage("rising");
      playGlide();
    });
    later(3120, () => {
      setStage("revealed");
      setPieces(makePieces());
      setFire((f) => f + 1);
      playChime();
      buzz([40, 70, 110]);
      if (!opened.current) {
        opened.current = true;
        onOpened?.();
      }
    });
  };

  useEffect(() => {
    if (!autoPlay) return;
    const t = window.setTimeout(() => open(), 240);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flapOpen = stage === "flap" || stage === "rising" || stage === "revealed";
  const cardUp = stage === "rising" || stage === "revealed";
  const done = stage === "revealed";
  const words = name.split(/\s+/);
  const cam = CAMERA_BEATS[stage];

  // The envelope body (back, pocket and flap) moves as one piece.
  const bodyAnim = done
    ? { y: 165, opacity: 0, scale: 0.88, rotate: 0 }
    : stage === "idle"
      ? { y: [0, -8, 0], rotate: [0, -1.2, 0, 1.2, 0], opacity: 1, scale: 1 }
      : stage === "shake"
        ? { y: [0, -6, 0, -9, 0, -5, 0], rotate: [0, -6.5, 6.5, -7.5, 7.5, -3.5, 0], scale: [1, 1.03, 1.03, 1.06, 1.06, 1.02, 1], opacity: 1 }
        : { y: 0, rotate: 0, opacity: 1, scale: 1 };
  const bodyTrans = done
    ? { duration: 0.75, ease: [0.4, 0, 0.6, 1] as const }
    : stage === "idle"
      ? { duration: 3.4, repeat: Infinity, ease: "easeInOut" as const }
      : stage === "shake"
        ? { duration: 0.86, ease: "easeInOut" as const }
        : { duration: 0.3 };

  const ownerEyebrow = forName ? `${forName}'s Secret Santa match` : "Your Secret Santa match";
  const headline =
    stage === "idle"
      ? { key: "idle", eyebrow: ownerEyebrow, text: "Somebody's name is in here..." }
      : stage === "rising"
        ? { key: "rising", eyebrow: "Drumroll please", text: forName ? `${forName}, your person is...` : "And your person is..." }
        : done
          ? null
          : { key: "coming", eyebrow: ownerEyebrow, text: "Here it comes..." };

  return (
    <div className="relative overflow-hidden rounded-[28px] bg-[#0f221c] px-4 pb-8 pt-12 text-cream shadow-[var(--shadow-lg)] ring-1 ring-gold/20 sm:px-8 sm:pt-10">
      {/* Moving Polar Express midnight + aurora backdrop */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_36%,#1f493d_0%,#142f26_48%,#0b1a15_100%)]" />
      <PolarAuroraSky intensity={done ? 1.2 : 0.9} shootingStar />

      {/* Rotating golden sunburst rays */}
      <motion.div
        className="pointer-events-none absolute left-1/2 top-[44%] h-[960px] w-[960px] -translate-x-1/2 -translate-y-1/2"
        style={{
          background:
            "repeating-conic-gradient(from 0deg, rgba(237,189,98,.14) 0deg 8deg, transparent 8deg 21deg)",
          maskImage: "radial-gradient(circle, black 0%, transparent 62%)",
          WebkitMaskImage: "radial-gradient(circle, black 0%, transparent 62%)",
        }}
        animate={{ opacity: done ? 1 : stage === "rising" ? 0.65 : 0.25, rotate: reduce ? 0 : 360 }}
        transition={{ opacity: { duration: 0.7 }, rotate: { duration: 54, repeat: Infinity, ease: "linear" } }}
        aria-hidden
      />

      <Snow count={34} />
      <Starburst size={20} className="left-[7%] top-[10%] sm:left-[12%] sm:top-[14%]" color="#edbd62" />
      <Starburst size={14} className="right-[8%] top-[24%] sm:right-[14%] sm:top-[22%]" color="#ce7e69" delay={0.8} />
      <Starburst size={18} className="bottom-[15%] left-[14%]" color="#96bdb0" delay={1.4} />
      <Starburst size={12} className="bottom-[24%] right-[12%]" color="#edbd62" delay={2} />

      {!hideSoundButton ? (
        <button
          type="button"
          onClick={toggleSound}
          className="absolute right-4 top-4 z-50 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-cream/80 ring-1 ring-white/15 backdrop-blur-sm transition hover:bg-white/15 hover:text-cream"
          aria-pressed={sound}
        >
          {sound ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          {sound ? "Sound on" : "Sound off"}
        </button>
      ) : null}

      <div className="relative z-10 flex flex-col items-center">
        {/* Headline with safe mobile clearance */}
        <div className="mb-5 flex min-h-[70px] items-end justify-center px-2 text-center">
          <AnimatePresence mode="wait">
            {headline ? (
              <motion.div
                key={headline.key}
                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.96 }}
                transition={{ duration: 0.3 }}
              >
                <div className="eyebrow text-gold">{headline.eyebrow}</div>
                <div className="mt-1 font-display text-[30px] italic font-semibold leading-tight sm:text-[38px]">{headline.text}</div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* 3D Moving-Camera Stage */}
        <CameraStage
          className="w-[300px] sm:w-[410px]"
          perspective={950}
          drift={cam.drift}
          pointer={0.9}
          cameraZoom={cam.zoom}
          cameraX={cam.x}
          cameraY={cam.y}
          cameraRotateX={cam.rx}
          cameraRotateY={cam.ry}
          cameraRoll={cam.roll}
          rigSpeed={cam.speed}
        >
          <motion.div
            className="relative w-full"
            style={{ transformStyle: "preserve-3d" }}
            initial={false}
            animate={{ height: done ? 295 : 350 }}
            transition={{ duration: 0.65, ease: [0.2, 0.85, 0.2, 1] }}
          >
            {/* Background confetti plane (passes BEHIND the revealed card) */}
            <DepthLayer z={-26} className="pointer-events-none absolute inset-0">
              <ConfettiLayer fire={fire} pieces={pieces} front={false} />
            </DepthLayer>

            {/* Golden reveal halo ring behind card */}
            <AnimatePresence>
              {done && !reduce ? (
                <motion.div
                  key={`halo-${fire}`}
                  className="pointer-events-none absolute left-1/2 top-[44%] z-[8] h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-gold/60"
                  initial={{ scale: 0.4, opacity: 0.9 }}
                  animate={{ scale: 2.35, opacity: 0 }}
                  transition={{ duration: 1.05, ease: [0.16, 0.85, 0.3, 1] }}
                  aria-hidden
                />
              ) : null}
            </AnimatePresence>

            {/* Envelope back + liner */}
            <motion.div
              className="absolute bottom-6 left-0 right-0 mx-auto h-[196px] w-full"
              animate={bodyAnim}
              transition={bodyTrans}
            >
              <div className="absolute inset-0 rounded-[10px] bg-[#e9d2a8] shadow-[0_24px_48px_-14px_rgba(0,0,0,.6)]" />
              <div
                className="checker-band absolute inset-x-[6px] top-[6px] h-[90px] rounded-t-[6px] opacity-65"
                style={{ clipPath: "polygon(0 0,100% 0,50% 100%)" }}
              />
            </motion.div>

            {/* The match card */}
            <motion.div
              className="absolute left-1/2 z-[15] w-[88%] -translate-x-1/2 overflow-hidden rounded-[18px] bg-card text-ink shadow-[0_28px_64px_-18px_rgba(0,0,0,.65)] ring-1 ring-gold/30"
              style={{ bottom: 34, transformOrigin: "50% 100%" }}
              initial={false}
              animate={
                done
                  ? { y: -32, scale: 1.09, rotate: 0, zIndex: 35 }
                  : cardUp
                    ? { y: -154, scale: 1.01, rotate: -2, zIndex: 15 }
                    : { y: 0, scale: 0.94, rotate: 0, zIndex: 15 }
              }
              transition={done ? { type: "spring", stiffness: 155, damping: 16 } : { duration: 0.95, ease: [0.22, 0.9, 0.3, 1] }}
            >
              <div className="checker-band h-3 rounded-t-[16px] opacity-85" />
              {/* Foil light sweep across the card on reveal */}
              {done && !reduce ? (
                <span className="foil-sweep pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-gold/25 to-transparent" />
              ) : null}
              <div className="relative px-5 pb-6 pt-5 text-center sm:px-6">
                <Starburst size={20} className="right-4 top-4" />
                <div className="eyebrow text-coral-2">
                  {forName ? `${forName}, you're shopping for` : "You're shopping for"}
                </div>
                <div
                  className={`mt-2 font-script leading-[1.1] text-pine ${
                    name.length <= 9 ? "text-[46px] sm:text-[58px]" : name.length <= 14 ? "text-[38px] sm:text-[48px]" : "text-[32px] sm:text-[40px]"
                  }`}
                >
                  {/* Whole words animate so the script letters stay joined and never break mid-word. */}
                  {done ? (
                    words.map((word, i, all) => (
                      <motion.span
                        key={i + word}
                        className="inline-block whitespace-nowrap"
                        initial={{ opacity: 0, y: 24, scale: 0.68, filter: "blur(6px)" }}
                        animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                        transition={{ delay: 0.14 + i * 0.22, type: "spring", stiffness: 250, damping: 15 }}
                      >
                        {word}
                        {i < all.length - 1 ? "\u00A0" : ""}
                      </motion.span>
                    ))
                  ) : (
                    <span className="opacity-0">{name}</span>
                  )}
                </div>
                {subtitle ? (
                  <motion.div
                    className="mt-2 text-[13px] text-muted"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: done ? 1 : 0 }}
                    transition={{ delay: done ? 0.52 + words.length * 0.22 : 0 }}
                  >
                    {subtitle}
                  </motion.div>
                ) : null}
              </div>
            </motion.div>

            {/* Front pocket */}
            <motion.div
              className="pointer-events-none absolute bottom-6 left-0 right-0 z-20 mx-auto h-[196px] w-full overflow-hidden rounded-[10px]"
              animate={bodyAnim}
              transition={bodyTrans}
            >
              <svg viewBox="0 0 340 196" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
                <path d="M0 10 Q0 0 10 0 L0 0 Z" fill="none" />
                <path d="M0 14 L170 118 L340 14 L340 186 Q340 196 330 196 L10 196 Q0 196 0 186 Z" fill="#f8e9ce" />
                <path d="M0 196 L150 104 Q170 92 190 104 L340 196 Z" fill="#f3dfbb" />
                <path d="M0 14 L150 106 M340 14 L190 106" stroke="#d9be8c" strokeWidth="1.5" fill="none" />
              </svg>
              {stage === "idle" && !reduce ? (
                <span className="foil-sweep pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
              ) : null}
              <div className="absolute bottom-3.5 left-4 max-w-[40%] truncate font-script text-[19px] leading-none text-[#9b7b4a]">
                To: {forName || "Friend"}
              </div>
              {/* Vintage North Pole Express circular postmark */}
              <div className="font-engraved absolute bottom-3 left-1/2 flex h-11 w-11 -translate-x-1/2 flex-col items-center justify-center rounded-full border border-dashed border-[#9b7b4a]/55 text-[5.5px] font-bold uppercase leading-tight text-[#9b7b4a]/80">
                <span>North</span>
                <span>Pole</span>
                <span className="text-[4.5px] tracking-normal">EXPRESS</span>
              </div>
              <div className="absolute bottom-3 right-5 flex h-9 w-7 flex-col items-center justify-center rounded-[3px] border border-dashed border-coral/70 bg-coral/15">
                <span className="starburst h-3 w-3 bg-coral/70" />
                <span className="font-engraved mt-0.5 text-[5px] font-bold text-coral-2">NP</span>
              </div>
            </motion.div>

            {/* Flap */}
            <motion.div
              className="absolute left-0 right-0 mx-auto h-[196px] w-full"
              style={{ bottom: 24, zIndex: flapOpen ? 5 : 25, transformStyle: "preserve-3d", pointerEvents: "none" }}
              animate={bodyAnim}
              transition={bodyTrans}
            >
              <motion.div
                className="absolute inset-x-0 top-0 h-[118px]"
                style={{ transformOrigin: "50% 0%", transformStyle: "preserve-3d" }}
                animate={{ rotateX: flapOpen ? 178 : 0 }}
                transition={{ duration: 0.65, ease: [0.5, 0, 0.3, 1] }}
              >
                <svg viewBox="0 0 340 118" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" style={{ backfaceVisibility: "hidden" }}>
                  <path d="M0 10 Q0 0 10 0 L330 0 Q340 0 340 10 L180 112 Q170 118 160 112 Z" fill="#f1dcb5" stroke="#d9be8c" strokeWidth="1.5" />
                </svg>
                <svg
                  viewBox="0 0 340 118"
                  className="absolute inset-0 h-full w-full"
                  preserveAspectRatio="none"
                  style={{ transform: "rotateX(180deg)", backfaceVisibility: "hidden" }}
                >
                  <path d="M0 10 Q0 0 10 0 L330 0 Q340 0 340 10 L180 112 Q170 118 160 112 Z" fill="#e2c592" />
                </svg>
              </motion.div>
            </motion.div>

            {/* Wax seal + anticipation rings + fracture shards */}
            <AnimatePresence>
              {stage === "idle" || stage === "shake" ? (
                <motion.button
                  key="wax-seal"
                  type="button"
                  onClick={open}
                  aria-label="Open your envelope"
                  className="absolute left-1/2 z-30 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full"
                  style={{ bottom: 24 + 196 - 118 - 32 }}
                  animate={
                    stage === "shake"
                      ? { y: [0, -6, 0, -9, 0, -5, 0], rotate: [0, -14, 14, -16, 16, -6, 0], scale: [1, 1.12, 1.06, 1.18, 1.1, 1.15, 1.12] }
                      : { y: [0, -8, 0], scale: [1, 1.07, 1] }
                  }
                  transition={
                    stage === "shake"
                      ? { duration: 0.86, ease: "easeInOut" }
                      : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }
                  }
                  exit={{ scale: 1.25, opacity: 0, transition: { duration: 0.14 } }}
                  whileHover={{ scale: 1.14 }}
                  whileTap={{ scale: 0.92 }}
                >
                  {/* Warm pulsing halo inviting a tap */}
                  {!reduce ? (
                    <motion.span
                      className="pointer-events-none absolute -inset-2 rounded-full border-2 border-gold/65"
                      animate={{ scale: stage === "shake" ? [1, 1.65] : [0.95, 1.38], opacity: [0.7, 0] }}
                      transition={{ duration: stage === "shake" ? 0.45 : 2.1, repeat: Infinity, ease: "easeOut" }}
                    />
                  ) : null}
                  <svg viewBox="0 0 64 64" className="h-full w-full drop-shadow-[0_8px_12px_rgba(0,0,0,.38)]">
                    <path
                      d="M32 3c5 0 6 4 10 5s8-1 10 3-1 7 1 11 6 5 5 10-5 5-6 9 2 8-2 11-7 0-11 2-4 6-9 6-6-4-10-5-8 1-10-3 1-7-1-11-6-5-5-10 5-5 6-9-2-8 2-11 7 0 11-2 4-6 9-6z"
                      fill="#b9604b"
                    />
                    <circle cx="32" cy="32" r="18" fill="#ce7e69" stroke="#a24d3a" strokeWidth="2" />
                    <text x="32" y="39" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="700" fontSize="20" fill="#fdf6ea">
                      S
                    </text>
                  </svg>
                </motion.button>
              ) : null}
            </AnimatePresence>

            {/* Fracturing wax shards & golden crack flash */}
            {stage === "breaking" && !reduce ? (
              <div
                className="pointer-events-none absolute left-1/2 z-30 h-16 w-16 -translate-x-1/2"
                style={{ bottom: 24 + 196 - 118 - 32 }}
                aria-hidden
              >
                <motion.span
                  className="absolute inset-0 rounded-full bg-gold"
                  initial={{ scale: 0.4, opacity: 0.95 }}
                  animate={{ scale: 2.6, opacity: 0 }}
                  transition={{ duration: 0.44, ease: "easeOut" }}
                />
                {WAX_SHARDS.map((shard, idx) => (
                  <motion.svg
                    key={idx}
                    viewBox="0 0 64 64"
                    className="absolute inset-0 h-full w-full"
                    initial={{ x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
                    animate={{ x: shard.x, y: shard.y, rotate: shard.rot, scale: 0.45, opacity: 0 }}
                    transition={{ duration: 0.5, ease: [0.16, 0.85, 0.3, 1] }}
                  >
                    <path d={shard.path} fill={idx % 2 === 0 ? "#b9604b" : "#ce7e69"} />
                  </motion.svg>
                ))}
              </div>
            ) : null}

            {/* Foreground 3D confetti & ribbon streamers (passes IN FRONT of the card) */}
            <DepthLayer z={55} className="pointer-events-none absolute inset-0">
              <ConfettiLayer fire={fire} pieces={pieces} front />
            </DepthLayer>
          </motion.div>
        </CameraStage>

        <div className="relative z-40 mt-2 min-h-[58px] text-center">
          <AnimatePresence mode="wait">
            {stage === "idle" ? (
              <motion.button
                key="tap"
                type="button"
                onClick={open}
                whileHover={reduce ? undefined : { scale: 1.04, y: -1 }}
                whileTap={reduce ? undefined : { scale: 0.97 }}
                className="relative overflow-hidden rounded-full bg-gold px-7 py-3 text-[15px] font-bold text-pine-3 shadow-[0_4px_0_#b9832f,0_12px_28px_-8px_rgba(237,189,98,0.55)] transition hover:bg-[#f2c977] active:translate-y-[2px] active:shadow-none"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
              >
                {!reduce ? (
                  <span className="foil-sweep pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-transparent via-white/55 to-transparent" />
                ) : null}
                <span className="relative">Open envelope</span>
              </motion.button>
            ) : done ? (
              <motion.div
                key="done"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.68 + words.length * 0.22 }}
                className="flex flex-col items-center gap-3"
              >
                {children}
                {!hideReplay ? (
                  <button
                    type="button"
                    onClick={onReplay}
                    className="text-[12.5px] font-semibold text-cream/65 underline-offset-4 transition hover:text-cream hover:underline"
                  >
                    Open it again
                  </button>
                ) : null}
              </motion.div>
            ) : (
              <motion.div
                key="wait"
                className="pt-3 text-[13px] font-medium text-cream/65"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                {stage === "rising" ? "" : "Opening..."}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
