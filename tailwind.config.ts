import type { Config } from "tailwindcss";

/** Tokens live in globals.css (:root / dark); markup only says "bg-surface", "text-vtext". */
const v = (n: string) => `var(--${n})`;
export default {
  content: ["./src/**/*.{ts,tsx}"],
  // Spec class names that are also Tailwind utilities: the spec CSS owns them.
  blocklist: ["ring"],
  theme: {
    extend: {
      colors: {
        canvas: v("canvas"), ink: v("ink"), muted: v("muted"), ink3: v("ink3"), line: v("line"),
        surface: v("surface"), fill: v("fill"), fill2: v("fill2"),
        violet: v("violet"), vsoft: v("vsoft"), vtext: v("vtext"),
        guava: v("guava"), gsoft: v("gsoft"), gink: v("gink"),
        ok: v("ok"), oksoft: v("oksoft"), star: v("star"),
      },
      fontFamily: { sans: ["var(--font-jakarta)", "system-ui", "sans-serif"] },
      boxShadow: { card: v("sh"), photo: v("sh-photo"), cta: v("cta") },
      borderRadius: { card: "20px" },
      maxWidth: { page: "1280px" },
    },
  },
  plugins: [],
} satisfies Config;
