export type Lang = "az" | "en" | "ru";
export const LANGS: Lang[] = ["az", "en", "ru"];

export const COPY: Record<Lang, {
  title: string; explain: string; label: string; placeholder: string; submit: string; sending: string;
  done: string; bad: string; fail: string; android: string; ios: string;
}> = {
  az: {
    title: "Android test proqramı",
    explain: "Android hələlik yalnız dəvətli test istifadəçiləri üçün açıqdır. E-poçtunuzu yazın, sizi test siyahısına əlavə edək və yükləmə linki göndərək.",
    label: "E-poçt", placeholder: "ad@nümunə.az", submit: "Sorğu göndər", sending: "Göndərilir...",
    done: "Sorğunuz alındı, e-poçtunuza yükləmə linki gələcək",
    bad: "E-poçt ünvanını düzgün yazın.", fail: "Alınmadı, yenidən cəhd edin.",
    android: "Android-də yüklə", ios: "iPhone üçün yüklə",
  },
  en: {
    title: "Android test program",
    explain: "Android is open to invited testers only for now. Enter your email and we will add you to the test list and send a download link.",
    label: "Email", placeholder: "name@example.com", submit: "Send request", sending: "Sending...",
    done: "Request received, the download link will arrive by email",
    bad: "Enter a valid email address.", fail: "Something went wrong, please try again.",
    android: "Get it on Android", ios: "Get it for iPhone",
  },
  ru: {
    title: "Тест Android",
    explain: "Android пока открыт только для приглашённых тестировщиков. Укажите e-mail, мы добавим вас в список и отправим ссылку на загрузку.",
    label: "E-mail", placeholder: "name@example.com", submit: "Отправить запрос", sending: "Отправка...",
    done: "Запрос получен, ссылка на загрузку придёт на e-mail",
    bad: "Введите корректный e-mail.", fail: "Не удалось, попробуйте ещё раз.",
    android: "Скачать для Android", ios: "Скачать для iPhone",
  },
};
