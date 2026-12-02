// Regression check: every flag-gated control in the customer app must sit behind its admin flag, and no "Tezliklə" disabled rows may come back.
// Static (no RN runtime): each rule = file + the control's source line + the guard that must appear on that line (or the file must wrap its default export in FlagGate).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => readFileSync(join(root, f), 'utf8');
const fails = [];
const line = (f, needle) => src(f).split('\n').find((l) => l.includes(needle));
const need = (f, needle, guard) => { const l = line(f, needle); if (!l) fails.push(`${f}: control not found: ${needle}`); else if (!l.includes(guard)) fails.push(`${f}: "${needle}" is not guarded by ${guard}`); };
const wrapped = (f, flag) => { if (!src(f).includes(`<FlagGate flag="${flag}">`)) fails.push(`${f}: default export must be wrapped in <FlagGate flag="${flag}">`); };

// account menu rows
need('app/(tabs)/me.tsx', "go('/account/gifts')} />}", "flag('gift_cards')");
need('app/(tabs)/me.tsx', "go('/account/loyalty')} />}", "flag('loyalty_cards')");
need('app/(tabs)/me.tsx', "go('/account/invite')}", "flag('platform_referral')");
need('app/(tabs)/me.tsx', "go('/auth/signup')", 'customerSignupsOpen');
need('app/(tabs)/me.tsx', 'const gift =', "flag('gift_cards')");
need('app/(tabs)/index.tsx', '<Ilk100', "flag('ilk100_home')");
need('app/(tabs)/bookings.tsx', "bkSignUp", 'customerSignupsOpen');
need('src/components/AuthForm.tsx', 'icon="gift" value={v.ref}', "flag('platform_referral')");
need('src/components/AuthForm.tsx', 'const switchLink', 'customerSignupsOpen');
need('src/components/acct-hero.tsx', "label={tr('signUp')}", 'customerSignupsOpen');
// routes redirect home when off
wrapped('app/account/gifts.tsx', 'gift_cards'); wrapped('app/account/gift-buy.tsx', 'gift_cards');
wrapped('app/account/loyalty.tsx', 'loyalty_cards'); wrapped('app/account/invite.tsx', 'platform_referral');
if (!src('app/auth/signup.tsx').includes('customerSignupsOpen')) fails.push('app/auth/signup.tsx must check customerSignupsOpen');
if (!src('app/account/settings.tsx').includes("flag('dark_mode')")) fails.push('settings theme picker must be behind dark_mode');
if (!src('src/theme/ThemeContext.tsx').includes("flag('dark_mode')")) fails.push('ThemeProvider must force light when dark_mode is off');
if (!src('app/account/payments.tsx').includes('feat?.onlinePayments')) fails.push('saved cards must be behind onlinePayments');
if (!src('src/lib/ref-links.ts').includes("flag('platform_referral')")) fails.push('share link must not carry a referral code when platform_referral is off');
if (!src('app/_layout.tsx').includes('<PlatformGate>')) fails.push('_layout must wrap the app in PlatformGate (maintenance / min version)');
// reader contract: strict flag, 60 s cache, 403 re-read
const acc = src('src/lib/api-account.ts');
if (!acc.includes('flag: (k: string) => flags[k] === true')) fails.push('flag() must be strict (only === true is on)');
if (!acc.includes('FEAT_TTL = 60_000')) fails.push('cache TTL must be 60 s');
if (!acc.includes('setFeatureDisabledHandler')) fails.push('FEATURE_DISABLED must trigger a flag re-read');
// no regression to disabled "Tezliklə" rows / defaults-to-on
for (const f of ['app/(tabs)/me.tsx', 'src/components/acct.tsx', 'app/account/loyalty.tsx', 'app/account/invite.tsx']) {
  if (/soon=\{|flag\([^)]*\)\s*===\s*false|flag\('[a-z_0-9]+',\s*true\)/.test(src(f))) fails.push(`${f}: disabled "Tezliklə" row / default-on flag read is back`);
}
if (fails.length) { console.error('FLAG REGRESSION:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('flags check ok');
