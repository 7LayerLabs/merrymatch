import type { Metadata } from "next";
import { DemoExchange } from "@/components/demo/DemoExchange";

export const metadata: Metadata = {
  title: "Interactive Demo — Sealed Santa",
  description:
    "Try Sealed Santa live with zero sign-in: import Apple Notes & Samsung Notes, run Pass-the-Phone Party Mode, hunt live deals, and print gift tags.",
};

export default function DemoPage() {
  return <DemoExchange />;
}
