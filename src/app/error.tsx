"use client";

import Link from "next/link";
import { RotateCcw, Snowflake } from "lucide-react";
import { Logo, Snow } from "@/components/art";
import { PolarAuroraSky } from "@/components/motion/NorthPoleScenes";
import { Button } from "@/components/ui";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="relative flex min-h-dvh flex-1 flex-col items-center justify-center overflow-hidden bg-[#071419] px-5 py-12 text-center text-cream">
      <PolarAuroraSky intensity={0.9} />
      <Snow count={24} />
      <div className="relative z-10 flex max-w-md flex-col items-center">
        <Logo light />
        <div className="mt-8 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-gold ring-1 ring-gold/30">
          <Snowflake className="h-8 w-8" />
        </div>
        <div className="eyebrow mt-5 text-gold">Brief snowstorm on the tracks</div>
        <h1 className="mt-2 font-display text-[38px] font-semibold leading-tight">Something tripped the switch</h1>
        <p className="mt-3 text-[14.5px] text-cream/80">
          Don&apos;t worry — your wishlists and secret matches are safely sealed. Try reloading this view.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button variant="gold" size="lg" onClick={reset} icon={<RotateCcw className="h-4 w-4" />}>
            Try again
          </Button>
          <Link href="/">
            <Button variant="glass" size="lg">
              Back home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
