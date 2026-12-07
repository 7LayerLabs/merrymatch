import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { cleanProductTitle, storeFromUrl } from "@/lib/parseList";

export type Preview = {
  title?: string;
  imageUrl?: string;
  priceCents?: number | null;
  store?: string | null;
  size?: string;
  color?: string;
  fetched: boolean;
};

/** Reject private, loopback, link-local, carrier-grade NAT, and metadata IPs (SSRF protection). */
function isPrivateIp(ip: string): boolean {
  const lower = ip.toLowerCase();
  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
  if (lower.startsWith("::ffff:")) return isPrivateIp(lower.slice(7));
  if (isIP(lower) === 4) {
    const [a, b] = lower.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (isIP(lower) === 6) {
    if (lower === "::" || lower === "::1") return true;
    if (/^(fc|fd|fe8|fe9|fea|feb|ff)/i.test(lower)) return true;
    return false;
  }
  return true;
}

async function isPublicHost(hostname: string): Promise<boolean> {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  if (!h || !h.includes(".")) return false;
  if (isIP(h) !== 0) return false;
  if (h === "localhost" || /\.(local|internal|localhost|arpa|lan|home)$/i.test(h)) return false;
  try {
    const records = await lookup(h, { all: true, verbatim: true });
    if (!records.length) return false;
    return records.every((r) => !isPrivateIp(r.address));
  } catch {
    return false;
  }
}

function decode(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\\u002F/gi, "/")
    .replace(/\\\//g, "/")
    .replace(/\s+/g, " ")
    .trim();
}

function meta(html: string, prop: string): string | undefined {
  const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']+)["']`, "i");
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${prop}["']`, "i");
  const m = html.match(re1) || html.match(re2);
  return m ? decode(m[1]) : undefined;
}

function isLikelyStoreLogo(imageUrl: string): boolean {
  const lower = imageUrl.toLowerCase();
  if (/\.svg(\?|$)/i.test(lower)) return true;
  if (/favicon|apple-touch-icon|sprite|blank\.gif|1x1|transparent-pixel|placeholder/i.test(lower)) return true;
  if (/(^|[/_-])(site|brand|store|header|nav|default|og|share)[_-]?logo/i.test(lower)) return true;
  if (/amazon[_-]?logo|target[_-]?logo|walmart[_-]?logo|bullseye/i.test(lower)) return true;
  return false;
}

function httpsImg(u: unknown, base: string): string | undefined {
  if (typeof u !== "string" || !u) return undefined;
  const cleaned = decode(u);
  try {
    const x = new URL(cleaned, base);
    if (x.protocol !== "https:" || x.username) return undefined;
    const str = x.toString();
    if (isLikelyStoreLogo(str)) return undefined;
    return str;
  } catch {
    return undefined;
  }
}

function toCents(v: unknown): number | null {
  const n = Number(String(v ?? "").replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) : null;
}

/** Amazon pages put product images in inline JS / data attributes instead of JSON-LD. */
function amazonDetails(html: string, have: Preview): Partial<Preview> {
  const got: Partial<Preview> = {};
  if (!have.title) {
    const t = html.match(/id="productTitle"[^>]*>([^<]+)</i)?.[1];
    if (t && decode(t)) got.title = decode(t).slice(0, 140);
  }
  if (!have.imageUrl) {
    const candidates = [
      html.match(/data-old-hires="(https:\/\/[^"]+)"/i)?.[1],
      html.match(/"hiRes"\s*:\s*"(https:\/\/[^"]+)"/i)?.[1],
      html.match(/"large"\s*:\s*"(https:\/\/[^"]+)"/i)?.[1],
      decode(html.match(/data-a-dynamic-image="\{&quot;(https:\/\/[^&]+)&quot;/i)?.[1] ?? ""),
      html.match(/id="landingImage"[^>]+src="(https:\/\/[^"]+)"/i)?.[1],
      html.match(/id="imgBlkFront"[^>]+src="(https:\/\/[^"]+)"/i)?.[1],
      html.match(/(https:\/\/m\.media-amazon\.com\/images\/I\/[A-Za-z0-9+._%-]+\.(?:jpg|jpeg|png|webp))/i)?.[1],
    ];
    const hit = candidates.find(
      (img) => img && /^https:\/\/[a-z0-9.-]*(media-amazon|ssl-images-amazon)\.com\/images\/I\//i.test(img),
    );
    if (hit) got.imageUrl = hit;
  }
  if (have.priceCents == null) {
    const at = html.indexOf("corePrice");
    const price = (at >= 0 ? html.slice(at, at + 20000) : "").match(/class="a-offscreen">\s*\$([\d,]+(?:\.\d{2})?)/)?.[1];
    if (price) got.priceCents = toCents(price);
  }
  return got;
}

