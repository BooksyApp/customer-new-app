/**
 * /business copy (salon-owner landing for Instagram/Facebook posts). AZ is the source; EN/RU follow it.
 * Honest claims only: no online payment (pay at the salon), Android app not public yet, iPhone app is live.
 */
export type Lang = "az" | "en" | "ru";
export const LANGS: Lang[] = ["az", "en", "ru"];
export const LANG_SHORT: Record<Lang, string> = { az: "AZ", en: "EN", ru: "RU" };

export const APP_STORE = "https://apps.apple.com/az/app/booqi-business/id6839543763";
export const PLAY_STORE = "https://play.google.com/store/apps/details?id=az.booqi.business";
export const WEB_PANEL = "https://new-business.getbooqi.tech";
export const CANONICAL = "https://getbooqi.tech/business";

export type Copy = {
  metaTitle: string; metaDesc: string;
  eyebrow: string; h1a: string; h1b: string; sub: string; facts: string[]; trust: string; demo: string;
  cta: string; ctaIos: string;
  androidTitle: string; androidBody: string; androidWeb: string; androidWait: string; androidWaitMsg: string;
  qrTitle: string; qrBody: string; openWeb: string; openStore: string;
  toastTitle: string; toastBody: string;
  benefitsH: string; benefits: [string, string][];
  stepsH: string; steps: [string, string][];
  shotsH: string; shotsSub: string; shots: string[];
  finalH: string; finalSub: string;
  faqH: string; faq: [string, string][];
  links: { terms: string; privacy: string; salonTerms: string; help: string };
  stickyNote: string; lang: string;
};

