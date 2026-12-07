"use client";

import {
  motion,
  useAnimationFrame,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

type CameraStageProps = {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  perspective?: number;
  /** Continuous ambient camera drift strength (0 disables, 1 is default). */
  drift?: number;
  /** Interactive mouse/pointer parallax strength (0 disables, 1 is default). */
  pointer?: number;
  /** Adds subtle scroll-linked camera dolly & tilt as the stage crosses the viewport. */
  scrollDolly?: boolean;
  /** Directed camera overrides (great for choreographed sequences like the envelope reveal). */
  cameraX?: number;
  cameraY?: number;
  cameraZoom?: number;
  cameraRotateX?: number;
  cameraRotateY?: number;
  cameraRoll?: number;
  /** Spring stiffness for directed camera transitions. */
  rigSpeed?: "gentle" | "cinematic" | "snappy";
};

const RIG_SPRINGS = {
  gentle: { stiffness: 70, damping: 20, mass: 1.1 },
  cinematic: { stiffness: 110, damping: 22, mass: 1 },
  snappy: { stiffness: 220, damping: 24, mass: 0.85 },
};

/**
 * A 3D perspective camera viewport that keeps the scene alive with continuous
 * organic camera drift (figure-8 crane motion + subtle breathing dolly),
 * pointer parallax steering, optional scroll dolly, and directed camera keyframes.
 * Everything runs on MotionValues (zero React re-renders per animation frame)
 * and automatically rests cleanly under `prefers-reduced-motion`.
 */
export function CameraStage({
  children,
  className = "",
  innerClassName = "",
  perspective = 1100,
  drift = 1,
  pointer = 1,
  scrollDolly = false,
  cameraX = 0,
  cameraY = 0,
  cameraZoom = 1,
  cameraRotateX = 0,
  cameraRotateY = 0,
  cameraRoll = 0,
  rigSpeed = "cinematic",
}: CameraStageProps) {
  const reduce = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);

  // Continuous ambient drift values (updated via rAF)
  const driftX = useMotionValue(0);
  const driftY = useMotionValue(0);
  const driftRX = useMotionValue(0);
  const driftRY = useMotionValue(0);
  const driftRZ = useMotionValue(0);
  const driftScale = useMotionValue(1);

  // Interactive pointer offsets (spring-damped)
  const rawPtrX = useMotionValue(0);
  const rawPtrY = useMotionValue(0);
  const ptrX = useSpring(rawPtrX, { stiffness: 90, damping: 22, mass: 0.9 });
  const ptrY = useSpring(rawPtrY, { stiffness: 90, damping: 22, mass: 0.9 });

  // Directed camera targets (spring-damped)
  const springCfg = RIG_SPRINGS[rigSpeed];
  const dirX = useSpring(cameraX, springCfg);
  const dirY = useSpring(cameraY, springCfg);
  const dirZoom = useSpring(cameraZoom, springCfg);
  const dirRX = useSpring(cameraRotateX, springCfg);
  const dirRY = useSpring(cameraRotateY, springCfg);
  const dirRZ = useSpring(cameraRoll, springCfg);

  useEffect(() => {
    dirX.set(reduce ? 0 : cameraX);
    dirY.set(reduce ? 0 : cameraY);
    dirZoom.set(reduce ? 1 : cameraZoom);
    dirRX.set(reduce ? 0 : cameraRotateX);
    dirRY.set(reduce ? 0 : cameraRotateY);
    dirRZ.set(reduce ? 0 : cameraRoll);
  }, [reduce, cameraX, cameraY, cameraZoom, cameraRotateX, cameraRotateY, cameraRoll, dirX, dirY, dirZoom, dirRX, dirRY, dirRZ]);

  // Optional scroll-driven crane pan & tilt
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });
  const scrollPanY = useTransform(scrollYProgress, [0, 0.5, 1], scrollDolly && !reduce ? [18, 0, -22] : [0, 0, 0]);
  const scrollTiltX = useTransform(scrollYProgress, [0, 0.5, 1], scrollDolly && !reduce ? [4, 0, -4] : [0, 0, 0]);
  const scrollScale = useTransform(scrollYProgress, [0, 0.5, 1], scrollDolly && !reduce ? [0.97, 1.02, 0.985] : [1, 1, 1]);

  // Continuous multi-harmonic Lissajous camera drift (never repeats stiffly)
  useAnimationFrame((time) => {
    if (reduce || drift <= 0) {
      driftX.set(0);
      driftY.set(0);
      driftRX.set(0);
      driftRY.set(0);
      driftRZ.set(0);
      driftScale.set(1);
      return;
    }
    const t = time * 0.001;
    driftRY.set((Math.sin(t * 0.52) * 4.2 + Math.cos(t * 0.27) * 1.8) * drift);
    driftRX.set((Math.cos(t * 0.43) * 2.8 + Math.sin(t * 0.21) * 1.1) * drift);
    driftRZ.set((Math.sin(t * 0.31) * 0.75 + Math.cos(t * 0.17) * 0.35) * drift);
    driftX.set((Math.sin(t * 0.41) * 7.5 + Math.cos(t * 0.19) * 3.5) * drift);
    driftY.set((Math.cos(t * 0.37) * 5.5 + Math.sin(t * 0.23) * 2.5) * drift);
    driftScale.set(1 + Math.sin(t * 0.36) * 0.018 * drift);
  });

  // Combine ambient + pointer + scroll + directed camera channels
  const totalX = useTransform([driftX, ptrX, dirX], ([d, p, c]: number[]) => d + p * 12 * pointer + c);
  const totalY = useTransform([driftY, ptrY, scrollPanY, dirY], ([d, p, s, c]: number[]) => d + p * 9 * pointer + s + c);
  const totalRX = useTransform([driftRX, ptrY, scrollTiltX, dirRX], ([d, p, s, c]: number[]) => d - p * 6.5 * pointer + s + c);
  const totalRY = useTransform([driftRY, ptrX, dirRY], ([d, p, c]: number[]) => d + p * 8.5 * pointer + c);
  const totalRZ = useTransform([driftRZ, dirRZ], ([d, c]: number[]) => d + c);
  const totalScale = useTransform([driftScale, scrollScale, dirZoom], ([d, s, c]: number[]) => d * s * c);

  const transform = useMotionTemplate`translate3d(${totalX}px, ${totalY}px, 0) scale(${totalScale}) rotateX(${totalRX}deg) rotateY(${totalRY}deg) rotateZ(${totalRZ}deg)`;

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || pointer <= 0 || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    rawPtrX.set(Math.max(-1, Math.min(1, nx)));
    rawPtrY.set(Math.max(-1, Math.min(1, ny)));
  };

  const handleLeave = () => {
    rawPtrX.set(0);
    rawPtrY.set(0);
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`relative ${className}`}
      style={{ perspective }}
    >
      <motion.div
        className={`relative h-full w-full will-change-transform ${innerClassName}`}
        style={{
          transformStyle: "preserve-3d",
          transform,
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Places a layer at a physical Z-depth inside a `CameraStage` so camera orbits,
 * pans, and dollies automatically create genuine parallax separation.
 */
export function DepthLayer({
  z = 0,
  className = "",
  style,
  children,
}: {
  z?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <div
      className={className}
      style={{
        ...style,
        transform: reduce ? style?.transform : `translateZ(${z}px) ${style?.transform ?? ""}`.trim(),
        transformStyle: "preserve-3d",
      }}
    >
      {children}
    </div>
  );
}

/**
 * Scroll-driven camera dolly section wrapper: gently scales and pans content
 * as the reader moves down the page, giving bands a tactile cinematic crane feel.
 */
export function ScrollCameraBand({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 });
  const scale = useTransform(smooth, [0, 0.35, 0.7, 1], reduce ? [1, 1, 1, 1] : [0.975, 1, 1, 0.985]);
  const y = useTransform(smooth, [0, 1], reduce ? [0, 0] : [18, -14]);
  const glowX = useTransform(smooth, [0, 1], reduce ? ["50%", "50%"] : ["22%", "78%"]);

  return (
    <motion.div ref={ref} style={{ scale, y }} className={`relative will-change-transform ${className}`}>
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -inset-x-10 -top-24 h-64 opacity-25 blur-3xl"
        style={{
          left: glowX,
          width: "45%",
          transform: "translateX(-50%)",
          background: "radial-gradient(circle, rgba(237,189,98,0.55) 0%, transparent 70%)",
        }}
      />
      {children}
    </motion.div>
  );
}

/** Top viewport holiday scroll-progress ribbon with a sparkling golden leading edge. */
export function ScrollProgressRibbon() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 32, restDelta: 0.001 });
  if (reduce) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-pine/[0.06]" aria-hidden>
      <motion.div
        className="h-full origin-left bg-gradient-to-r from-pine via-coral to-gold"
        style={{ scaleX }}
      />
    </div>
  );
}

