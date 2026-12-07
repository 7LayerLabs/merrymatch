import { ImageResponse } from "next/og";

export const alt = "Sealed Santa — Secret Santa & Family Wishlists";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #071419 0%, #12312a 52%, #0a1f1b 100%)",
          padding: 48,
          fontFamily: "Georgia, serif",
          position: "relative",
        }}
      >
        {/* Golden Polar Express Ticket Frame */}
        <div
          style={{
            width: "100%",
            height: "100%",
            borderRadius: 34,
            border: "3px solid rgba(237, 189, 98, 0.72)",
            background: "linear-gradient(160deg, rgba(22,58,47,0.85) 0%, rgba(11,29,24,0.92) 100%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "46px 64px",
            boxShadow: "0 30px 80px rgba(0, 0, 0, 0.55)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              background: "linear-gradient(90deg, #fae4a7, #edbd62, #fae4a7)",
              color: "#152b23",
              padding: "10px 26px",
              borderRadius: 999,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: 3,
              textTransform: "uppercase",
              fontFamily: "sans-serif",
            }}
          >
            <svg width="18" height="18" viewBox="0 0 14 14">
              <path d="M7 1l1.7 3.8 4.1.5-3.1 2.8.9 4.1L7 10.1 3.4 12.2l.9-4.1L1.2 5.3l4.1-.5z" fill="#152b23" />
            </svg>
            <span>Sealed Santa · Secret Santa &amp; Lists</span>
            <svg width="18" height="18" viewBox="0 0 14 14">
              <path d="M7 1l1.7 3.8 4.1.5-3.1 2.8.9 4.1L7 10.1 3.4 12.2l.9-4.1L1.2 5.3l4.1-.5z" fill="#152b23" />
            </svg>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontSize: 92,
                fontWeight: 700,
                color: "#fdf6ea",
                lineHeight: 1.02,
                letterSpacing: -2,
              }}
            >
              Sealed Santa
            </div>
            <div
              style={{
                marginTop: 18,
                fontSize: 30,
                color: "#edbd62",
                fontStyle: "italic",
                maxWidth: 880,
                lineHeight: 1.3,
              }}
            >
              Secret Santa &amp; family wishlists, made simple.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 28,
              color: "rgba(253, 246, 234, 0.82)",
              fontSize: 21,
              fontFamily: "sans-serif",
            }}
          >
            <span>Apple &amp; Samsung Notes Import</span>
            <span style={{ color: "#edbd62" }}>•</span>
            <span>No Duplicate Gifts</span>
            <span style={{ color: "#edbd62" }}>•</span>
            <span>Secret Family Chat</span>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