export const COPY: Record<Lang, Copy> = {
  az: {
    metaTitle: "booqi Business — salonunuzun rezervləri bir tətbiqdə",
    metaDesc: "Təqvim, ustalar və müştərilər bir yerdə. Müştərilər linkinizdən özləri yazılır — zəngsiz, 24/7. iPhone üçün pulsuz yükləyin.",
    eyebrow: "booqi Business · salonlar üçün",
    h1a: "Salonunuzun rezervlərini", h1b: "bir tətbiqdən idarə edin",
    sub: "Təqvim, ustalar və müştərilər bir yerdə. Müştərilər linkinizdən özləri yazılır — zəngsiz, 24/7.",
    facts: ["Pulsuz başlanğıc", "Kart tələb olunmur", "Ödəniş salonda"],
    trust: "Bakıda salonlar üçün",
    demo: "Demo-ya bax",
    cta: "Pulsuz yüklə", ctaIos: "iPhone üçün · App Store",
    androidTitle: "Android tezliklə",
    androidBody: "Android tətbiqi hazırlanır. Bu gün brauzerdə eyni hesabla başlaya bilərsiniz.",
    androidWeb: "Brauzerdə başla", androidWait: "Gözləmə siyahısına qoşul",
    androidWaitMsg: "Salam! booqi Business-in Android tətbiqi çıxanda mənə xəbər verin.",
    qrTitle: "Telefonunuzla skan edin", qrBody: "iPhone kamerası ilə QR kodu oxudun — App Store açılacaq.",
    openWeb: "Brauzerdə aç", openStore: "App Store-da aç",
    toastTitle: "Yeni rezerv", toastBody: "Gel-lak manikür · 12:00",
    benefitsH: "Salonunuz üçün üç rahatlıq",
    benefits: [
      ["Rezervlər özü gəlir", "Salon linkinizi Instagram-da paylaşın. Müştəri boş saatı özü seçir, siz dərhal bildiriş alırsınız."],
      ["Bütün ustalar bir təqvimdə", "Kim nə vaxt məşğuldur — bir baxışda. Növbələr və istirahət günləri də burada."],
      ["Hər müştəri tanış", "Vizitlər, xərclər və qeydlər bir kartda. Daimi müştərinizi heç vaxt unutmursunuz."],
    ],
    stepsH: "Necə işləyir",
    steps: [
      ["Qeydiyyat", "Tətbiqi yükləyin və bir neçə dəqiqəyə hesab açın."],
      ["Salonu qurun", "Xidmətləri, qiymətləri, ustaları və iş saatlarını əlavə edin."],
      ["Rezerv almağa başlayın", "Linkinizi paylaşın — müştərilər onlayn yazılmağa başlasın."],
    ],
    shotsH: "Tətbiqə bir baxın",
    shotsSub: "Real ekranlar. Tətbiqdə «Demo-ya bax» ilə nümunə salonda qeydiyyatsız gəzə bilərsiniz.",
    shots: ["Bu gün", "Təqvim", "Bildirişlər", "Müştərilər"],
    finalH: "Bu gün başlayın", finalSub: "Yükləmək və başlamaq pulsuzdur.",
    faqH: "Tez-tez verilən suallar",
    faq: [
      ["Pulsuzdur?", "Bəli, yükləmək və başlamaq pulsuzdur, kart tələb olunmur. Şərtlər dəyişsə, əvvəlcədən xəbər veririk."],
      ["Telefon lazımdır?", "Tətbiq hazırda iPhone üçündür, Android versiyası tezliklə. Kompüterdən işləmək istəsəniz, eyni hesabla brauzerdə new-business.getbooqi.tech ünvanında işləyə bilərsiniz."],
      ["Müştərilər necə rezerv edir?", "Salonunuzun booqi-də öz səhifəsi və linki olur. Müştəri linki Instagram-dan açır və ya salonu booqi-də tapır, xidməti, ustanı və boş vaxtı seçib yazılır. Ödəniş salonda, xidmətdən sonra olur."],
    ],
    links: { terms: "Şərtlər", privacy: "Məxfilik", salonTerms: "Salon şərtləri", help: "Kömək" },
    stickyNote: "iPhone", lang: "Dil",
  },
  en: {
    metaTitle: "booqi Business — run your salon's bookings from one app",
    metaDesc: "Calendar, team and clients in one place. Clients book themselves from your link — no calls, 24/7. Free to download for iPhone.",
    eyebrow: "booqi Business · for salons",
    h1a: "Run your salon's bookings", h1b: "from one app",
    sub: "Calendar, team and clients in one place. Clients book themselves from your link — no calls, 24/7.",
    facts: ["Free to start", "No card needed", "Pay at the salon"],
    trust: "For salons in Baku",
    demo: "See the demo",
    cta: "Download free", ctaIos: "For iPhone · App Store",
    androidTitle: "Android coming soon",
    androidBody: "The Android app is on its way. You can start today in your browser with the same account.",
    androidWeb: "Start in the browser", androidWait: "Join the waitlist",
    androidWaitMsg: "Hi! Please let me know when the booqi Business Android app is out.",
    qrTitle: "Scan with your phone", qrBody: "Point your iPhone camera at the QR code to open the App Store.",
    openWeb: "Open in browser", openStore: "Open in App Store",
    toastTitle: "New booking", toastBody: "Gel manicure · 12:00",
    benefitsH: "Three things your salon gets",
    benefits: [
      ["Bookings come in by themselves", "Share your salon link on Instagram. Clients pick a free slot and you get notified straight away."],
      ["Your whole team in one calendar", "See who is busy and when at a glance. Shifts and days off live here too."],
      ["Know every client", "Visits, spend and notes on one card. Never forget a regular again."],
    ],
    stepsH: "How it works",
    steps: [
      ["Sign up", "Download the app and create an account in a few minutes."],
      ["Set up your salon", "Add services, prices, team members and opening hours."],
      ["Start taking bookings", "Share your link and let clients book online."],
    ],
    shotsH: "Take a look inside",
    shotsSub: "Real screens. In the app, tap «See the demo» to explore a sample salon without signing up.",
    shots: ["Today", "Calendar", "Notifications", "Clients"],
    finalH: "Start today", finalSub: "Free to download and to start.",
    faqH: "Questions",
    faq: [
      ["Is it free?", "Yes — downloading and starting is free and no card is needed. If terms ever change, we tell you in advance."],
      ["Do I need a phone?", "The app is for iPhone today; Android is coming soon. Prefer a computer? Use the same account in your browser at new-business.getbooqi.tech."],
      ["How do clients book?", "Your salon gets its own booqi page and link. Clients open it from Instagram or find you on booqi, pick a service, a team member and a free time, and book. Payment happens at the salon, after the service."],
    ],
    links: { terms: "Terms", privacy: "Privacy", salonTerms: "Salon terms", help: "Help" },
    stickyNote: "iPhone", lang: "Language",
  },
  ru: {
    metaTitle: "booqi Business — записи салона в одном приложении",
    metaDesc: "Календарь, мастера и клиенты в одном месте. Клиенты записываются сами по вашей ссылке — без звонков, 24/7. Бесплатно для iPhone.",
    eyebrow: "booqi Business · для салонов",
    h1a: "Управляйте записями салона", h1b: "в одном приложении",
    sub: "Календарь, мастера и клиенты в одном месте. Клиенты записываются сами по вашей ссылке — без звонков, 24/7.",
    facts: ["Бесплатный старт", "Без карты", "Оплата в салоне"],
    trust: "Для салонов Баку",
    demo: "Смотреть демо",
    cta: "Скачать бесплатно", ctaIos: "Для iPhone · App Store",
    androidTitle: "Android скоро",
    androidBody: "Приложение для Android готовится. Начать можно уже сегодня в браузере с тем же аккаунтом.",
    androidWeb: "Начать в браузере", androidWait: "В лист ожидания",
    androidWaitMsg: "Здравствуйте! Сообщите мне, когда выйдет booqi Business для Android.",
    qrTitle: "Отсканируйте телефоном", qrBody: "Наведите камеру iPhone на QR-код — откроется App Store.",
    openWeb: "Открыть в браузере", openStore: "Открыть в App Store",
    toastTitle: "Новая запись", toastBody: "Гель-лак · 12:00",
    benefitsH: "Три удобства для вашего салона",
    benefits: [
      ["Записи приходят сами", "Поделитесь ссылкой салона в Instagram. Клиент сам выбирает свободное время, а вы сразу получаете уведомление."],
      ["Все мастера в одном календаре", "Кто и когда занят — с одного взгляда. Смены и выходные тоже здесь."],
      ["Каждый клиент на виду", "Визиты, траты и заметки в одной карточке. Постоянные клиенты не потеряются."],
    ],
    stepsH: "Как это работает",
    steps: [
      ["Регистрация", "Скачайте приложение и создайте аккаунт за пару минут."],
      ["Настройте салон", "Добавьте услуги, цены, мастеров и часы работы."],
      ["Принимайте записи", "Поделитесь ссылкой — клиенты начнут записываться онлайн."],
    ],
    shotsH: "Загляните внутрь",
    shotsSub: "Настоящие экраны. В приложении кнопка «Demo-ya bax» откроет пример салона без регистрации.",
    shots: ["Сегодня", "Календарь", "Уведомления", "Клиенты"],
    finalH: "Начните сегодня", finalSub: "Скачать и начать — бесплатно.",
    faqH: "Частые вопросы",
    faq: [
      ["Это бесплатно?", "Да, скачать и начать — бесплатно, карта не нужна. Если условия изменятся, мы предупредим заранее."],
      ["Нужен ли телефон?", "Сейчас приложение для iPhone, Android скоро. Удобнее с компьютера? Тот же аккаунт работает в браузере: new-business.getbooqi.tech."],
      ["Как клиенты записываются?", "У салона появляется своя страница и ссылка на booqi. Клиент открывает её из Instagram или находит салон на booqi, выбирает услугу, мастера и свободное время. Оплата — в салоне, после услуги."],
    ],
    links: { terms: "Условия", privacy: "Конфиденциальность", salonTerms: "Условия для салонов", help: "Помощь" },
    stickyNote: "iPhone", lang: "Язык",
  },
};

export type Platform = "ios" | "android" | "desktop";
/** From a user-agent string. iPadOS reports a Mac UA; the client corrects that with maxTouchPoints. */
export function platformOf(ua: string): Platform {
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}
