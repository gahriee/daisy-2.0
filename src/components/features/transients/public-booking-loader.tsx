"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import {
  MorphingAura,
  WebGLAmbientField,
} from "@/components/features/transients/public-booking-visual-fx";
import { cn } from "@/lib/cn";

type PublicBookingLoaderProps = {
  /**
   * "intro" plays the cursive EM-EM + tablet tap -> OK -> 5-star sequence once
   * on `/book` entry and fades out to reveal the landing page.
   * "loading" loops cleanly inside Next.js `loading.tsx` while data streams.
   */
  mode?: "intro" | "loading";
  propertyName?: string;
};

const INTRO_SEEN_STORAGE_KEY = "daisy_book_intro_seen";
const INTRO_HOLD_MS = 2850;
const INTRO_FADE_MS = 320;

const FLOATING_DAISIES = [
  {
    left: "8%",
    top: "18%",
    size: 28,
    delay: "0s",
    duration: "5.2s",
    sway: "16px",
    opacity: 0.8,
    leaves: true,
  },
  {
    left: "16%",
    top: "74%",
    size: 34,
    delay: "-1.4s",
    duration: "6.4s",
    sway: "-18px",
    opacity: 0.72,
    leaves: true,
  },
  {
    left: "24%",
    top: "32%",
    size: 20,
    delay: "-2.8s",
    duration: "4.8s",
    sway: "12px",
    opacity: 0.65,
    leaves: false,
  },
  {
    left: "10%",
    top: "50%",
    size: 24,
    delay: "-0.7s",
    duration: "5.8s",
    sway: "14px",
    opacity: 0.7,
    leaves: false,
  },
  {
    left: "86%",
    top: "20%",
    size: 32,
    delay: "-0.9s",
    duration: "5.6s",
    sway: "-16px",
    opacity: 0.82,
    leaves: true,
  },
  {
    left: "78%",
    top: "38%",
    size: 22,
    delay: "-2.1s",
    duration: "5s",
    sway: "14px",
    opacity: 0.68,
    leaves: false,
  },
  {
    left: "88%",
    top: "68%",
    size: 30,
    delay: "-3.2s",
    duration: "6.2s",
    sway: "-14px",
    opacity: 0.76,
    leaves: true,
  },
  {
    left: "74%",
    top: "82%",
    size: 24,
    delay: "-1.8s",
    duration: "5.4s",
    sway: "12px",
    opacity: 0.64,
    leaves: false,
  },
  {
    left: "44%",
    top: "12%",
    size: 22,
    delay: "-2.5s",
    duration: "6s",
    sway: "10px",
    opacity: 0.62,
    leaves: false,
  },
  {
    left: "58%",
    top: "86%",
    size: 26,
    delay: "-0.4s",
    duration: "5.9s",
    sway: "-12px",
    opacity: 0.7,
    leaves: true,
  },
] as const;

/**
 * Natural white-petaled daisy with a golden-yellow center and small green
 * leaves, retaining classic daisy colors across the primary-colored script.
 */
function DaisyBlossom({
  cx,
  cy,
  scale = 1,
  withLeaves = true,
  className,
}: {
  cx: number;
  cy: number;
  scale?: number;
  withLeaves?: boolean;
  className?: string;
}) {
  return (
    <g className={className} style={{ transformOrigin: `${cx}px ${cy}px` }}>
      <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
        {withLeaves && (
          <g fill="#4f9458">
            <ellipse
              cx="-9"
              cy="5"
              rx="5.2"
              ry="2.2"
              transform="rotate(-28 -9 5)"
            />
            <ellipse
              cx="9"
              cy="-4"
              rx="4.8"
              ry="2"
              transform="rotate(-32 9 -4)"
            />
          </g>
        )}
        {/* 6 crisp white petals with subtle outline for light-surface legibility */}
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <ellipse
            key={angle}
            cx="0"
            cy="-5.4"
            rx="2.6"
            ry="4.3"
            fill="#ffffff"
            stroke="#d6d3d1"
            strokeWidth="0.65"
            transform={`rotate(${angle})`}
          />
        ))}
        {/* Sunny golden-yellow daisy center */}
        <circle cx="0" cy="0" r="3.1" fill="#f4b400" />
        <circle cx="-0.7" cy="-0.7" r="1.05" fill="#ffd65a" />
      </g>
    </g>
  );
}

