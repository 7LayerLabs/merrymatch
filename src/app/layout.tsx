import type { Metadata, Viewport } from "next";
import { Berkshire_Swash, Cinzel, Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ui";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
});

const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const berkshire = Berkshire_Swash({
  variable: "--font-berkshire",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Sealed Santa — Secret Santa & Family Wishlists",
  description:
    "Organize family Christmas wishlists for adults and kids or run a full Secret Santa draw — with Apple & Samsung Notes import, live deal finder, budget alerts, and secret family gift chats.",
  applicationName: "Sealed Santa",
  appleWebApp: { capable: true, title: "Sealed Santa", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  openGraph: {
    title: "Sealed Santa — Secret Santa & Family Wishlists",
    description:
      "Secret Santa & family Christmas wishlists in one place — wax-sealed reveal envelopes, Pass-the-Phone Party Mode, zero duplicate gifts, and secret family chats.",
    type: "website",
    siteName: "Sealed Santa",
  },
  twitter: {
    card: "summary_large_image",
    title: "Sealed Santa — Secret Santa & Family Wishlists",
    description: "Secret Santa & family Christmas wishlists, made simple. Wax-sealed envelopes, live deal finder, and zero duplicate gifts.",
  },
};

export const viewport: Viewport = {
  themeColor: "#214337",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${cormorant.variable} ${cinzel.variable} ${berkshire.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ToastProvider>
          <div className="relative z-[1] flex min-h-full flex-1 flex-col">{children}</div>
        </ToastProvider>
      </body>
    </html>
  );
}