/** Target & Walmart embed high-res product images inside Next.js / Redsky JSON payloads. */
function retailerImageFallback(html: string, host: string, baseUrl: string): string | undefined {
  if (/target\.com$/i.test(host)) {
    const m =
      html.match(/"primary_image_url"\s*:\s*"(https?:\\?\/\\?\/target\.scene7\.com[^"]+)"/i)?.[1] ??
      html.match(/(https:\/\/target\.scene7\.com\/is\/image\/Target\/GUEST_[A-Za-z0-9_-]+)/i)?.[1];
    if (m) return httpsImg(m, baseUrl);
  }
  if (/walmart\.com$/i.test(host)) {
    const m = html.match(/(https:\/\/i5\.walmartimages\.com\/(?:seo|asr)\/[^"'\s<>]+\.(?:jpeg|jpg|png|webp))/i)?.[1];
    if (m) return httpsImg(m, baseUrl);
  }
  if (/etsy\.com$/i.test(host)) {
    const m = html.match(/(https:\/\/i\.etsystatic\.com\/\d+\/r\/il\/[^"'\s<>]+\.(?:jpg|jpeg|png|webp))/i)?.[1];
    if (m) return httpsImg(m, baseUrl);
  }
  return undefined;
}

export async function fetchPreview(url: string): Promise<Preview> {
  const u = new URL(url);
  const base: Preview = { store: storeFromUrl(url), fetched: false };
  if (u.protocol !== "https:" || u.port || u.username || !(await isPublicHost(u.hostname))) return base;

  let current = u;
  let res: Response | null = null;
  try {
    for (let hop = 0; hop < 5; hop++) {
      res = await fetch(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(6500),
        headers: {
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) return base;
        const next = new URL(loc, current);
        if (next.protocol !== "https:" || next.port || next.username || !(await isPublicHost(next.hostname))) return base;
        current = next;
        continue;
      }
      break;
    }
    if (!res || !res.ok || !res.body || !(res.headers.get("content-type") || "").includes("text/html")) return base;

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let html = "";
    let bytes = 0;
    const amazon = /(^|\.)amazon\.[a-z.]+$/i.test(current.hostname);
    const cap = amazon ? 1_400_000 : 950_000;
    while (bytes < cap) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.length;
      html += dec.decode(value, { stream: true });
    }
    reader.cancel().catch(() => {});

    const out: Preview = { ...base, store: storeFromUrl(current.toString()) ?? base.store, fetched: true };
    const currentStr = current.toString();

    // 1. Structured JSON-LD Product data (best source for real product image, price, color, size!)
    for (const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        const data = JSON.parse(m[1].trim());
        const all = [data].flat().flatMap((e: any) => [e, ...(Array.isArray(e?.["@graph"]) ? e["@graph"] : [])]); // eslint-disable-line @typescript-eslint/no-explicit-any
        const p = all.find((x: any) => [x?.["@type"]].flat().some((t: unknown) => typeof t === "string" && /Product/i.test(t))); // eslint-disable-line @typescript-eslint/no-explicit-any
        if (p) {
          if (typeof p.name === "string") out.title = decode(p.name).slice(0, 140);
          const imgs = [p.image].flat().filter(Boolean);
          for (const im of imgs) {
            const candidate = httpsImg(typeof im === "string" ? im : im?.url ?? im?.contentUrl, currentStr);
            if (candidate) {
              out.imageUrl = candidate;
              break;
            }
          }
          const offer = [p.offers].flat()[0];
          const o = offer?.offers ? [offer.offers].flat()[0] : offer;
          if (!o?.priceCurrency || o.priceCurrency === "USD") out.priceCents = toCents(o?.price ?? o?.lowPrice ?? offer?.lowPrice);
          if (typeof p.color === "string") out.color = decode(p.color).slice(0, 40);
          const size = p.size?.name ?? p.size;
          if (typeof size === "string") out.size = decode(size).slice(0, 40);
          break;
        }
      } catch {
        /* ignore bad JSON-LD */
      }
    }

    // 2. Retailer-specific extractors (Amazon, Target, Walmart, Etsy)
    if (amazon) Object.assign(out, amazonDetails(html, out));
    out.imageUrl ??= retailerImageFallback(html, current.hostname, currentStr);

    // 3. OpenGraph / Twitter Card / link image_src fallback
    out.title ??= (meta(html, "og:title") || meta(html, "twitter:title") || decode(html.match(/<title[^>]*>([^<]+)/i)?.[1] ?? "")).slice(0, 140) || undefined;
    out.imageUrl ??=
      httpsImg(meta(html, "og:image:secure_url"), currentStr) ??
      httpsImg(meta(html, "og:image"), currentStr) ??
      httpsImg(meta(html, "twitter:image"), currentStr) ??
      httpsImg(meta(html, "twitter:image:src"), currentStr) ??
      httpsImg(html.match(/<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i)?.[1], currentStr);

    if (out.priceCents == null) {
      out.priceCents = toCents(meta(html, "product:price:amount") ?? meta(html, "og:price:amount"));
    }

    // Filter out bot-wall titles
    if (out.title && /robot|captcha|access denied|page not found|sorry|just a moment|attention required/i.test(out.title)) {
      out.title = undefined;
    }
    if (out.title) out.title = cleanProductTitle(out.title) || undefined;
    return out;
  } catch {
    return base;
  }
}
