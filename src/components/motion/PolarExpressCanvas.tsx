"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

type Mode = "express" | "village";

interface Flake {
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  z: number; // 0.25 (far) .. 1.6 (near bokeh)
  r: number;
  vx: number;
  vy: number;
  phase: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  gold: boolean;
}

interface SteamPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

/**
 * Real-time 60fps HTML5 Canvas Polar Express & North Pole Cinematography Engine.
 * Continuously moves the virtual camera (organic aerial crane dolly + pan + scroll parallax +
 * pointer steering) across layered Northern Lights, snow-capped alpine peaks, glowing North Pole
 * Workshop & Clocktower, frozen Arctic lake reflections, a detailed steam locomotive with
 * volumetric headlight beam + live steam/ember particles, and a 3D depth-projected snowstorm.
 */
export function PolarExpressCanvas({
  mode = "express",
  className = "",
}: {
  mode?: Mode;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    // Smooth pointer & scroll camera steering
    let targetPtrX = 0;
    let targetPtrY = 0;
    let ptrX = 0;
    let ptrY = 0;
    let scrollFactor = 0;

    // Deterministic pseudo-random helper
    let seed = mode === "express" ? 4219 : 8831;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Build starfield
    const stars: Star[] = Array.from({ length: 115 }, () => ({
      x: rand(),
      y: rand() * 0.56,
      r: 0.6 + rand() * 1.65,
      phase: rand() * Math.PI * 2,
      speed: 1.1 + rand() * 2.2,
      gold: rand() > 0.72,
    }));

    // Build 3D depth snowfield
    const flakes: Flake[] = Array.from({ length: 165 }, () => {
      const z = 0.28 + Math.pow(rand(), 1.35) * 1.35;
      return {
        x: rand(),
        y: rand(),
        z,
        r: (0.9 + rand() * 2.3) * z,
        vx: -(0.008 + rand() * 0.018) * z,
        vy: (0.032 + rand() * 0.045) * z,
        phase: rand() * Math.PI * 2,
      };
    });

    const steam: SteamPuff[] = [];
    const sparks: Spark[] = [];

    // Shooting star state
    let shootTimer = 3.2;
    let shootLife = -1;
    let shootX = 0.25;
    let shootY = 0.14;

    // Santa's sleigh silhouette flying across the aurora sky every ~24s
    let sleighTimer = 7.5;
    let sleighProgress = -1; // 0..1 when flying across sky

    let inView = true;
    let pageVisible = typeof document === "undefined" ? true : document.visibilityState !== "hidden";
    let running = false;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (reduce) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetPtrX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      targetPtrY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      targetPtrX = Math.max(-1, Math.min(1, targetPtrX));
      targetPtrY = Math.max(-1, Math.min(1, targetPtrY));
    };

    const onScroll = () => {
      const rect = canvas.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const progress = (vh - rect.top) / (vh + rect.height);
      scrollFactor = Math.max(0, Math.min(1, progress));
    };

    resize();
    onScroll();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    let lastTs = performance.now();
    let elapsed = 0;

    // Seed initial steam trail so frame 0 looks alive immediately
    if (mode === "express") {
      for (let i = 0; i < 16; i++) {
        const age = i * 0.14;
        steam.push({
          x: -age * 62,
          y: -age * 28 - Math.sin(i) * 4,
          vx: -54 - rand() * 20,
          vy: -16 - rand() * 12,
          r: 8 + age * 14,
          life: age,
          maxLife: 2.3 + rand() * 0.6,
        });
      }
    }

    const drawAurora = (t: number, camX: number, camY: number) => {
      const ribbons = [
        {
          yBase: height * 0.19 + camY * 0.16,
          amp: height * 0.055,
          freq: 0.0024,
          speed: 0.38,
          bandH: height * 0.25,
          c1: "rgba(62, 232, 182, 0.34)",
          c2: "rgba(96, 206, 212, 0.14)",
          phase: 0,
        },
        {
          yBase: height * 0.15 + camY * 0.12,
          amp: height * 0.048,
          freq: 0.0031,
          speed: -0.29,
          bandH: height * 0.22,
          c1: "rgba(237, 189, 98, 0.24)",
          c2: "rgba(74, 214, 174, 0.10)",
          phase: 2.1,
        },
        {
          yBase: height * 0.24 + camY * 0.2,
          amp: height * 0.04,
          freq: 0.0019,
          speed: 0.24,
          bandH: height * 0.18,
          c1: "rgba(116, 196, 224, 0.22)",
          c2: "rgba(62, 232, 182, 0.06)",
          phase: 4.3,
        },
      ];

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (const r of ribbons) {
        const grad = ctx.createLinearGradient(0, r.yBase - r.bandH * 0.65, 0, r.yBase + r.bandH * 0.85);
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(0.32, r.c2);
        grad.addColorStop(0.58, r.c1);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;

        ctx.beginPath();
        const step = Math.max(24, width / 32);
        for (let x = -40; x <= width + 40; x += step) {
          const wx = x + camX * 0.18;
          const y =
            r.yBase +
            Math.sin(wx * r.freq + t * r.speed + r.phase) * r.amp +
            Math.cos(wx * r.freq * 1.7 - t * r.speed * 0.6) * (r.amp * 0.45);
          if (x === -40) ctx.moveTo(x, y - r.bandH * 0.45);
          else ctx.lineTo(x, y - r.bandH * 0.45);
        }
        for (let x = width + 40; x >= -40; x -= step) {
          const wx = x + camX * 0.18;
          const y =
            r.yBase +
            Math.sin(wx * r.freq + t * r.speed + r.phase) * r.amp +
            Math.cos(wx * r.freq * 1.7 - t * r.speed * 0.6) * (r.amp * 0.45);
          ctx.lineTo(x, y + r.bandH * 0.58);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    const drawNorthStar = (x: number, y: number, t: number, scale = 1) => {
      const pulse = 0.88 + Math.sin(t * 2.4) * 0.14;
      ctx.save();
      ctx.translate(x, y);

      // Soft warm halo
      const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 56 * scale * pulse);
      halo.addColorStop(0, "rgba(255, 245, 210, 0.72)");
      halo.addColorStop(0.32, "rgba(237, 189, 98, 0.28)");
      halo.addColorStop(1, "rgba(237, 189, 98, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 56 * scale * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Anamorphic 4-point star flare
      ctx.fillStyle = "#fff7de";
      const drawSpike = (len: number, thick: number, rot: number) => {
        ctx.save();
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(0, -len);
        ctx.quadraticCurveTo(thick, -thick, len, 0);
        ctx.quadraticCurveTo(thick, thick, 0, len);
        ctx.quadraticCurveTo(-thick, thick, -len, 0);
        ctx.quadraticCurveTo(-thick, -thick, 0, -len);
        ctx.fill();
        ctx.restore();
      };
      drawSpike(22 * scale * pulse, 2.2 * scale, 0);
      ctx.globalAlpha = 0.6;
      drawSpike(12 * scale * pulse, 1.4 * scale, Math.PI / 4);
      ctx.restore();
    };

    const drawMountainRange = (
      horizonY: number,
      camOffsetX: number,
      peaks: Array<[number, number]>,
      bodyColor: string,
      snowAlpha: number,
    ) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-120, height);
      for (const [px, py] of peaks) {
        ctx.lineTo(px * width + camOffsetX, horizonY - py * height);
      }
      ctx.lineTo(width + 140, height);
      ctx.closePath();
      ctx.fillStyle = bodyColor;
      ctx.fill();

      // Moonlit snow faces on tallest peaks
      ctx.fillStyle = `rgba(222, 244, 238, ${snowAlpha})`;
      for (let i = 1; i < peaks.length - 1; i++) {
        const [px, py] = peaks[i];
        const [, prevY] = peaks[i - 1];
        const [, nextY] = peaks[i + 1];
        if (py > prevY && py > nextY && py > 0.14) {
          const sx = px * width + camOffsetX;
          const sy = horizonY - py * height;
          const capH = Math.min(42, py * height * 0.34);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + capH * 0.85, sy + capH);
          ctx.lineTo(sx + capH * 0.25, sy + capH * 0.72);
          ctx.lineTo(sx - capH * 0.1, sy + capH * 1.05);
          ctx.lineTo(sx - capH * 0.72, sy + capH * 0.85);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    };

    const drawNorthPoleTown = (cx: number, baseY: number, scale: number, t: number) => {
      ctx.save();
      ctx.translate(cx, baseY);
      ctx.scale(scale, scale);

      // Warm golden North Pole town mist glow
      const mist = ctx.createRadialGradient(0, -18, 8, 0, -18, 130);
      mist.addColorStop(0, "rgba(245, 206, 118, 0.42)");
      mist.addColorStop(0.55, "rgba(237, 189, 98, 0.14)");
      mist.addColorStop(1, "rgba(237, 189, 98, 0)");
      ctx.fillStyle = mist;
      ctx.beginPath();
      ctx.arc(0, -18, 130, 0, Math.PI * 2);
      ctx.fill();

      // Workshop buildings + Clocktower
      const drawHouse = (x: number, w: number, h: number, roofH: number, wins: number) => {
        ctx.fillStyle = "#112822";
        ctx.fillRect(x, -h, w, h);
        ctx.beginPath();
        ctx.moveTo(x - 5, -h);
        ctx.lineTo(x + w / 2, -h - roofH);
        ctx.lineTo(x + w + 5, -h);
        ctx.closePath();
        ctx.fillStyle = "#17372e";
        ctx.fill();
        // Snow roof edge
        ctx.strokeStyle = "rgba(244, 249, 246, 0.65)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 4, -h);
        ctx.lineTo(x + w / 2, -h - roofH);
        ctx.lineTo(x + w + 4, -h);
        ctx.stroke();

        // Warm lit windows
        const gap = w / (wins + 1);
        for (let i = 1; i <= wins; i++) {
          const flicker = 0.88 + Math.sin(t * 2.1 + x + i * 1.7) * 0.12;
          ctx.fillStyle = `rgba(255, 232, 163, ${flicker})`;
          ctx.fillRect(x + gap * i - 3.5, -h + 8, 7, 10);
        }
      };

      drawHouse(-92, 42, 30, 20, 2);
      drawHouse(-46, 36, 40, 24, 2);
      drawHouse(42, 44, 34, 22, 3);
      drawHouse(88, 34, 26, 18, 2);

      // Center North Pole Clocktower Spire
      ctx.fillStyle = "#132c25";
      ctx.fillRect(-16, -68, 32, 68);
      ctx.beginPath();
      ctx.moveTo(-22, -68);
      ctx.lineTo(0, -108);
      ctx.lineTo(22, -68);
      ctx.closePath();
      ctx.fillStyle = "#1c4237";
      ctx.fill();
      ctx.strokeStyle = "#edbd62";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Glowing golden clock face
      ctx.fillStyle = "#fff1c2";
      ctx.beginPath();
      ctx.arc(0, -52, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#173127";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.lineTo(0, -58);
      ctx.moveTo(0, -52);
      ctx.lineTo(4.5, -52);
      ctx.stroke();

      // Giant illuminated North Pole Christmas Tree beside Clocktower
      const tx = 24;
      ctx.fillStyle = "#143d2f";
      for (let tier = 0; tier < 4; tier++) {
        const ty = -14 - tier * 13;
        const tw = 22 - tier * 4;
        ctx.beginPath();
        ctx.moveTo(tx, ty - 18);
        ctx.lineTo(tx + tw, ty);
        ctx.lineTo(tx - tw, ty);
        ctx.closePath();
        ctx.fill();
      }
      // Twinkling warm tree lights
      const treeLights = [
        [-10, -20],
        [4, -22],
        [12, -18],
        [-7, -33],
        [6, -34],
        [-3, -46],
        [4, -44],
      ];
      treeLights.forEach(([lx, ly], idx) => {
        const a = 0.55 + 0.45 * Math.sin(t * 3.5 + idx * 1.4);
        ctx.fillStyle = idx % 2 === 0 ? `rgba(255, 224, 130, ${a})` : `rgba(242, 136, 114, ${a})`;
        ctx.beginPath();
        ctx.arc(tx + lx, ly, 2.1, 0, Math.PI * 2);
        ctx.fill();
      });
      // Star atop tree
      ctx.fillStyle = "#fff4cc";
      ctx.beginPath();
      ctx.arc(tx, -69, 3.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawScrollingPines = (
      baseY: number,
      scrollOffset: number,
      spacing: number,
      minH: number,
      maxH: number,
      color: string,
      snowCap: boolean,
    ) => {
      const wrapped = ((scrollOffset % spacing) + spacing) % spacing;
      const count = Math.ceil(width / spacing) + 4;
      ctx.save();
      for (let i = -2; i < count; i++) {
        const idx = Math.floor(scrollOffset / spacing) + i;
        const hSeed = Math.abs(Math.sin(idx * 12.9898) * 43758.5453) % 1;
        const treeH = minH + hSeed * (maxH - minH);
        const treeW = treeH * 0.44;
        const x = i * spacing - wrapped;
        const y = baseY;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x, y - treeH);
        ctx.lineTo(x + treeW * 0.65, y - treeH * 0.48);
        ctx.lineTo(x + treeW * 0.35, y - treeH * 0.5);
        ctx.lineTo(x + treeW, y);
        ctx.lineTo(x - treeW, y);
        ctx.lineTo(x - treeW * 0.35, y - treeH * 0.5);
        ctx.lineTo(x - treeW * 0.65, y - treeH * 0.48);
        ctx.closePath();
        ctx.fill();

        if (snowCap) {
          ctx.fillStyle = "rgba(232, 246, 240, 0.38)";
          ctx.beginPath();
          ctx.moveTo(x, y - treeH);
          ctx.lineTo(x + treeW * 0.32, y - treeH * 0.72);
          ctx.lineTo(x, y - treeH * 0.78);
          ctx.lineTo(x - treeW * 0.32, y - treeH * 0.72);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    };

    const drawExpressTrain = (
      noseX: number,
      railY: number,
      scale: number,
      t: number,
      dt: number,
      headlightInfo: { x: number; y: number; len: number; spread: number },
    ) => {
      const chugBounce = reduce ? 0 : Math.sin(t * 14) * 0.85;
      const wheelAngle = reduce ? 0 : t * 6.2;

      // Update steam & ember particles anchored to smokestack world position
      const stackX = noseX - 38 * scale;
      const stackY = railY - 62 * scale + chugBounce;

      if (!reduce) {
        if (Math.random() < dt * 16) {
          steam.push({
            x: stackX,
            y: stackY,
            vx: (-48 - Math.random() * 34) * scale,
            vy: (-22 - Math.random() * 18) * scale,
            r: (6 + Math.random() * 5) * scale,
            life: 0,
            maxLife: 2.1 + Math.random() * 1.1,
          });
        }
        if (Math.random() < dt * 12) {
          sparks.push({
            x: stackX + (Math.random() - 0.5) * 6 * scale,
            y: stackY + 4 * scale,
            vx: (-62 - Math.random() * 55) * scale,
            vy: (-32 - Math.random() * 26) * scale,
            life: 0,
            maxLife: 0.7 + Math.random() * 0.65,
          });
        }
      }

      // Draw soft billowing volumetric steam clouds
      for (let i = steam.length - 1; i >= 0; i--) {
        const p = steam[i];
        if (!reduce) {
          p.life += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.992;
          p.vy -= 2.5 * dt;
          p.r += 16 * scale * dt;
        }
        if (p.life >= p.maxLife) {
          steam.splice(i, 1);
          continue;
        }
        const prog = p.life / p.maxLife;
        const alpha = Math.sin(prog * Math.PI) * 0.34;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        // Warm golden ember glow near stack, cool silver-cream higher up
        if (prog < 0.25) {
          g.addColorStop(0, `rgba(255, 232, 184, ${alpha * 1.1})`);
        } else {
          g.addColorStop(0, `rgba(232, 244, 240, ${alpha})`);
        }
        g.addColorStop(1, "rgba(232, 244, 240, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw firebox ember sparks curling through the steam
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        if (!reduce) {
          s.life += dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vy += 12 * dt;
        }
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        const a = 1 - s.life / s.maxLife;
        ctx.fillStyle = `rgba(255, 206, 108, ${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.6 * scale, 0, Math.PI * 2);
        ctx.fill();
      }

      // Volumetric golden headlamp cone cutting through the midnight snow
      const lampX = noseX - 10 * scale;
      const lampY = railY - 34 * scale + chugBounce;
      const beamLen = 250 * scale;
      const beamSpread = 74 * scale;
      headlightInfo.x = lampX;
      headlightInfo.y = lampY;
      headlightInfo.len = beamLen;
      headlightInfo.spread = beamSpread;

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const beamGrad = ctx.createLinearGradient(lampX, lampY, lampX + beamLen, lampY);
      beamGrad.addColorStop(0, "rgba(255, 244, 204, 0.72)");
      beamGrad.addColorStop(0.32, "rgba(237, 189, 98, 0.30)");
      beamGrad.addColorStop(1, "rgba(237, 189, 98, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(lampX, lampY - 5 * scale);
      ctx.lineTo(lampX + beamLen, lampY - beamSpread);
      ctx.lineTo(lampX + beamLen, lampY + beamSpread * 0.85);
      ctx.lineTo(lampX, lampY + 6 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(noseX, railY + chugBounce);
      ctx.scale(scale, scale);

      const drawWheel = (cx: number, r: number) => {
        ctx.save();
        ctx.translate(cx, -r);
        ctx.rotate(wheelAngle);
        ctx.fillStyle = "#0e201a";
        ctx.strokeStyle = "#edbd62";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.lineWidth = 1.2;
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -(r - 2), Math.sin(a) * -(r - 2));
          ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
          ctx.stroke();
        }
        ctx.restore();
      };

      // --- 4 Glowing Passenger Coaches + Observation Caboose ---
      const cars = [
        { x: -178, w: 128, tail: false },
        { x: -316, w: 128, tail: false },
        { x: -454, w: 128, tail: false },
        { x: -592, w: 128, tail: true },
      ];

      for (const car of cars) {
        // Warm under-glow cast onto the snow track from windows
        const pool = ctx.createRadialGradient(car.x + car.w / 2, -16, 4, car.x + car.w / 2, 4, 72);
        pool.addColorStop(0, "rgba(255, 224, 136, 0.24)");
        pool.addColorStop(1, "rgba(255, 224, 136, 0)");
        ctx.fillStyle = pool;
        ctx.fillRect(car.x - 16, -24, car.w + 32, 34);

        // Car body
        ctx.fillStyle = "#112720";
        ctx.strokeStyle = "#edbd62";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(car.x, -48, car.w, 38, 4);
        ctx.fill();
        ctx.stroke();

        // Crimson & gold livery band
        ctx.fillStyle = "#b95645";
        ctx.fillRect(car.x + 1, -20, car.w - 2, 4);

        // Arched snow-dusted roof
        ctx.fillStyle = "#1c3d32";
        ctx.beginPath();
        ctx.roundRect(car.x - 4, -54, car.w + 8, 7, 3.5);
        ctx.fill();
        ctx.fillStyle = "rgba(248, 250, 248, 0.72)";
        ctx.beginPath();
        ctx.roundRect(car.x - 2, -55, car.w + 4, 3, 2);
        ctx.fill();

        // Warm lit cabin windows
        for (let w = 0; w < 5; w++) {
          const wx = car.x + 12 + w * 22;
          const flick = 0.92 + Math.sin(t * 2.6 + wx) * 0.08;
          const wg = ctx.createLinearGradient(wx, -41, wx, -24);
          wg.addColorStop(0, `rgba(255, 247, 214, ${flick})`);
          wg.addColorStop(1, `rgba(240, 189, 92, ${flick})`);
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.roundRect(wx, -41, 15, 16, 2.5);
          ctx.fill();
          // Window mullion
          ctx.strokeStyle = "rgba(23, 49, 39, 0.35)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(wx + 7.5, -41);
          ctx.lineTo(wx + 7.5, -25);
          ctx.stroke();
        }

        // Tail lantern on observation caboose
        if (car.tail) {
          ctx.fillStyle = "#e06452";
          ctx.beginPath();
          ctx.arc(car.x - 2, -26, 3.5, 0, Math.PI * 2);
          ctx.fill();
          const tg = ctx.createRadialGradient(car.x - 2, -26, 0, car.x - 2, -26, 14);
          tg.addColorStop(0, "rgba(230, 100, 82, 0.65)");
          tg.addColorStop(1, "rgba(230, 100, 82, 0)");
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.arc(car.x - 2, -26, 14, 0, Math.PI * 2);
          ctx.fill();
        }

        // Coupling + wheels
        ctx.fillStyle = "#d89136";
        ctx.fillRect(car.x + car.w, -18, 10, 4);
        drawWheel(car.x + 22, 6);
        drawWheel(car.x + 40, 6);
        drawWheel(car.x + car.w - 40, 6);
        drawWheel(car.x + car.w - 22, 6);
      }

      // --- Coal Tender ---
      ctx.fillStyle = "#0e221b";
      ctx.strokeStyle = "#edbd62";
      ctx.lineWidth = 1.5;
      ctx.fillRect(-168, -42, 52, 32);
      ctx.strokeRect(-168, -42, 52, 32);
      ctx.fillStyle = "#07130f";
      ctx.beginPath();
      ctx.moveTo(-165, -42);
      ctx.quadraticCurveTo(-142, -55, -119, -42);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#b95645";
      ctx.fillRect(-168, -19, 52, 3.5);
      ctx.fillStyle = "#d89136";
      ctx.fillRect(-116, -18, 9, 4);
      drawWheel(-152, 6);
      drawWheel(-132, 6);

      // --- Grand Steam Locomotive ---
      // Cab
      ctx.fillStyle = "#122a22";
      ctx.strokeStyle = "#edbd62";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-107, -58, 38, 48, 3);
      ctx.fill();
      ctx.stroke();
      // Cab roof (crimson + snow)
      ctx.fillStyle = "#b95645";
      ctx.beginPath();
      ctx.roundRect(-112, -63, 47, 6, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(250, 250, 248, 0.78)";
      ctx.fillRect(-109, -64, 41, 2.5);
      // Warm cab window + firebox glow
      ctx.fillStyle = "#fff1be";
      ctx.beginPath();
      ctx.roundRect(-97, -50, 18, 16, 2.5);
      ctx.fill();

      // Heavy iron boiler with gleaming brass straps
      ctx.fillStyle = "#0c1d17";
      ctx.strokeStyle = "#edbd62";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-69, -46, 58, 32, 6);
      ctx.fill();
      ctx.stroke();
      // Brass rings
      ctx.strokeStyle = "#edbd62";
      ctx.lineWidth = 1.8;
      for (const bx of [-54, -38, -22]) {
        ctx.beginPath();
        ctx.moveTo(bx, -46);
        ctx.lineTo(bx, -14);
        ctx.stroke();
      }
      // Brass steam dome & bell
      ctx.fillStyle = "#edbd62";
      ctx.beginPath();
      ctx.arc(-52, -46, 8, Math.PI, 0);
      ctx.fill();
      // Tapered smokestack
      ctx.fillStyle = "#122a22";
      ctx.strokeStyle = "#edbd62";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-43, -46);
      ctx.lineTo(-47, -64);
      ctx.lineTo(-29, -64);
      ctx.lineTo(-33, -46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#edbd62";
      ctx.fillRect(-49, -67, 22, 4);

      // Glowing brass headlamp
      ctx.fillStyle = "#fff8dc";
      ctx.beginPath();
      ctx.arc(-10, -33, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Crimson cowcatcher
      ctx.fillStyle = "#b95645";
      ctx.strokeStyle = "#edbd62";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-11, -24);
      ctx.lineTo(8, -8);
      ctx.lineTo(-11, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Large locomotive drive wheels + reciprocating brass coupling rod
      drawWheel(-90, 9.5);
      drawWheel(-62, 9.5);
      drawWheel(-35, 9.5);
      drawWheel(-14, 5.5);

      const rodX = Math.cos(wheelAngle) * 4.5;
      const rodY = Math.sin(wheelAngle) * 4.5;
      ctx.strokeStyle = "#fae09a";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-90 + rodX, -9.5 + rodY);
      ctx.lineTo(-35 + rodX, -9.5 + rodY);
      ctx.stroke();

      ctx.restore();
    };

    const render = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      if (!reduce) elapsed += dt;
      const t = elapsed;

      // Smooth pointer damping
      ptrX += (targetPtrX - ptrX) * Math.min(1, dt * 4.5);
      ptrY += (targetPtrY - ptrY) * Math.min(1, dt * 4.5);

      // Continuous cinematic crane camera motion (organic figure-8 + breathing dolly + scroll)
      const camX = (reduce ? 0 : Math.sin(t * 0.34) * 26 + Math.cos(t * 0.17) * 14) + ptrX * 22;
      const camY = (reduce ? 0 : Math.cos(t * 0.28) * 10 + Math.sin(t * 0.15) * 6) + ptrY * 12 + (scrollFactor - 0.5) * 18;
      const camZoom = reduce ? 1 : 1.035 + Math.sin(t * 0.24) * 0.022 + scrollFactor * 0.035;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Apply subtle whole-frame camera zoom & crane shift (with overscan so edges never expose)
      ctx.translate(width / 2, height / 2);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-width / 2, -height / 2);

      // 1. Deep Arctic Midnight Sky Gradient
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "#071419");
      sky.addColorStop(0.38, "#0f2827");
      sky.addColorStop(0.74, "#173a32");
      sky.addColorStop(1, "#0b1d19");
      ctx.fillStyle = sky;
      ctx.fillRect(-40, -40, width + 80, height + 80);

      // 2. Twinkling Parallax Stars
      for (const s of stars) {
        const sx = ((s.x * width + camX * 0.1) % width + width) % width;
        const sy = s.y * height + camY * 0.08;
        const tw = reduce ? 0.75 : 0.32 + 0.68 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        ctx.fillStyle = s.gold ? `rgba(255, 232, 168, ${tw})` : `rgba(244, 250, 248, ${tw * 0.85})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Flowing Silk Northern Lights (Aurora Borealis)
      drawAurora(t, camX, camY);

      // 4. Periodic Shooting Star
      if (!reduce) {
        shootTimer -= dt;
        if (shootTimer <= 0) {
          shootLife = 0;
          shootX = 0.18 + Math.random() * 0.48;
          shootY = 0.08 + Math.random() * 0.18;
          shootTimer = 6.5 + Math.random() * 5;
        }
        if (shootLife >= 0) {
          shootLife += dt;
          const dur = 0.85;
          if (shootLife >= dur) {
            shootLife = -1;
          } else {
            const p = shootLife / dur;
            const sx = shootX * width + p * 230;
            const sy = shootY * height + p * 68;
            const alpha = Math.sin(p * Math.PI);
            const sg = ctx.createLinearGradient(sx, sy, sx - 90, sy - 26);
            sg.addColorStop(0, `rgba(255, 247, 214, ${alpha})`);
            sg.addColorStop(1, "rgba(237, 189, 98, 0)");
            ctx.strokeStyle = sg;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx - 90, sy - 26);
            ctx.stroke();
          }
        }
      }

      // 5. Radiant North Star
      const starX = mode === "express" ? width * 0.76 + camX * 0.12 : width * 0.5 + camX * 0.1;
      const starY = mode === "express" ? height * 0.16 + camY * 0.1 : height * 0.18 + camY * 0.1;
      drawNorthStar(starX, starY, t, mode === "express" ? 1.05 : 1.25);

      // 5b. Subtle Santa's Sleigh & Reindeer silhouette gliding across the aurora sky every ~24s
      if (!reduce) {
        if (sleighProgress < 0) {
          sleighTimer -= dt;
          if (sleighTimer <= 0) {
            sleighProgress = 0;
            sleighTimer = 22 + Math.random() * 6;
          }
        } else {
          sleighProgress += dt / 11;
          if (sleighProgress >= 1) {
            sleighProgress = -1;
          } else {
            const sx = -90 + sleighProgress * (width + 180);
            const sy = height * 0.21 - Math.sin(sleighProgress * Math.PI) * height * 0.075 + camY * 0.14;
            const alpha = Math.sin(sleighProgress * Math.PI) * 0.52;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.scale(0.85, 0.85);
            // Sparkle trail behind sleigh
            for (let k = 1; k <= 5; k++) {
              ctx.fillStyle = `rgba(255, 232, 160, ${alpha * (1 - k * 0.17)})`;
              ctx.beginPath();
              ctx.arc(-18 - k * 11, 2 + Math.sin(t * 7 + k) * 2.2, 1.4, 0, Math.PI * 2);
              ctx.fill();
            }
            // Sleigh body silhouette
            ctx.fillStyle = `rgba(11, 28, 24, ${alpha * 1.45})`;
            ctx.strokeStyle = `rgba(237, 189, 98, ${alpha * 0.85})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-14, 4);
            ctx.quadraticCurveTo(-4, 6, 4, 3);
            ctx.lineTo(6, -3);
            ctx.lineTo(-10, -4);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Harness line + 4 leaping reindeer silhouettes
            ctx.strokeStyle = `rgba(237, 189, 98, ${alpha * 0.5})`;
            ctx.beginPath();
            ctx.moveTo(6, -1);
            ctx.lineTo(54, -4);
            ctx.stroke();
            for (let r = 0; r < 4; r++) {
              const rx = 18 + r * 12;
              const ry = -2 + Math.sin(t * 8 + r * 1.1) * 1.6;
              ctx.fillStyle = `rgba(11, 28, 24, ${alpha * 1.4})`;
              ctx.beginPath();
              ctx.ellipse(rx, ry, 3.8, 1.8, -0.15, 0, Math.PI * 2);
              ctx.fill();
              // Lead reindeer twinkling red nose!
              if (r === 3) {
                ctx.fillStyle = `rgba(240, 102, 86, ${alpha * 1.8})`;
                ctx.beginPath();
                ctx.arc(rx + 4.4, ry - 0.8, 1.7, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            ctx.restore();
          }
        }
      }

      const headlightInfo = { x: -999, y: -999, len: 0, spread: 0 };

      if (mode === "express") {
        // 6. Distant Alpine Peaks
        const horizonY = height * 0.74 + camY * 0.25;
        drawMountainRange(
          horizonY,
          camX * 0.26,
          [
            [-0.1, 0.08],
            [0.06, 0.21],
            [0.18, 0.11],
            [0.32, 0.27],
            [0.46, 0.13],
            [0.61, 0.24],
            [0.74, 0.12],
            [0.88, 0.29],
            [1.06, 0.14],
          ],
          "#122d26",
          0.42,
        );

        // 7. Glowing Distant North Pole Workshop & Clocktower nestled on the right ridge
        const townScale = Math.max(0.55, Math.min(1.0, width / 1250));
        drawNorthPoleTown(width * 0.8 + camX * 0.36, horizonY - 4, townScale, t);

        // 8. Continuously Gliding Mid-Ground Snow-Dusted Pine Forest (gives relentless forward train speed!)
        const railY = height * 0.785 + camY * 0.45;
        drawScrollingPines(railY - 4, t * 28 - camX * 0.55, 58, 28, 62, "#0f2921", true);

        // 9. Frozen Arctic Lake below Viaduct with Shimmering Golden & Aurora Reflections
        const lakeTop = railY + 2;
        const lakeGrad = ctx.createLinearGradient(0, lakeTop, 0, height);
        lakeGrad.addColorStop(0, "#0c2322");
        lakeGrad.addColorStop(0.5, "#112f2e");
        lakeGrad.addColorStop(1, "#081715");
        ctx.fillStyle = lakeGrad;
        ctx.fillRect(-40, lakeTop, width + 80, height - lakeTop + 40);

        // Shimmering lake light ribbons
        ctx.save();
        for (let r = 0; r < 14; r++) {
          const ry = lakeTop + 14 + r * ((height - lakeTop) / 14);
          const wave = Math.sin(t * 2.2 + r * 0.9) * 14;
          const rw = 44 + (r % 4) * 28;
          ctx.fillStyle = r % 3 === 0 ? "rgba(76, 224, 179, 0.12)" : "rgba(242, 200, 108, 0.16)";
          ctx.fillRect(width * 0.42 + wave + (r % 5) * 65 - 120, ry, rw, 2);
        }
        ctx.restore();

        // 10. Grand Arched Stone Viaduct Bridge
        ctx.fillStyle = "#0a1915";
        ctx.fillRect(-40, railY, width + 80, height - railY + 40);
        // Stone viaduct arches revealing reflected arctic water underneath
        const archSpan = Math.max(82, Math.min(126, width / 10));
        const archScroll = ((t * 52 - camX * 0.9) % archSpan + archSpan) % archSpan;
        for (let ax = -archSpan; ax < width + archSpan * 2; ax += archSpan) {
          const cx = ax - archScroll;
          ctx.fillStyle = "#122f2b";
          ctx.beginPath();
          ctx.moveTo(cx - archSpan * 0.36, height + 20);
          ctx.lineTo(cx - archSpan * 0.36, railY + 34);
          ctx.arc(cx, railY + 34, archSpan * 0.36, Math.PI, 0);
          ctx.lineTo(cx + archSpan * 0.36, height + 20);
          ctx.closePath();
          ctx.fill();

          // Warm golden shimmer reflected inside each water arch
          ctx.fillStyle = "rgba(240, 194, 96, 0.16)";
          ctx.fillRect(cx - archSpan * 0.18, railY + 42, archSpan * 0.36, 3);
          ctx.fillRect(cx - archSpan * 0.12, railY + 52, archSpan * 0.24, 2);
        }
        // Gleaming brass track + snowy ledge
        ctx.fillStyle = "rgba(237, 189, 98, 0.72)";
        ctx.fillRect(-40, railY - 2, width + 80, 3);
        ctx.fillStyle = "rgba(248, 245, 238, 0.78)";
        ctx.fillRect(-40, railY + 2, width + 80, 4);

        // 11. THE POLAR EXPRESS — centered-right on desktop, responsive scale on mobile, gliding subtly with camera & scroll!
        const trainScale = Math.max(0.54, Math.min(1.08, width / 1080));
        const noseX =
          width * (width < 640 ? 0.86 : 0.74) +
          (reduce ? 0 : Math.sin(t * 0.42) * 24) +
          (scrollFactor - 0.3) * 70 +
          camX * 0.45;
        drawExpressTrain(noseX, railY - 1, trainScale, t, dt, headlightInfo);

        // 12. Fast-Passing Foreground Pine Silhouettes (sweeping past camera lens!)
        drawScrollingPines(height + 16, t * 92 - camX * 1.4, 155, 42, 82, "#06110e", false);
      } else {
        // VILLAGE MODE (North Pole Square closing theater!)
        const groundY = height * 0.82 + camY * 0.35;
        drawMountainRange(
          groundY,
          camX * 0.24,
          [
            [-0.1, 0.12],
            [0.12, 0.28],
            [0.28, 0.14],
            [0.48, 0.3],
            [0.68, 0.15],
            [0.86, 0.27],
            [1.1, 0.12],
          ],
          "#122e27",
          0.48,
        );
        drawScrollingPines(groundY + 4, t * 10 - camX * 0.45, 72, 24, 52, "#0e261f", true);
        const villageScale = Math.max(0.75, Math.min(1.25, width / 920));
        drawNorthPoleTown(width * 0.5 + camX * 0.4, groundY + 4, villageScale, t);

        // Soft glowing snowbank floor
        const snowGrad = ctx.createLinearGradient(0, groundY - 8, 0, height);
        snowGrad.addColorStop(0, "rgba(232, 246, 240, 0.22)");
        snowGrad.addColorStop(1, "rgba(11, 27, 23, 0.9)");
        ctx.fillStyle = snowGrad;
        ctx.beginPath();
        ctx.moveTo(-40, groundY + 8);
        ctx.quadraticCurveTo(width * 0.5, groundY - 12, width + 40, groundY + 8);
        ctx.lineTo(width + 40, height + 40);
        ctx.lineTo(-40, height + 40);
        ctx.closePath();
        ctx.fill();
      }

      // 13. 3D Depth-Projected Snowstorm (mobile-scaled density; flakes catch warm golden headlight glow!)
      const flakeLimit = width < 640 ? 85 : flakes.length;
      for (let fi = 0; fi < flakeLimit; fi++) {
        const f = flakes[fi];
        if (!reduce) {
          f.x += (f.vx + Math.sin(t * 1.2 + f.phase) * 0.008) * dt;
          f.y += f.vy * dt;
          if (f.y > 1.05) {
            f.y = -0.05;
            f.x = Math.random();
          }
          if (f.x < -0.05) f.x = 1.05;
          if (f.x > 1.05) f.x = -0.05;
        }
        const fx = ((f.x * width + camX * f.z * 0.8) % (width + 40) + (width + 40)) % (width + 40) - 20;
        const fy = f.y * height + camY * f.z * 0.35;

        // Check if flake sits inside the train's volumetric headlight beam!
        const dx = fx - headlightInfo.x;
        const dy = Math.abs(fy - headlightInfo.y);
        const inBeam =
          mode === "express" &&
          dx > 0 &&
          dx < headlightInfo.len &&
          dy < (dx / headlightInfo.len) * headlightInfo.spread + 10;

        const baseAlpha = f.z > 1.15 ? 0.36 : f.z > 0.65 ? 0.68 : 0.42;
        if (inBeam) {
          ctx.fillStyle = `rgba(255, 240, 184, ${Math.min(1, baseAlpha + 0.35)})`;
        } else {
          ctx.fillStyle = `rgba(248, 251, 250, ${baseAlpha})`;
        }

        if (f.z > 1.15) {
          // Near lens-bokeh snowflake
          const bg = ctx.createRadialGradient(fx, fy, 0, fx, fy, f.r * 2.1);
          bg.addColorStop(0, inBeam ? "rgba(255, 242, 190, 0.65)" : "rgba(255, 255, 255, 0.45)");
          bg.addColorStop(1, "rgba(255, 255, 255, 0)");
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(fx, fy, f.r * 2.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
      if (!reduce && inView && pageVisible) {
        raf = window.requestAnimationFrame(render);
      } else {
        running = false;
      }
    };

    const syncLoop = () => {
      if (reduce) {
        if (!running) {
          running = true;
          raf = window.requestAnimationFrame(render);
        }
        return;
      }
      if (inView && pageVisible) {
        if (!running) {
          running = true;
          lastTs = performance.now();
          raf = window.requestAnimationFrame(render);
        }
      } else if (running) {
        window.cancelAnimationFrame(raf);
        running = false;
      }
    };

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              inView = entries.some((entry) => entry.isIntersecting);
              syncLoop();
            },
            { threshold: 0.01 },
          )
        : null;
    io?.observe(canvas);

    const onVisibility = () => {
      pageVisible = document.visibilityState !== "hidden";
      syncLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);

    syncLoop();
    return () => {
      window.cancelAnimationFrame(raf);
      running = false;
      io?.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, [mode, reduce]);

  return <canvas ref={canvasRef} className={`block h-full w-full ${className}`} aria-hidden />;
}
