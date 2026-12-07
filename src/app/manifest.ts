import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest & {
  share_target?: {
    action: string;
    method: string;
    params: { title?: string; text?: string; url?: string };
  };
} {
  return {
    name: "Sealed Santa",
    short_name: "Sealed Santa",
    description: "Wax-sealed Secret Santa swaps and shared family wishlists.",
    start_url: "/",
    display: "standalone",
    background_color: "#fdf6ea",
    theme_color: "#0f241d",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
    share_target: {
      action: "/share",
      method: "GET",
      params: {
        title: "title",
        text: "text",
        url: "url",
      },
    },
  };
}
