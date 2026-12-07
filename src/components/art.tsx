"use client";

import { motion, useReducedMotion } from "motion/react";
import { useMemo, type CSSProperties } from "react";
import { CameraStage, DepthLayer } from "./motion/CameraRig";
import { MiniExpressTrain, NorthPoleWaitingScene, PolarAuroraSky } from "./motion/NorthPoleScenes";

/* Logo: a gift tag on a ribbon with a lively hover bow pop + festive Berkshire Swash wordmark. */
export function Logo({ className = "", light }: { className?: string; light?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      className={`group inline-flex items-center gap-2 ${className}`}
      whileHover={reduce ? undefined : "hover"}
      initial="rest"
    >
      <motion.svg
        viewBox="0 0 32 32"
        className="h-7 w-7 overflow-visible"
        aria-hidden
        variants={{
          rest: { rotate: 0, scale: 1 },
          hover: { rotate: [-4, 5, -2, 0], scale: 1.08, transition: { duration: 0.55, ease: "easeOut" } },
        }}
      >
        <rect x="4" y="9" width="24" height="19" rx="3" fill="#edbd62" stroke="#87583f" strokeWidth="1.6" />
        <motion.g
          variants={{
            rest: { y: 0 },
            hover: { y: [0, -2.5, 0], transition: { duration: 0.45, ease: "easeOut" } },
          }}
        >
          <rect x="2.5" y="6.5" width="27" height="6" rx="2" fill="#f3ca79" stroke="#87583f" strokeWidth="1.6" />
          <path d="M16 6.5c-3-5-8.5-4-7.5-.6.7 2.2 4.6 1.4 7.5.6zm0 0c3-5 8.5-4 7.5-.6-.7 2.2-4.6 1.4-7.5.6z" fill="#ce7e69" stroke="#87583f" strokeWidth="1.3" />
        </motion.g>
        <rect x="14" y="6.5" width="4" height="21.5" fill="#9d5241" />
      </motion.svg>
      <span className={`font-script text-[26px] leading-none tracking-[0.01em] ${light ? "text-cream" : "text-pine"}`}>
        Sealed Santa
      </span>
    </motion.span>
  );
}

export function Starburst({
  size = 28,
  color = "#d89136",
  className = "",
  delay = 0,
}: {
  size?: number;
  color?: string;
  className?: string;
  delay?: number;
}) {
  return (
    <span
      className={`starburst pointer-events-none absolute block ${className}`}
      style={{ width: size, height: size, background: color, animation: `twinkle 3.6s ease-in-out ${delay}s infinite` }}
      aria-hidden
    />
  );
}