/**
 * Reusable celebratory micro-burst (starbursts + expanding halo ring).
 * Increment `burstKey` whenever you want to fire a celebration pop!
 */
const BURST_ANGLES = Array.from({ length: 10 }, (_, i) => {
  const angle = (i / 10) * Math.PI * 2 + (i % 2 ? 0.15 : -0.1);
  return {
    i,
    x: Math.cos(angle) * (28 + (i % 3) * 14),
    y: Math.sin(angle) * (24 + (i % 3) * 12) - 8,
    rot: (i % 2 ? 1 : -1) * (120 + i * 25),
    size: i % 3 === 0 ? 11 : 7,
    star: i % 2 === 0,
    color: ["#edbd62", "#ce7e69", "#96bdb0", "#214337"][i % 4],
  };
});

export function SparkleBurst({ burstKey, className = "" }: { burstKey: number; className?: string }) {
  const reduce = useReducedMotion();
  if (!burstKey || reduce) return null;
  return (
    <div key={burstKey} className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-visible ${className}`} aria-hidden>
      <motion.span
        className="absolute h-10 w-10 rounded-full border-2 border-gold"
        initial={{ scale: 0.3, opacity: 0.9 }}
        animate={{ scale: 2.1, opacity: 0 }}
        transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }}
      />
      {BURST_ANGLES.map((p) => (
        <motion.span
          key={p.i}
          className={`absolute block ${p.star ? "starburst" : "rounded-full"}`}
          style={{ width: p.size, height: p.size, background: p.color }}
          initial={{ x: 0, y: 0, scale: 0.3, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: p.y, scale: [0.4, 1.15, 0], opacity: [1, 1, 0], rotate: p.rot }}
          transition={{ duration: 0.65, ease: [0.16, 0.85, 0.3, 1] }}
        />
      ))}
    </div>
  );
}
