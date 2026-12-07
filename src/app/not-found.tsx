import Link from "next/link";
import { Compass, Sparkles } from "lucide-react";
import { Logo, Snow } from "@/components/art";
import { PolarAuroraSky } from "@/components/motion/NorthPoleScenes";
import { Button } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="relative flex min-h-dvh flex-1 flex-col items-center justify-center overflow-hidden bg-[#071419] px-5 py-12 text-center text-cream">
      <PolarAuroraSky intensity={0.95} shootingStar />
      <Snow count={26} />
      <div className="relative z-10 flex max-w-md flex-col items-center">
        <Logo light />
        <div className="mt-8 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-gold ring-1 ring-gold/30">
          <Compass className="h-8 w-8" />
        </div>
        <div className="eyebrow mt-5 text-gold">Page not found</div>
        <h1 className="mt-2 font-display text-[42px] font-semibold leading-tight">
          We couldn&apos;t find that <em className="italic font-medium text-gold">page</em>
        </h1>
        <p className="mt-3 text-[14.5px] text-cream/80">
          That link may have expired or been mistyped. Head back home or try the live interactive demo.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/">
            <Button variant="gold" size="lg" icon={<Sparkles className="h-4 w-4" />}>
              Back to Sealed Santa
            </Button>
          </Link>
          <Link href="/demo">
            <Button variant="glass" size="lg">
              Try interactive demo
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
