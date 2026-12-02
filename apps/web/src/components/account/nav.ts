/** The account's pages, in the order the sidebar lists them. `count` names the summary number shown beside a row. */
/** Admin flag behind a nav row: flag off = the row is hidden (data-flag + CSS, see glue.css). */
export const NAV_FLAG: Record<string, string> = { "/me/gift-cards": "gift_cards", "/me/loyalty": "loyalty_cards", "/me/invite": "platform_referral" };
export const ACCOUNT_NAV: { href: string; label: string; icon: string; count?: "saved" | "gifts" | "unread" }[] = [
  { href: "/me", label: "Ümumi baxış", icon: "home" },
  { href: "/me/saved", label: "Saxlanılanlar", icon: "bookmark", count: "saved" },
  { href: "/me/gift-cards", label: "Hədiyyə kartlarım", icon: "gift", count: "gifts" },
  { href: "/me/loyalty", label: "Sadiqlik", icon: "crown" },
  { href: "/me/invite", label: "Dəvət et", icon: "users" },
  { href: "/me/messages", label: "Mesajlar", icon: "chat", count: "unread" },
  { href: "/me/notifications", label: "Bildirişlər", icon: "bell" },
  { href: "/me/profile", label: "Şəxsi məlumatlar", icon: "user" },
  { href: "/me/settings", label: "Ayarlar", icon: "gear" },
  { href: "/me/payments", label: "Ödənişlər", icon: "wallet" },
  { href: "/me/support", label: "Dəstək", icon: "help" },
];
