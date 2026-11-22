import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Lang = 'az' | 'en' | 'ru';
const D: Record<string, Record<Lang, string>> = {
  hello: { az: 'Salam', en: 'Hi', ru: 'Привет' },
  today: { az: 'Bu gün nə edirik?', en: 'What shall we do today?', ru: 'Что делаем сегодня?' },
  search: { az: 'Xidmət, salon və ya görünüş', en: 'Service, salon or look', ru: 'Услуга, салон или образ' },
  forYou: { az: 'Sizin üçün', en: 'For you', ru: 'Для вас' },
  lookOfWeek: { az: 'Həftənin görünüşü', en: 'Look of the week', ru: 'Образ недели' },
  wantLook: { az: 'Bu görünüşü istəyirəm', en: 'I want this look', ru: 'Хочу этот образ' },
  whatDoYouWant: { az: 'Nə istəyirsiniz?', en: 'What do you want?', ru: 'Что вы хотите?' },
  all: { az: 'Hamısı', en: 'All', ru: 'Все' },
  nearby: { az: 'Yaxınlıqda', en: 'Nearby', ru: 'Рядом' },
  topRated: { az: 'Ən yüksək reytinq', en: 'Top rated', ru: 'Лучшие' },
  recommended: { az: 'Sizin üçün seçdik', en: 'Picked for you', ru: 'Подобрано для вас' },
  tabHome: { az: 'Kəşf', en: 'Discover', ru: 'Обзор' },
  tabSearch: { az: 'Axtar', en: 'Search', ru: 'Поиск' },
  tabLooks: { az: 'Görünüşlər', en: 'Looks', ru: 'Образы' },
  tabBookings: { az: 'Rezervlər', en: 'Bookings', ru: 'Записи' },
  tabMe: { az: 'Mən', en: 'Me', ru: 'Я' },
  signIn: { az: 'Daxil ol', en: 'Sign in', ru: 'Войти' },
  signUp: { az: 'Qeydiyyat', en: 'Sign up', ru: 'Регистрация' },
  email: { az: 'E-poçt', en: 'Email', ru: 'Эл. почта' },
  password: { az: 'Şifrə', en: 'Password', ru: 'Пароль' },
  forgot: { az: 'Şifrəni unutmusunuz?', en: 'Forgot password?', ru: 'Забыли пароль?' },
  sendLink: { az: 'Link göndər', en: 'Send link', ru: 'Отправить ссылку' },
  linkSent: { az: 'Əgər hesab varsa, link göndərildi.', en: 'If an account exists, a link was sent.', ru: 'Если аккаунт существует, ссылка отправлена.' },
  fullName: { az: 'Ad və soyad', en: 'Full name', ru: 'Имя и фамилия' },
  noAccount: { az: 'Hesabınız yoxdur?', en: 'No account?', ru: 'Нет аккаунта?' },
  haveAccount: { az: 'Hesabınız var?', en: 'Have an account?', ru: 'Есть аккаунт?' },
  continueGuest: { az: 'Qonaq kimi bax', en: 'Browse as guest', ru: 'Смотреть как гость' },
  error: { az: 'Alınmadı. Yenidən cəhd edin.', en: 'Something went wrong. Try again.', ru: 'Не получилось. Повторите.' },
  comingSoon: { az: 'Tezliklə', en: 'Coming soon', ru: 'Скоро' },
  bkServices: { az: 'Xidmətlər', en: 'Services', ru: 'Услуги' },
  bkContinue: { az: 'Davam et', en: 'Continue', ru: 'Продолжить' },
  bkNoServices: { az: 'Bu salonda hələ xidmət yoxdur.', en: 'This salon has no services yet.', ru: 'В этом салоне пока нет услуг.' },
  bkTimeAndStaff: { az: 'Usta və vaxt', en: 'Staff and time', ru: 'Мастер и время' },
  bkServicesCount: { az: 'xidmət', en: 'services', ru: 'услуги' },
  bkWho: { az: 'Kim?', en: 'Who?', ru: 'Кто?' },
  bkWhichDay: { az: 'Hansı gün?', en: 'Which day?', ru: 'Какой день?' },
  bkAnyStaff: { az: 'İstənilən', en: 'Anyone', ru: 'Любой' },
  bkFastest: { az: 'ən tez', en: 'soonest', ru: 'ближайший' },
  bkFreeTimes: { az: 'boş vaxt', en: 'free times', ru: 'свободно' },
  bkMorning: { az: 'Səhər', en: 'Morning', ru: 'Утро' },
  bkDay: { az: 'Gündüz', en: 'Afternoon', ru: 'День' },
  bkEvening: { az: 'Axşam', en: 'Evening', ru: 'Вечер' },
  bkNoSlots: { az: 'Bu gün üçün boş vaxt yoxdur. Başqa gün seçin.', en: 'No free times on this day. Pick another day.', ru: 'На этот день нет свободного времени. Выберите другой день.' },
  bkLoading: { az: 'Vaxtlar yüklənir…', en: 'Loading times…', ru: 'Загружаем время…' },
  bkPickTime: { az: 'Vaxt seçin', en: 'Pick a time', ru: 'Выберите время' },
  bkPickDay: { az: 'Gün seçin', en: 'Pick a day', ru: 'Выберите день' },
  bkSeeTimes: { az: 'vaxtlara bax', en: 'see times', ru: 'смотреть время' },
  bkPrevMonth: { az: 'Əvvəlki ay', en: 'Previous month', ru: 'Предыдущий месяц' },
  bkNextMonth: { az: 'Növbəti ay', en: 'Next month', ru: 'Следующий месяц' },
  bkClose: { az: 'Bağla', en: 'Close', ru: 'Закрыть' },
};
const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: string) => string }>({ lang: 'az', setLang: () => {}, t: (k) => k });
export const useI18n = () => useContext(Ctx);
export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setL] = useState<Lang>('az');
  useEffect(() => { AsyncStorage.getItem('booqi.lang').then((v) => (v === 'en' || v === 'ru' || v === 'az') && setL(v)).catch(() => {}); }, []);
  const setLang = (l: Lang) => { setL(l); AsyncStorage.setItem('booqi.lang', l).catch(() => {}); };
  return <Ctx.Provider value={{ lang, setLang, t: (k) => D[k]?.[lang] ?? k }}>{children}</Ctx.Provider>;
}