function Parcel({
  className,
  wrap,
  shade,
  ribbon,
  outline,
  tilt,
  delay,
  withTag,
}: {
  className: string;
  wrap: string;
  shade: string;
  ribbon: string;
  outline: string;
  tilt: number;
  delay: number;
  withTag?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={`absolute ${className}`}
      initial={{ y: 56, opacity: 0, rotate: tilt * 1.9, scale: 0.9 }}
      animate={{ y: 0, opacity: 1, rotate: tilt, scale: 1 }}
      whileHover={reduce ? undefined : { y: -8, scale: 1.04, rotate: tilt * 0.6 }}
      transition={{ type: "spring", stiffness: 150, damping: 14, delay }}
    >
      <div
        style={{ animation: reduce ? undefined : `bob ${4.2 + delay}s ease-in-out ${delay}s infinite` }}
        className="relative h-full w-full"
      >
        {/* box */}
        <div
          className="absolute inset-0 top-[14%] overflow-hidden rounded-[6px]"
          style={{
            border: `2px solid ${outline}`,
            background: `linear-gradient(90deg,transparent 42%,${ribbon} 42% 57%,transparent 57%),${wrap}`,
            boxShadow: `6px 8px 0 ${shade}, 0 18px 28px -12px rgba(15,34,28,0.45)`,
          }}
        >
          {!reduce ? (
            <span
              className="foil-sweep pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-white/35 to-transparent"
              style={{ animationDelay: `${delay * 2.2}s` }}
            />
          ) : null}
        </div>
        {/* lid */}
        <motion.div
          className="absolute -left-[6%] -right-[6%] top-[4%] h-[20%] rounded-[5px]"
          style={{
            border: `2px solid ${outline}`,
            background: `linear-gradient(90deg,transparent 43%,${ribbon} 43% 57%,transparent 57%),${wrap}`,
            boxShadow: `0 3px 0 ${shade}`,
          }}
          animate={reduce ? undefined : { y: [0, -2.5, 0] }}
          transition={{ duration: 3.4 + delay, delay: delay + 0.6, repeat: Infinity, ease: "easeInOut" }}
        />
        {/* bow */}
        <motion.svg
          viewBox="0 0 60 30"
          className="absolute left-1/2 top-[-14%] w-[54%] -translate-x-1/2 overflow-visible"
          animate={reduce ? undefined : { scaleY: [1, 1.07, 0.97, 1], rotate: [-1.5, 2, -1.5] }}
          transition={{ duration: 3.4 + delay, delay: delay + 0.6, repeat: Infinity, ease: "easeInOut" }}
          aria-hidden
        >
          <path d="M30 26C22 6 6 4 6 15s16 9 24 11zm0 0C38 6 54 4 54 15S38 24 30 26z" fill={ribbon} stroke={outline} strokeWidth="2" />
          <circle cx="30" cy="25" r="4.5" fill={ribbon} stroke={outline} strokeWidth="2" />
        </motion.svg>
        {/* dangling North Pole luggage tag on the center hero box */}
        {withTag ? (
          <motion.div
            className="absolute -right-[16%] top-[24%] origin-top rounded-md border border-[#87583f]/70 bg-card px-2 py-1 text-center shadow-md"
            animate={reduce ? undefined : { rotate: [7, -6, 7] }}
            transition={{ duration: 4.1, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="mx-auto mb-0.5 block h-1.5 w-1.5 rounded-full bg-coral" />
            <span className="block font-script text-[15px] leading-none text-pine">North Pole</span>
          </motion.div>
        ) : null}
      </div>
    </motion.div>
  );
}

/**
 * Multi-plane 3D Moving-Camera North Pole Snow-Globe & Express Diorama.
 * Features an aurora-lit midnight North Pole portal, chugging miniature Polar Express train,
 * snow-capped peaks & North Pole signpost, orbital golden starlight tracks, wrapped parcels,
 * and a levitating Golden Express Ticket!
 */
export function HeroScene({ className = "", scrollDolly = false }: { className?: string; scrollDolly?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <CameraStage
      className={`aspect-[5/4] w-full ${className}`}
      perspective={1050}
      drift={1.2}
      pointer={1.15}
      scrollDolly={scrollDolly}
    >
      <div className="relative h-full w-full" style={{ transformStyle: "preserve-3d" }} aria-hidden>
        {/* Far plane: Midnight North Pole Portal Window with Aurora, Peaks, North Pole Sign & Express Train */}
        <DepthLayer z={-68} className="pointer-events-none absolute inset-0">
          <div
            className="ambient-pan absolute inset-[2%] rounded-full opacity-55 blur-2xl"
            style={{ background: "radial-gradient(circle, rgba(237,189,98,0.38) 0%, rgba(88,198,166,0.22) 48%, transparent 72%)" }}
          />
          <motion.div
            className="relative mx-auto mt-[4%] h-[88%] w-[86%] overflow-hidden rounded-[44%_44%_36%_36%/46%_46%_34%_34%] border-[3px] border-gold/65 bg-[#0f241d] shadow-[0_24px_60px_-20px_rgba(15,34,28,0.65)]"
            initial={{ scale: 0.72, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.9, ease: [0.2, 0.85, 0.2, 1] }}
          >
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_22%,#204a3e_0%,#132c24_58%,#0b1a15_100%)]" />
            <PolarAuroraSky intensity={1.15} shootingStar />
            <Snow count={20} />

            {/* North Star glowing at zenith */}
            <div className="absolute left-1/2 top-[7%] -translate-x-1/2">
              <motion.span
                className="absolute -inset-3 rounded-full bg-gold/35 blur-md"
                animate={reduce ? undefined : { scale: [0.9, 1.3, 0.9], opacity: [0.5, 0.95, 0.5] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              />
              <span className="starburst relative block h-6 w-6 bg-gold" style={{ animation: "twinkle 3.2s ease-in-out infinite" }} />
            </div>

            {/* Elevated North Pole Peaks, Glowing Workshop & Striped Signpost — clearly visible ABOVE the foreground gifts! */}
            <svg viewBox="0 0 400 240" preserveAspectRatio="none" className="absolute inset-x-0 top-[14%] h-[58%] w-full">
              {/* Snow-capped alpine ridge */}
              <path d="M0 200 L55 88 L112 126 L196 42 L280 116 L346 66 L400 112 L400 240 L0 240 Z" fill="#17382e" />
              <path d="M196 42 L222 72 L201 66 L190 79 L172 68 Z" fill="#e8f6f0" fillOpacity="0.62" />
              <path d="M346 66 L368 92 L351 86 L341 97 L326 88 Z" fill="#e8f6f0" fillOpacity="0.54" />
              <path d="M55 88 L72 108 L58 103 L50 112 L40 105 Z" fill="#e8f6f0" fillOpacity="0.45" />

              {/* Glowing North Pole Workshop village on upper-left ridge */}
              <g transform="translate(54, 72)">
                <ellipse cx="22" cy="30" rx="34" ry="18" fill="#edbd62" fillOpacity="0.22" />
                <polygon points="22,2 38,20 6,20" fill="#214337" stroke="#edbd62" strokeOpacity="0.75" strokeWidth="1.2" />
                <rect x="10" y="20" width="24" height="22" fill="#18382e" stroke="#edbd62" strokeOpacity="0.35" strokeWidth="1" />
                <rect x="17" y="25" width="9" height="9" rx="1.5" fill="#fff0bc" />
              </g>

              {/* Iconic red-and-white candy-cane North Pole signpost on upper-right ridge */}
              <g transform="translate(306, 56)">
                <rect x="10" y="10" width="6" height="54" rx="2.5" fill="#fdf6ea" />
                <path d="M10 19 L16 14 M10 30 L16 25 M10 41 L16 36 M10 52 L16 47" stroke="#d24b3e" strokeWidth="2.8" />
                <circle cx="13" cy="8" r="5" fill="#edbd62" />
                <rect x="-15" y="18" width="44" height="13" rx="3" fill="#fdf6ea" stroke="#87583f" strokeWidth="1.2" transform="rotate(-7 7 24)" />
                <text x="7" y="27" textAnchor="middle" fontSize="6.4" fontWeight="800" fill="#214337" transform="rotate(-7 7 24)">
                  NORTH POLE
                </text>
              </g>

              {/* Elevated snowy rail viaduct spanning the middle of the portal */}
              <rect x="0" y="128" width="400" height="4" fill="#edbd62" fillOpacity="0.6" />
              <path d="M0 132 L400 132 L400 240 L0 240 Z" fill="#10251e" />
              {[42, 118, 194, 270, 346].map((cx) => (
                <path key={cx} d={`M${cx - 26} 182 L${cx - 26} 152 A26 16 0 0 1 ${cx + 26} 152 L${cx + 26} 182 Z`} fill="#193b30" />
              ))}
              <path d="M0 131 Q100 127 200 131 T400 131 L400 136 L0 136 Z" fill="#fdf6ea" fillOpacity="0.72" />
            </svg>

            {/* Continuously chugging miniature Polar Express crossing the elevated viaduct ABOVE the gifts! */}
            <motion.div
              className="absolute left-0 top-[29%] h-[58px] w-[210px]"
              animate={reduce ? { x: 85 } : { x: [-200, 410] }}
              transition={reduce ? undefined : { duration: 10.5, repeat: Infinity, ease: "linear" }}
            >
              <MiniExpressTrain className="h-full w-full" />
            </motion.div>

            {/* Warm glowing snowdrift base inside the portal */}
            <div
              className="absolute inset-x-0 bottom-0 h-[26%]"
              style={{
                background: "linear-gradient(180deg, rgba(253,246,234,0) 0%, rgba(253,246,234,0.22) 55%, rgba(253,246,234,0.52) 100%)",
              }}
            />
          </motion.div>
        </DepthLayer>

        {/* Mid-back plane: moving vintage checker ribbon */}
        <DepthLayer z={-24} className="pointer-events-none absolute inset-0">
          <motion.div
            className="checker-band checker-roll absolute left-0 top-[68%] h-[10%] w-full opacity-75"
            style={{ rotate: -4 }}
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 0.75 }}
            transition={{ duration: 0.9, delay: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
          />
        </DepthLayer>

        {/* Mid plane: true SVG drawn golden orbital ring + dual sleigh-bell comets */}
        <DepthLayer z={-4} className="pointer-events-none absolute inset-0">
          <svg viewBox="0 0 500 400" className="h-full w-full overflow-visible">
            <g transform="rotate(-20 250 205)">
              <motion.ellipse
                cx="250"
                cy="205"
                rx="224"
                ry="102"
                fill="none"
                stroke="#edbd62"
                strokeWidth="4.5"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.95 }}
                transition={{ duration: 1.35, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
              />
              <motion.ellipse
                cx="250"
                cy="205"
                rx="238"
                ry="112"
                fill="none"
                stroke="#214337"
                strokeOpacity="0.16"
                strokeWidth="1.5"
                strokeDasharray="4 9"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.9, delay: 0.6 }}
              />
            </g>
          </svg>
          {/* Orbiting golden North Star comet */}
          <motion.div
            className="absolute inset-[25%_4%_22%_3%]"
            style={{ rotate: -20 }}
            animate={reduce ? undefined : { rotate: [-20, 340] }}
            transition={{ duration: 13.5, repeat: Infinity, ease: "linear" }}
          >
            <span className="absolute -top-2 left-1/2 h-3.5 w-3.5 rounded-full bg-gold shadow-[0_0_0_5px_rgba(237,189,98,.35),0_0_18px_rgba(237,189,98,.75)]" />
          </motion.div>
          {/* Counter-orbiting sleigh-bell coral spark */}
          <motion.div
            className="absolute inset-[25%_4%_22%_3%]"
            style={{ rotate: 160 }}
            animate={reduce ? undefined : { rotate: [160, 520] }}
            transition={{ duration: 19, repeat: Infinity, ease: "linear" }}
          >
            <span className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 rounded-full bg-coral shadow-[0_0_0_4px_rgba(206,126,105,.3)]" />
          </motion.div>
        </DepthLayer>

        {/* Foreground-mid plane: side parcels */}
        <DepthLayer z={22} className="absolute inset-0">
          <Parcel
            className="left-[16%] bottom-[9%] h-[28%] w-[22%]"
            wrap="#e6a08b"
            shade="#bd7663"
            ribbon="#fff1c5"
            outline="#a7584a"
            tilt={-6}
            delay={0.5}
          />
          <Parcel
            className="left-[62%] bottom-[11%] h-[36%] w-[25%]"
            wrap="#c6d8bd"
            shade="#658b78"
            ribbon="#f8e7aa"
            outline="#456d5d"
            tilt={10}
            delay={0.68}
          />
        </DepthLayer>

        {/* Hero front plane: center golden parcel + floating Golden Express Ticket */}
        <DepthLayer z={52} className="absolute inset-0">
          <Parcel
            className="left-[31%] bottom-[13%] h-[44%] w-[30%]"
            wrap="#f3ca79"
            shade="#bb8657"
            ribbon="#9d5241"
            outline="#87583f"
            tilt={-7}
            delay={0.35}
            withTag
          />

          {/* Floating Golden Polar Express Ticket hovering in front */}
          <motion.div
            className="pointer-events-none absolute left-[6%] top-[16%] overflow-hidden rounded-lg border-2 border-[#a87022] bg-gradient-to-br from-[#fae4a9] via-[#edbd62] to-[#d9973b] px-3 py-1.5 text-pine-3 shadow-[0_14px_28px_-10px_rgba(15,34,28,0.55)]"
            initial={{ opacity: 0, y: 20, rotate: -16 }}
            animate={reduce ? { opacity: 1, y: 0, rotate: -10 } : { opacity: 1, y: [0, -8, 0], rotate: [-11, -7, -11] }}
            transition={
              reduce
                ? { duration: 0.6 }
                : { opacity: { duration: 0.6, delay: 0.45 }, y: { duration: 4.6, repeat: Infinity, ease: "easeInOut" }, rotate: { duration: 4.6, repeat: Infinity, ease: "easeInOut" } }
            }
          >
            <span className="absolute -left-1.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-paper/90" />
            <span className="absolute -right-1.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-paper/90" />
            {!reduce ? (
              <span className="foil-sweep pointer-events-none absolute inset-y-0 left-0 w-9 bg-gradient-to-r from-transparent via-white/75 to-transparent" />
            ) : null}
            <div className="text-[7px] font-extrabold uppercase tracking-[0.2em] text-pine/80">Polar Express</div>
            <div className="font-display text-[12px] font-bold leading-tight tracking-wide text-pine-3">ADMIT ONE</div>
          </motion.div>
        </DepthLayer>

        {/* Closest foreground bokeh sparkles */}
        <DepthLayer z={82} className="pointer-events-none absolute inset-0">
          <Starburst size={32} className="right-[6%] top-[6%]" delay={0.2} />
          <Starburst size={18} color="#ce7e69" className="left-[5%] top-[44%]" delay={1.1} />
          <Starburst size={16} color="#214337" className="right-[18%] bottom-[4%]" delay={0.6} />
          <Starburst size={13} color="#d89136" className="left-[45%] top-[2%]" delay={1.8} />
          <motion.span
            className="absolute left-[13%] bottom-[8%] h-2.5 w-2.5 rounded-full bg-gold/75 blur-[1px]"
            animate={reduce ? undefined : { y: [0, -14, 0], opacity: [0.45, 0.95, 0.45] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.span
            className="absolute right-[10%] bottom-[26%] h-3 w-3 rounded-full bg-teal/75 blur-[1px]"
            animate={reduce ? undefined : { y: [0, 12, 0], opacity: [0.4, 0.9, 0.4] }}
            transition={{ duration: 5.2, delay: 0.9, repeat: Infinity, ease: "easeInOut" }}
          />
        </DepthLayer>
      </div>
    </CameraStage>
  );
}

/* A six-armed snowflake. */
function Flake({ size, opacity }: { size: number; opacity: number }) {
  return (
    <svg viewBox="-12 -12 24 24" width={size} height={size} style={{ opacity }} className="block">
      <g stroke="#fff" strokeWidth="1.6" strokeLinecap="round" fill="none">
        {[0, 60, 120].map((a) => (
          <g key={a} transform={`rotate(${a})`}>
            <path d="M0 -10V10" />
            <path d="M-3 -7.5L0 -5l3 -2.5M-3 7.5L0 5l3 2.5" />
          </g>
        ))}
      </g>
      <circle r="1.6" fill="#fff" />
    </svg>
  );
}

/**
 * Multi-plane depth snowfall (far dust, mid snowflakes, near bokeh) that scales
 * smoothly to any container height.
 */
export function Snow({ count = 36, className = "" }: { count?: number; className?: string }) {
  const reduce = useReducedMotion();
  const flakes = useMemo(() => {
    const r = (i: number, k: number) => {
      const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    return Array.from({ length: count }, (_, i) => {
      let k = 0;
      const rnd = () => r(i, k++);
      const plane = rnd();
      const kind: "far" | "mid" | "near" = plane < 0.42 ? "far" : plane < 0.82 ? "mid" : "near";
      return {
        kind,
        x: rnd() * 100,
        s: kind === "far" ? 2.5 + rnd() * 2.5 : kind === "mid" ? 10 + rnd() * 9 : 6 + rnd() * 5,
        d: kind === "far" ? 13 + rnd() * 8 : kind === "mid" ? 9 + rnd() * 7 : 6.5 + rnd() * 4.5,
        delay: -rnd() * 16,
        drift: Math.round((rnd() - 0.5) * (kind === "near" ? 60 : 38)),
        spin: Math.round((rnd() > 0.5 ? 1 : -1) * (110 + rnd() * 200)),
        o: kind === "far" ? 0.22 + rnd() * 0.18 : kind === "mid" ? 0.36 + rnd() * 0.24 : 0.22 + rnd() * 0.18,
      };
    });
  }, [count]);

  if (reduce) return null;

  return (
    <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className}`} aria-hidden>
      {flakes.map((f, i) => {
        const style = {
          left: `${f.x}%`,
          top: 0,
          height: "100%",
          "--flake-drift": `${f.drift}px`,
          "--flake-spin": `${f.spin}deg`,
          "--flake-o": f.o,
          animation: `snow-fall ${f.d}s linear ${f.delay}s infinite`,
        } as CSSProperties;
        return (
          <span key={i} className="absolute block will-change-transform" style={style}>
            {f.kind === "mid" ? (
              <Flake size={f.s} opacity={1} />
            ) : (
              <span
                className={`block rounded-full bg-white ${f.kind === "near" ? "blur-[1.5px]" : ""}`}
                style={{ width: f.s, height: f.s }}
              />
            )}
          </span>
        );
      })}
    </div>
  );
}

/**
 * Rich Polar Express & North Pole Station illustrated motion vignettes for the 3-step journey.
 */
export function StepMotionGraphic({ step }: { step: 1 | 2 | 3 }) {
  const reduce = useReducedMotion();

  if (step === 1) {
    // Platform 1: Gleaming Golden Ticket punched with star sparks + glowing passenger carriage windows!
    return (
      <div className="relative mb-4 h-32 w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_20%,#1c473b_0%,#0c201a_85%)] ring-1 ring-gold/25" aria-hidden>
        <svg viewBox="0 0 320 128" className="h-full w-full">
          {/* Midnight snowy backdrop & glowing carriage windows */}
          <path d="M0 112 Q80 100 160 110 T320 106 L320 128 L0 128 Z" fill="#173a2f" />
          <rect x="18" y="76" width="284" height="36" rx="5" fill="#10251e" stroke="#edbd62" strokeOpacity="0.45" strokeWidth="1.2" />
          <rect x="18" y="102" width="284" height="3.5" fill="#b9604b" fillOpacity="0.85" />
          {[34, 84, 134, 184, 234, 272].map((x, idx) => (
            <motion.rect
              key={x}
              x={x}
              y="84"
              width="26"
              height="14"
              rx="2.5"
              fill="#fde6a4"
              animate={reduce ? undefined : { opacity: [0.35, 1, 1, 0.45] }}
              transition={{ duration: 3.6, delay: idx * 0.35, repeat: Infinity, ease: "easeInOut" }}
            />
          ))}

          {/* Floating Golden Ticket gliding across platform sky */}
          <motion.g
            animate={reduce ? undefined : { y: [0, -6, 0], rotate: [-4, 2, -4] }}
            transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "160px 42px" }}
          >
            <rect x="92" y="18" width="136" height="46" rx="7" fill="url(#goldTicketGrad)" stroke="#a87022" strokeWidth="1.8" />
            <circle cx="92" cy="41" r="6" fill="#0f2821" />
            <circle cx="228" cy="41" r="6" fill="#0f2821" />
            <rect x="102" y="24" width="116" height="34" rx="4" fill="none" stroke="#7c5015" strokeOpacity="0.45" strokeDasharray="3 2" />
            <text x="160" y="38" textAnchor="middle" fontSize="8" fontWeight="800" letterSpacing="1.6" fill="#214337">
              NORTH POLE EXPRESS
            </text>
            <text x="160" y="51" textAnchor="middle" fontSize="11" fontWeight="800" letterSpacing="1" fill="#132922">
              ADMIT ONE · INVITE
            </text>
          </motion.g>

          {/* Sparkling golden punch stars */}
          {[
            [64, 28, 0],
            [256, 30, 0.7],
            [244, 58, 1.3],
            [74, 58, 1.9],
          ].map(([cx, cy, d], i) => (
            <motion.circle
              key={i}
              cx={cx}
              cy={cy}
              r="2.8"
              fill="#fde6a4"
              animate={reduce ? undefined : { scale: [0.4, 1.4, 0.4], opacity: [0.2, 1, 0.2] }}
              transition={{ duration: 2.2, delay: d, repeat: Infinity }}
              style={{ transformOrigin: `${cx}px ${cy}px` }}
            />
          ))}

          <defs>
            <linearGradient id="goldTicketGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fceab6" />
              <stop offset="50%" stopColor="#edbd62" />
              <stop offset="100%" stopColor="#d89136" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    );
  }

  if (step === 2) {
    // Santa's Workshop: Arched snowy window + ribbon-wrapped gift parcels gliding across a brass workbench!
    return (
      <div className="relative mb-4 h-32 w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_18%,#214b3e_0%,#0e221b_85%)] ring-1 ring-gold/25" aria-hidden>
        <svg viewBox="0 0 320 128" className="h-full w-full">
          {/* Arched workshop window looking out on snowy night */}
          <path d="M110 88 L110 44 A50 38 0 0 1 210 44 L210 88 Z" fill="#091916" stroke="#edbd62" strokeOpacity="0.45" strokeWidth="1.5" />
          <line x1="160" y1="6" x2="160" y2="88" stroke="#edbd62" strokeOpacity="0.35" strokeWidth="1.2" />
          <line x1="110" y1="50" x2="210" y2="50" stroke="#edbd62" strokeOpacity="0.35" strokeWidth="1.2" />

          {/* Falling snow outside the workshop window */}
          {[126, 144, 174, 192].map((sx, idx) => (
            <motion.circle
              key={sx}
              cx={sx}
              cy={26 + idx * 8}
              r="2"
              fill="#fdf6ea"
              animate={reduce ? undefined : { y: [0, 48], opacity: [0, 0.9, 0] }}
              transition={{ duration: 2.8, delay: idx * 0.55, repeat: Infinity, ease: "linear" }}
            />
          ))}

          {/* Wooden workshop conveyor bench */}
          <rect x="16" y="88" width="288" height="12" rx="4" fill="#3a281c" stroke="#edbd62" strokeOpacity="0.4" strokeWidth="1" />
          <rect x="28" y="100" width="264" height="18" rx="3" fill="#173228" />

          {/* 3 Illustrated wrapped parcels gliding along the workshop conveyor */}
          {[
            { x: 46, wrap: "#e6a08b", ribbon: "#fff1c5", price: "$45", d: 0 },
            { x: 136, wrap: "#f3ca79", ribbon: "#9d5241", price: "$38", d: 0.4 },
            { x: 226, wrap: "#96bdb0", ribbon: "#fdf6ea", price: "$29", d: 0.8 },
          ].map((g) => (
            <motion.g
              key={g.x}
              animate={reduce ? undefined : { y: [0, -5, 0] }}
              transition={{ duration: 2.8, delay: g.d, repeat: Infinity, ease: "easeInOut" }}
            >
              <rect x={g.x} y="54" width="44" height="34" rx="4" fill={g.wrap} stroke="#173127" strokeWidth="1.4" />
              <rect x={g.x - 3} y="49" width="50" height="9" rx="2.5" fill={g.wrap} stroke="#173127" strokeWidth="1.3" />
              <rect x={g.x + 19} y="49" width="6" height="39" fill={g.ribbon} />
              <circle cx={g.x + 16} cy="46" r="4" fill={g.ribbon} />
              <circle cx={g.x + 28} cy="46" r="4" fill={g.ribbon} />
              {/* Glowing price tag pill */}
              <rect x={g.x + 6} y="103" width="32" height="12" rx="6" fill="#edbd62" fillOpacity="0.25" />
              <text x={g.x + 22} y="111.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fde6a4">
                {g.price}
              </text>
            </motion.g>
          ))}
        </svg>
      </div>
    );
  }

  // Step 3: North Pole Square Compass & Embossed Wax Seal under radiating North Star beams
  const nodes = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    return {
      cx: 160 + Math.cos(a) * 44,
      cy: 64 + Math.sin(a) * 40,
      color: ["#edbd62", "#96bdb0", "#ce7e69", "#f8e9ce", "#c6d8bd", "#f3ca79"][i],
    };
  });

  return (
    <div className="relative mb-4 h-32 w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_50%,#214c3f_0%,#0c201a_85%)] ring-1 ring-gold/25" aria-hidden>
      <svg viewBox="0 0 320 128" className="h-full w-full">
        {/* Compass rays */}
        <line x1="160" y1="8" x2="160" y2="120" stroke="#edbd62" strokeOpacity="0.24" strokeWidth="1" />
        <line x1="92" y1="64" x2="228" y2="64" stroke="#edbd62" strokeOpacity="0.24" strokeWidth="1" />
        <circle cx="160" cy="64" r="44" fill="none" stroke="#edbd62" strokeOpacity="0.38" strokeWidth="1.5" strokeDasharray="3 5" />
        <circle cx="160" cy="64" r="56" fill="none" stroke="#96bdb0" strokeOpacity="0.2" strokeWidth="1" />

        {/* Orbiting passenger lanterns connected by golden secret match lines */}
        <motion.g
          animate={reduce ? undefined : { rotate: 360 }}
          transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "160px 64px" }}
        >
          {nodes.map((n, i) => {
            const next = nodes[(i + 1) % nodes.length];
            return (
              <g key={i}>
                <line x1={n.cx} y1={n.cy} x2={next.cx} y2={next.cy} stroke="#edbd62" strokeOpacity="0.4" strokeWidth="1.4" />
                <circle cx={n.cx} cy={n.cy} r="7.5" fill={n.color} stroke="#0f241d" strokeWidth="1.8" />
                <circle cx={n.cx} cy={n.cy} r="2.2" fill="#fff7de" />
              </g>
            );
          })}
        </motion.g>

        {/* Central pulsing North Pole Wax Seal */}
        <motion.g
          animate={reduce ? undefined : { scale: [1, 1.12, 1] }}
          transition={{ duration: 2.3, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "160px 64px" }}
        >
          <circle cx="160" cy="64" r="19" fill="#b9604b" />
          <circle cx="160" cy="64" r="14.5" fill="#ce7e69" stroke="#fde6a4" strokeOpacity="0.65" strokeWidth="1.2" />
          <text x="160" y="69.5" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="700" fontSize="16" fill="#fdf6ea">
            S
          </text>
        </motion.g>
      </svg>
    </div>
  );
}

export function WaitingEnvelopeScene({ joined, total }: { joined: number; total: number }) {
  return <NorthPoleWaitingScene joined={joined} total={total} />;
}