export function PublicBookingLoader({
  mode = "intro",
  propertyName = "Daisy",
}: PublicBookingLoaderProps) {
  const pathname = usePathname();
  const [phase, setPhase] = useState<"idle" | "playing" | "exiting" | "done">(
    () => (mode === "loading" ? "playing" : "idle"),
  );

  useEffect(() => {
    if (mode !== "intro") return;

    if (pathname !== "/book") {
      const skipRouteTimer = window.setTimeout(() => setPhase("done"), 0);
      return () => window.clearTimeout(skipRouteTimer);
    }

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let alreadySeen = false;
    try {
      alreadySeen =
        window.sessionStorage.getItem(INTRO_SEEN_STORAGE_KEY) === "1";
    } catch {
      alreadySeen = false;
    }

    if (prefersReduced || alreadySeen) {
      delete document.documentElement.dataset.bookIntro;
      const doneImmediateTimer = window.setTimeout(() => setPhase("done"), 0);
      return () => window.clearTimeout(doneImmediateTimer);
    }

    const startTimer = window.setTimeout(() => {
      setPhase("playing");
      // Overlay is now opaque at z-50; reveal underlying content cleanly for fade-out.
      delete document.documentElement.dataset.bookIntro;
    }, 0);

    const fadeTimer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(INTRO_SEEN_STORAGE_KEY, "1");
      } catch {
        // Ignore storage quota/private-mode restrictions.
      }
      setPhase("exiting");
    }, INTRO_HOLD_MS);

    const doneTimer = window.setTimeout(() => {
      delete document.documentElement.dataset.bookIntro;
      setPhase("done");
    }, INTRO_HOLD_MS + INTRO_FADE_MS);

    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [mode, pathname]);

  function handleSkip() {
    try {
      window.sessionStorage.setItem(INTRO_SEEN_STORAGE_KEY, "1");
    } catch {
      // Ignore storage quota/private-mode restrictions.
    }
    delete document.documentElement.dataset.bookIntro;
    setPhase("done");
  }

  if (mode === "intro" && (phase === "idle" || phase === "done")) {
    return null;
  }

  const isLoop = mode === "loading";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Loading ${propertyName}`}
      className={cn(
        "relative flex flex-col items-center justify-center overflow-hidden bg-surface px-4 text-foreground",
        mode === "intro"
          ? "fixed inset-0 z-50 transition-opacity duration-300 ease-out"
          : "min-h-screen w-full",
        phase === "exiting" && "pointer-events-none opacity-0",
      )}
    >
      {/* Live WebGL silk-wave backdrop */}
      <WebGLAmbientField intensity={0.85} />

      {/* Ambient floating daisies drifting across the loading screen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5] overflow-hidden"
      >
        {FLOATING_DAISIES.map((flower, idx) => (
          <svg
            key={idx}
            viewBox="-16 -16 32 32"
            width={flower.size}
            height={flower.size}
            fill="none"
            className="book-loader-floating-daisy absolute"
            style={
              {
                left: flower.left,
                top: flower.top,
                "--daisy-delay": flower.delay,
                "--daisy-duration": flower.duration,
                "--daisy-sway-x": flower.sway,
                "--daisy-peak-opacity": String(flower.opacity),
              } as CSSProperties
            }
          >
            <DaisyBlossom cx={0} cy={0} scale={1} withLeaves={flower.leaves} />
          </svg>
        ))}
      </div>

      <div className="relative z-10 flex w-full max-w-md flex-col items-center">
        {/* Cursive primary-colored "EM-EM" with blooming daisies positioned cleanly above the circular aura */}
        <svg
          viewBox="84 8 280 90"
          fill="none"
          aria-hidden="true"
          className={cn(
            "relative z-20 mb-2 h-auto w-[245px] sm:w-[290px]",
            isLoop ? "book-loader-loop" : "book-loader-once",
          )}
        >
          {/* Self-drawing cursive "EM-EM" calligraphy in primary Rausch crimson */}
          <g className="book-loader-script-group">
            {/* E */}
            <path
              d="M 131 32 C 129 22, 114 21, 107 31 C 101 40, 108 49, 123 49 C 110 49, 98 56, 100 67 C 102 77, 120 78, 134 66"
              stroke="#e00b41"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              className="book-loader-daisy-stroke book-loader-daisy-s1"
            />
            {/* M */}
            <path
              d="M 136 66 C 142 52, 146 35, 151 26 C 154 42, 159 56, 164 65 C 169 52, 175 36, 180 26 C 183 44, 185 63, 190 73 C 193 77, 198 73, 203 66"
              stroke="#e00b41"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              className="book-loader-daisy-stroke book-loader-daisy-s2"
            />
            {/* - */}
            <path
              d="M 209 53 C 216 50, 224 54, 231 51"
              stroke="#e00b41"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              className="book-loader-daisy-stroke book-loader-daisy-s3"
            />
            {/* E */}
            <path
              d="M 271 32 C 269 22, 254 21, 247 31 C 241 40, 248 49, 263 49 C 250 49, 238 56, 240 67 C 242 77, 260 78, 274 66"
              stroke="#e00b41"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              className="book-loader-daisy-stroke book-loader-daisy-s4"
            />
            {/* M + flourish */}
            <path
              d="M 276 66 C 282 52, 286 35, 291 26 C 294 42, 299 56, 304 65 C 309 52, 315 36, 320 26 C 323 44, 325 63, 330 73 C 334 78, 342 71, 350 61"
              stroke="#e00b41"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              className="book-loader-daisy-stroke book-loader-daisy-s5"
            />

            {/* Blooming white & yellow daisies along the cursive "EM-EM" */}
            <DaisyBlossom
              cx={112}
              cy={26}
              scale={0.86}
              className="book-loader-flower book-loader-flower-1"
            />
            <DaisyBlossom
              cx={151}
              cy={24}
              scale={0.94}
              className="book-loader-flower book-loader-flower-2"
            />
            <DaisyBlossom
              cx={164}
              cy={67}
              scale={0.72}
              withLeaves={false}
              className="book-loader-flower book-loader-flower-2"
            />
            <DaisyBlossom
              cx={220}
              cy={52}
              scale={0.88}
              className="book-loader-flower book-loader-flower-3"
            />
            <DaisyBlossom
              cx={254}
              cy={26}
              scale={0.86}
              className="book-loader-flower book-loader-flower-4"
            />
            <DaisyBlossom
              cx={320}
              cy={24}
              scale={0.92}
              className="book-loader-flower book-loader-flower-5"
            />
            <DaisyBlossom
              cx={348}
              cy={60}
              scale={0.94}
              className="book-loader-flower book-loader-flower-5"
            />
          </g>
        </svg>

        {/* Circular morphing aura centered around the tablet & hands animation */}
        <div className="relative flex w-full items-center justify-center py-4">
          <MorphingAura className="absolute h-[290px] w-[290px] opacity-85 sm:h-[340px] sm:w-[340px]" />

          <svg
            viewBox="0 92 420 212"
            fill="none"
            aria-hidden="true"
            className={cn(
              "relative z-10 h-auto w-full max-w-[330px] sm:max-w-[380px]",
              isLoop ? "book-loader-loop" : "book-loader-once",
            )}
          >
            {/* Tablet + left hand holding it */}
            <g className="book-loader-tablet-group">
              {/* Tablet charcoal bezel */}
              <rect
                x="124"
                y="102"
                width="172"
                height="122"
                rx="8"
                fill="#57534e"
              />
              {/* Tablet screen */}
              <rect
                x="133"
                y="111"
                width="154"
                height="104"
                rx="3"
                fill="#ffffff"
              />

              {/* Left side of screen: boarding house building */}
              <rect
                x="148"
                y="126"
                width="58"
                height="74"
                rx="2"
                fill="#222222"
              />
              {/* Sunlit window bands */}
              <rect
                x="154"
                y="133"
                width="46"
                height="7"
                rx="1.5"
                fill="#f4b400"
              />
              <rect
                x="154"
                y="145"
                width="46"
                height="7"
                rx="1.5"
                fill="#f4b400"
              />
              <rect
                x="154"
                y="157"
                width="46"
                height="7"
                rx="1.5"
                fill="#f4b400"
              />
              <rect
                x="154"
                y="169"
                width="46"
                height="7"
                rx="1.5"
                fill="#f4b400"
              />
              {/* Doorway */}
              <rect x="167" y="182" width="20" height="18" fill="#ffffff" />
              <rect x="171" y="186" width="12" height="14" fill="#d4d4d4" />
              {/* Entrance step */}
              <polygon
                points="164,200 190,200 194,206 160,206"
                fill="#1f6440"
              />

              {/* Right side of screen: BOOK fades into 5 golden stars on tap */}
              <text
                x="247"
                y="133"
                textAnchor="middle"
                fill="#222222"
                fontSize="12"
                fontWeight="700"
                letterSpacing="0.06em"
                fontFamily="var(--font-geist), system-ui, sans-serif"
                className="book-loader-book-label"
              >
                BOOK
              </text>

              {/* 5-star row inside the tablet screen replacing BOOK on OK tap */}
              <g className="book-loader-inline-stars">
                {[227, 237, 247, 257, 267].map((sx, idx) => (
                  <g
                    key={sx}
                    className={
                      idx === 2
                        ? "book-loader-star-center"
                        : idx === 1 || idx === 3
                          ? "book-loader-star-mid"
                          : "book-loader-star-outer"
                    }
                    style={{ transformOrigin: `${sx}px 129px` }}
                  >
                    <path
                      d={`M${sx} 123.5l1.4 3 3.3.4-2.4 2.3.6 3.3-2.9-1.6-2.9 1.6.6-3.3-2.4-2.3 3.3-.4L${sx} 123.5Z`}
                      fill="#f4b400"
                    />
                  </g>
                ))}
              </g>

              {/* OK Button: starts Rausch crimson, flips to forest green on tap */}
              <g
                className="book-loader-ok-btn"
                style={{ transformOrigin: "247px 146px" }}
              >
                <rect
                  x="227"
                  y="138"
                  width="40"
                  height="16"
                  rx="3"
                  className="book-loader-ok-bg"
                />
                <text
                  x="247"
                  y="149.5"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="700"
                  letterSpacing="0.05em"
                  fontFamily="var(--font-geist), system-ui, sans-serif"
                >
                  OK
                </text>
              </g>

              {/* Mini date grid (3x2) */}
              <g fill="#d6d3d1">
                <rect x="228" y="159" width="11" height="7" rx="1" />
                <rect x="242" y="159" width="11" height="7" rx="1" />
                <rect x="256" y="159" width="11" height="7" rx="1" />
                <rect x="228" y="169" width="11" height="7" rx="1" />
                <rect x="242" y="169" width="11" height="7" rx="1" />
                <rect x="256" y="169" width="11" height="7" rx="1" />
              </g>

              {/* Room detail lines */}
              <g fill="#e4e4e4">
                <rect x="228" y="182" width="39" height="3" rx="1.5" />
                <rect x="228" y="188" width="34" height="3" rx="1.5" />
                <rect x="228" y="194" width="39" height="3" rx="1.5" />
                <rect x="228" y="200" width="28" height="3" rx="1.5" />
              </g>

              {/* Left hand gripping the tablet */}
              <g>
                <path
                  d="M124 162c-10 3-17 12-18 25l-4 32 23 11 10-20c3-6 2-13-2-18l-2-4c3-7 2-19-7-26Z"
                  fill="#f6b97a"
                />
                <path
                  d="M124 164c6 4 7 14 2 22l-5 8c-3-4-4-11-1-17l4-13Z"
                  fill="#e9a462"
                />
                <polygon
                  points="88,230 116,214 127,231 99,248"
                  fill="#f7f7f7"
                />
                {/* Primary Rausch sleeve */}
                <polygon points="38,286 90,228 124,248 76,300" fill="#e00b41" />
              </g>
            </g>

            {/* Right hand sliding in to tap the OK button */}
            <g className="book-loader-right-hand">
              <path
                d="M255 147c3-2 7-1 9 3l17 30 9-4c5-2 10 0 12 5l11 24c4 9 1 19-6 25l-25 14-26-44-7-15c-2-5 0-10 4-12l8-3-9-16c-2-3-1-6 3-7Z"
                fill="#f6b97a"
              />
              <path
                d="M279 182c3 4 4 10 2 15l-4-2c1-4 0-8-2-11l4-2Z"
                fill="#e9a462"
              />
              <polygon
                points="287,238 317,220 328,238 298,256"
                fill="#f7f7f7"
              />
              {/* Primary Rausch sleeve */}
              <polygon
                points="295,252 325,234 378,300 332,300"
                fill="#e00b41"
              />
            </g>
          </svg>
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          Preparing available rooms...
        </p>

        {mode === "intro" && (
          <button
            type="button"
            onClick={handleSkip}
            className="mt-5 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-4 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            Skip
          </button>
        )}
      </div>
    </div>
  );
}
