// Regression check (web): every flag-gated control must be hidden while its admin switch is off, and the disabled "Tezliklə" rows must not come back.
// Static: each rule = file + the control's source text + the data-flag / guard it must carry; plus the CSS that actually hides data-flag nodes.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = (f) => readFileSync(join(root, f), "utf8");
const fails = [];
const line = (f, needle) => src(f).split("\n").find((l) => l.includes(needle));
const need = (f, needle, guard) => { const l = line(f, needle); if (!l) fails.push(`${f}: control not found: ${needle}`); else if (!l.includes(guard)) fails.push(`${f}: "${needle}" is not guarded by ${guard}`); };

need("src/components/Footer.tsx", "<li key={label}", 'gift_cards');
need("src/components/MeView.tsx", "<li key={href}", 'gift_cards');
need("src/components/SalonView.tsx", "Bu salonun hədiyyə kartı", 'data-flag="gift_cards"');
need("src/components/BookingFlow.tsx", "Hesab yarat</button>", 'data-flag="nosignup"');
need("src/components/SettingsView.tsx", "Segmented label=\"Görünüş\"", 'data-flag="dark_mode"');
need("src/components/AuthForm.tsx", "c.setAttribute(\"data-flag\", \"platform_referral\")", "platform_referral");
need("src/components/AuthForm.tsx", "setAttribute(\"data-flag\", \"nosignup\")", "nosignup");
need("src/components/account/AccountSidebar.tsx", "data-flag={fk}", "fk");
need("src/lib/spec/mepages.ts", 'add.setAttribute("data-flag", "nopay")', "nopay");
for (const [f, flag] of [["src/app/me/loyalty/page.tsx", "loyalty_cards"], ["src/app/me/invite/page.tsx", "platform_referral"], ["src/app/me/gift-cards/page.tsx", "gift_cards"], ["src/app/gift/page.tsx", "gift_cards"]]) {
  if (!src(f).includes(`<RouteGate flag="${flag}">`)) fails.push(`${f}: page must be wrapped in <RouteGate flag="${flag}"> (deep link redirects home)`);
}
const nav = src("src/components/account/nav.ts");
for (const [href, flag] of [["/me/gift-cards", "gift_cards"], ["/me/loyalty", "loyalty_cards"], ["/me/invite", "platform_referral"]]) if (!nav.includes(`"${href}": "${flag}"`)) fails.push(`nav.ts: ${href} must map to ${flag}`);
if (!src("src/lib/spec/live.ts").includes('flagOn("ilk100_home")')) fails.push("live.ts: the İlk 100 home card must be hidden unless ilk100_home is on");
if (!src("src/components/GiftView.tsx").includes('router.replace("/")')) fails.push("GiftView must leave the page when online payments are off");
// the CSS that does the hiding must cover every key
const css = src("src/styles/glue.css");
for (const k of ["memberships", "packages", "recurring", "group_booking", "loyalty_cards", "gift_cards", "platform_referral", "waitlist", "dark_mode", "ilk100_home", "booqi_wallet", "nopay", "nosignup", "nowallet"]) {
  if (!css.includes(`html[data-off~="${k}"]`)) fails.push(`glue.css: no hiding rule for ${k}`);
}
if (!/FLAG_KEYS = \[[^\]]*"dark_mode"[^\]]*"ilk100_home"/.test(src("src/lib/features.ts"))) fails.push("features.ts: FLAG_KEYS lost a key");
// reader contract
const ft = src("src/lib/features.ts");
if (!ft.includes("flag: (k) => flags[k] === true")) fails.push("flag() must be strict (only === true is on)");
if (!ft.includes("FEAT_TTL = 60_000")) fails.push("cache TTL must be 60 s");
if (!ft.includes('"visibilitychange"') || !ft.includes('"focus"')) fails.push("flags must be re-read on focus / visibilitychange");
if (!src("src/lib/api.ts").includes("onFeatureDisabled()")) fails.push("FEATURE_DISABLED / ONLINE_PAYMENT_DISABLED must trigger a flag re-read");
if (!src("src/app/layout.tsx").includes("data-off") || !src("src/app/layout.tsx").includes("<FlagsRoot />")) fails.push("layout must set data-off before paint and mount <FlagsRoot />");
// no disabled "Tezliklə" rows / default-on flag reads
for (const f of ["src/components/account/AccountSidebar.tsx", "src/lib/payments.ts", "src/lib/spec/mepages.ts", "src/components/account/nav.ts"]) {
  if (/aria-disabled="true" title=\{soonText|soonCardHtml|flag\([^)]*,\s*true\)|flag\([^)]*\)\s*===\s*false/.test(src(f))) fails.push(`${f}: disabled "Tezliklə" row / default-on flag read is back`);
}
if (fails.length) { console.error("FLAG REGRESSION:\n- " + fails.join("\n- ")); process.exit(1); }
console.log("flags check ok");
