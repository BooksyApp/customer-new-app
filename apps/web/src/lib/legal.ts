/**
 * The legal text the site shows. Kept in the app rather than fetched: a customer must be able
 * to read what they agreed to without another round trip, and the pages must exist without an
 * account.
 *
 * Azerbaijan is the first market, so the Azerbaijani text is the one that applies; English and
 * Russian are translations of it, same sections in the same order (LegalDocument derives the
 * anchors from the English headings by position). Source drafts and the open questions for the
 * external lawyer: business/legal/{terms,privacy,cookie}-az-draft.md, lawyer-questions.md.
 *
 * PENDING: the operator's legal entity, VÖEN and address do not exist yet. They are written as
 * a visible "[... pending confirmation]" placeholder, never invented. The whole text is marked on
 * the page as awaiting the external lawyer's review (legal.reviewNotice).
 */

/**
 * A-06: the address people write to is set by ops in the admin (support.email), not here.
 * The texts carry this token; the pages put the live address in with {@link withSupportEmail}.
 */
export const SUPPORT_EMAIL = '{{supportEmail}}';

/** The legal text with the live support address (or, when none is set, the support page). */
export function withSupportEmail(text: string, email: string): string {
  return text.split(SUPPORT_EMAIL).join(email || 'getbooqi.tech/support');
}

/** The wording version a person agreed to; sent with sign-up so the server can log it (consent_log). */
export const TERMS_VERSION = '2026-11-16';

export const TERMS_UPDATED = '16 November 2026';

export const TERMS_UPDATED_BY_LOCALE: Record<string, string> = {
  en: TERMS_UPDATED,
  az: '16 noyabr 2026',
  ru: '16 ноября 2026',
  pl: '16 listopada 2026',
};

const ENTITY_AZ = '[hüquqi şəxs — təsdiq gözləyir]';
const ENTITY_EN = '[legal entity — pending confirmation]';
const ENTITY_RU = '[юридическое лицо — ожидает подтверждения]';

/* ------------------------------------------------------------------ Terms */

export const TERMS_OF_SERVICE_AZ = `**1. Biz kimik**

booqi xidmətini ${ENTITY_AZ} göstərir. Şirkətin tam adı, VÖEN-i və hüquqi ünvanı dövlət qeydiyyatından sonra burada dərc olunacaq. Mətndə "booqi", "biz" dedikdə bu şəxs nəzərdə tutulur. Əlaqə: ${SUPPORT_EMAIL}.

**2. booqi nədir**

booqi gözəllik və baxım müəssisələrini (salonlar, bərbərxanalar, dırnaq və qaş studiyaları, spa və s.) tapmaq, müqayisə etmək və onlara onlayn yazılmaq üçün platformadır. Xidmətləri salonlar göstərir, biz yox: prosedurları icra etmirik, ustaları işə götürmürük və qiymətləri təyin etmirik. Xidmət üzrə müqavilə Sizinlə salon arasında bağlanır. booqi bu müqavilənin tərəfi deyil, yalnız rezervi mümkün edən vasitəçi platformadır.

Müştərilər üçün booqi-dən istifadə pulsuzdur.

**3. Hesab**

Rezerv üçün hesab lazımdır. Hesabı e-poçtla, yaxud Google və ya Apple hesabı ilə yarada bilərsiniz. Verdiyiniz ad, telefon və e-poçt doğru olmalıdır: salon Sizinlə məhz bu məlumatla əlaqə saxlayır.

Şifrənizi heç kimlə bölüşməyin. Hesabınızdan edilən hərəkətlər Sizin hərəkətiniz sayılır. Hesabınıza başqasının daxil olduğunu düşünürsünüzsə, dərhal ${SUPPORT_EMAIL} ünvanına yazın.

booqi-dən 18 yaşı tamam olmuş şəxslər istifadə edə bilər. 14 yaşdan 18 yaşadək şəxslər yalnız valideynin və ya digər qanuni nümayəndənin razılığı ilə istifadə edə bilər.

**4. Rezerv**

Rezerv salon təsdiqlədikdən sonra qüvvəyə minir: təsdiq booqi-də rezervin statusunda görünür və e-poçtla göndərilir. Bəzi salonlar rezervi avtomatik, bəziləri əl ilə təsdiqləyir.

Rezervdən əvvəl xidmətin adı, müddəti, qiyməti (və ya "...-dan" başlayan qiyməti), usta (seçilibsə), vaxt və salonun ləğv qaydası göstərilir. Rezerv qeydinə sağlamlığınız barədə həssas məlumat yazmayın; prosedurla bağlı vacib məqamı (məsələn, allergiyanı) birbaşa salonla danışın.

**5. Ödəniş**

booqi-də onlayn ödəniş yoxdur. Xidmətin haqqını birbaşa salona, salonun qəbul etdiyi üsulla ödəyirsiniz. booqi Sizdən heç bir məbləğ tutmur, depozit və ya beh almır və salonun adından ödəniş qəbul etmir.

Qiymətləri salon müəyyən edir və dəyişə bilər. Son qiymət xidmətin faktiki həcmindən asılı ola bilər; bunu salon Sizə əvvəlcədən izah etməlidir. Endirim və ya promo kodu salon ödəniş zamanı tətbiq edir.

**6. Ləğv və vaxtın dəyişdirilməsi**

Rezervi booqi-də "Rezervlərim" bölməsindən ləğv edə və ya vaxtını dəyişə bilərsiniz. Hər salonun öz ləğv qaydası var və rezervdən əvvəl göstərilir. Onlayn ödəniş olmadığı üçün booqi ləğvə görə heç bir məbləğ tutmur. Gəlmədiyiniz və ya vaxtında ləğv etmədiyiniz halda salon gələcəkdə Sizi qəbul etməkdən imtina edə bilər.

Salon rezervi ləğv edərsə və ya dəyişərsə, Sizə bildiriş göndəririk və yeni vaxt tapmağa kömək edirik. Salonun qərarına görə booqi kompensasiya ödəmir.

**7. Rəylər və şəkillər**

Rəyi yalnız həqiqətən getdiyiniz vizitdən sonra yaza bilərsiniz və o, Sizin öz təcrübəniz olmalıdır. Rəy və ona əlavə etdiyiniz şəkillər salonun səhifəsində hamıya görünür. Başqa insanların üzü görünən şəkli yalnız onların razılığı ilə yükləyin.

Təhqiramiz, yalan, başqasının şəxsi məlumatını ehtiva edən, reklam xarakterli və ya ödəniş və ya hədiyyə müqabilində yazılmış rəyləri silirik. Rəyi silmək barədə qərarı salon deyil, booqi verir. Salon rəyinizə cavab yaza bilər.

Rəy və şəkil yükləməklə booqi-yə onları booqi xidmətində (salonun səhifəsi, axtarış nəticələri) pulsuz və qeyri-eksklüziv şəkildə göstərmək hüququ verirsiniz. Hesabınızı sildikdə rəyiniz adınız göstərilmədən qala bilər.

**8. "Təsdiqlənib" nişanı, reklam və sıralama**

"Təsdiqlənib" nişanı booqi komandasının salonun ünvanını və fəaliyyətini yoxladığını göstərir; bu, xidmətin keyfiyyətinə zəmanət deyil. Ödənişli və ya təşviq olunan yerləşdirmələr həmişə kartda açıq işarələnir. Axtarışda sıralama məsafə, uyğunluq, reytinq və boş vaxt kimi meyarlardan asılıdır.

**9. Qadağandır**

Saxta rezerv etmək, başqasının adından yazılmaq, sistemə zərər vurmaq, məlumatları avtomatik toplamaq (scraping), salonlara və ya digər istifadəçilərə qarşı təhqir və təzyiq. Belə hallarda hesabı dayandıra bilərik.

**10. Məsuliyyət**

booqi-nin işləməsi üçün ağlabatan səy göstəririk, lakin fasiləsiz və xətasız işləməyə zəmanət vermirik. Prosedurun keyfiyyətinə, nəticəsinə, salonda baş verən hadisələrə və salonun dərc etdiyi məlumatın (qiymət, şəkil, iş saatları) düzgünlüyünə görə salon məsuliyyət daşıyır. Bu bənd qanunla istehlakçı kimi Sizə verilmiş və müqavilə ilə məhdudlaşdırıla bilməyən hüquqları məhdudlaşdırmır.

**11. Hesabın bağlanması**

Hesabınızı istənilən vaxt Profil → "Hesabı sil" bölməsindən silə bilərsiniz. Fərdi məlumatlarınızla nə baş verdiyi Məxfilik siyasətində yazılıb.

**12. Dəyişikliklər**

Şərtləri dəyişə bilərik. Sizə təsir edən dəyişiklik barədə qüvvəyə minməsindən ən azı 14 gün əvvəl e-poçtla və ya booqi-də bildiriş göndəririk. Razı deyilsinizsə, hesabınızı silə bilərsiniz.

**13. Tətbiq olunan hüquq və mübahisələr**

Bu şərtlərə Azərbaycan Respublikasının qanunvericiliyi tətbiq olunur. Mübahisəni əvvəlcə danışıqlar yolu ilə həll etməyə çalışırıq: ${SUPPORT_EMAIL} ünvanına yazın, 10 iş günü ərzində cavab veririk. Həll olunmazsa, mübahisəyə Azərbaycan Respublikasının məhkəmələrində baxılır. İstehlakçı kimi səlahiyyətli dövlət orqanlarına müraciət etmək hüququnuz qorunur.

Bu şərtlərin Azərbaycan dilindəki mətni əsasdır; ingilis və rus dillərindəki mətnlər tərcümədir.

**14. Əlaqə**

${ENTITY_AZ} · ${SUPPORT_EMAIL}`;

export const TERMS_OF_SERVICE = `**1. Who we are**

booqi is operated by ${ENTITY_EN}. The company's full name, tax ID (VÖEN) and registered address will be published here once it is registered. "booqi", "we" and "us" mean this operator. Contact: ${SUPPORT_EMAIL}.

**2. What booqi is**

booqi is a platform to find, compare and book beauty and wellness businesses (salons, barbers, nail and brow studios, spas and others). The businesses provide the services, not us: we do not perform treatments, employ the staff or set the prices. The contract for a service is between you and the salon. booqi is not a party to it; it is the intermediary platform that makes the booking possible.

booqi is free for customers.

**3. Your account**

You need an account to book. You can sign up with your email, or with a Google or Apple account. The name, phone number and email you give must be correct: the salon uses them to reach you.

Do not share your password. Anything done from your account is treated as done by you. If you think someone else has access to it, write to ${SUPPORT_EMAIL} straight away.

booqi is for people aged 18 and over. People aged 14 to 18 may use it only with the consent of a parent or other legal guardian.

**4. Booking**

A booking is valid once the salon confirms it: the confirmation shows in the booking's status in booqi and is sent by email. Some salons confirm automatically, some by hand.

Before you book you see the service, its duration, its price (or a "from" price), the staff member if you chose one, the time, and the salon's cancellation rule. Do not put sensitive health information in a booking note; discuss anything important (an allergy, for example) with the salon directly.

**5. Payment**

There is no online payment in booqi. You pay the salon directly, by a method the salon accepts. booqi takes no money from you, takes no deposit, and does not collect payment on a salon's behalf.

Prices are set by the salon and may change. The final price can depend on the actual extent of the service; the salon should explain this to you beforehand. Discounts and promo codes are applied by the salon when you pay.

**6. Cancelling and rescheduling**

You can cancel or reschedule a booking under "My bookings". Each salon has its own cancellation rule, shown before you book. As there is no online payment, booqi charges nothing for a cancellation. If you do not turn up or cancel late, the salon may decline your future bookings.

If a salon cancels or changes your booking, we notify you and help you find another time. booqi does not pay compensation for a salon's decision.

**7. Reviews and photos**

You can review a salon only after a visit you actually attended, and the review must be your own experience. Reviews and the photos you add are public on the salon's page. Only upload a photo showing other people's faces with their consent.

We remove reviews that are abusive, false, contain someone else's personal data, are promotional, or were written in exchange for payment or a gift. booqi decides whether a review is removed, not the salon. The salon may reply to your review.

By posting a review or photo you give booqi a free, non-exclusive right to show it within the booqi service (the salon's page, search results). If you delete your account, your review may remain without your name.

**8. "Verified" badge, ads and ranking**

The "Verified" badge means the booqi team has checked the salon's address and that it operates; it is not a guarantee of quality. Paid or promoted placements are always marked openly on the card. Search ranking depends on criteria such as distance, relevance, rating and availability.

**9. Not allowed**

Fake bookings, booking in someone else's name, harming the system, automated data collection (scraping), and abuse or harassment of salons or other users. In such cases we may suspend the account.

**10. Liability**

We make reasonable efforts to keep booqi running, but we do not guarantee it will be uninterrupted or error-free. The salon is responsible for the treatment, its result, anything that happens at the salon, and the accuracy of what it publishes (prices, photos, opening hours). Nothing here limits the rights you have by law as a consumer that cannot be limited by contract.

**11. Closing your account**

You can delete your account at any time under Profile → "Delete account". What happens to your personal data is described in the Privacy policy.

**12. Changes**

We may change these terms. We notify you of a change that affects you by email or in booqi at least 14 days before it takes effect. If you do not agree, you can delete your account.

**13. Governing law and disputes**

These terms are governed by the law of the Republic of Azerbaijan. We first try to settle a dispute by negotiation: write to ${SUPPORT_EMAIL} and we reply within 10 business days. If it is not settled, it is heard by the courts of the Republic of Azerbaijan. Your right as a consumer to turn to the competent public authorities is preserved.

The Azerbaijani text of these terms is the one that applies; the English and Russian texts are translations.

**14. Contact**

${ENTITY_EN} · ${SUPPORT_EMAIL}`;

export const TERMS_OF_SERVICE_RU = `**1. Кто мы**

Сервис booqi предоставляет ${ENTITY_RU}. Полное наименование компании, VÖEN (ИНН) и юридический адрес будут опубликованы здесь после государственной регистрации. «booqi» и «мы» в этом тексте означают это лицо. Связь: ${SUPPORT_EMAIL}.

**2. Что такое booqi**

booqi — платформа, на которой можно найти и сравнить салоны красоты и ухода (салоны, барбершопы, ногтевые и бровные студии, спа и другие) и записаться к ним онлайн. Услуги оказывают салоны, а не мы: мы не проводим процедуры, не нанимаем мастеров и не устанавливаем цены. Договор на услугу заключается между вами и салоном. booqi не является его стороной — это платформа-посредник, через которую вы записываетесь.

Для клиентов booqi бесплатен.

**3. Аккаунт**

Чтобы записаться, нужен аккаунт. Его можно создать по электронной почте или через аккаунт Google или Apple. Имя, телефон и почта должны быть настоящими: по ним салон связывается с вами.

Никому не сообщайте свой пароль. Всё, что сделано из вашего аккаунта, считается сделанным вами. Если вы думаете, что кто-то получил доступ к аккаунту, сразу напишите на ${SUPPORT_EMAIL}.

Пользоваться booqi могут лица, достигшие 18 лет. Лица от 14 до 18 лет — только с согласия родителя или иного законного представителя.

**4. Запись**

Запись действительна после того, как её подтвердит салон: подтверждение видно в статусе записи в booqi и приходит на почту. Одни салоны подтверждают записи автоматически, другие — вручную.

Перед записью вы видите название услуги, её длительность, цену (или цену «от»), мастера, если вы его выбрали, время и правила отмены салона. Не указывайте в комментарии к записи чувствительные сведения о здоровье; важное (например, аллергию) обсудите с салоном напрямую.

**5. Оплата**

Онлайн-оплаты в booqi нет. Вы платите салону напрямую, способом, который принимает салон. booqi не берёт с вас никаких денег, не берёт депозит или предоплату и не принимает оплату от имени салона.

Цены устанавливает салон, и они могут меняться. Итоговая цена может зависеть от фактического объёма услуги — салон должен заранее вам это объяснить. Скидку или промокод применяет салон при оплате.

**6. Отмена и перенос**

Отменить запись или перенести её можно в разделе «Мои записи». У каждого салона свои правила отмены, они показаны до записи. Поскольку онлайн-оплаты нет, booqi ничего не удерживает за отмену. Если вы не пришли или отменили слишком поздно, салон может в дальнейшем отказывать вам в записи.

Если салон отменит или изменит запись, мы сообщим вам и поможем найти другое время. booqi не выплачивает компенсацию за решение салона.

**7. Отзывы и фото**

Оставить отзыв можно только после визита, на котором вы действительно были, и он должен описывать ваш собственный опыт. Отзыв и прикреплённые к нему фото видны всем на странице салона. Фото, на которых видны лица других людей, загружайте только с их согласия.

Мы удаляем отзывы оскорбительные, ложные, содержащие чужие персональные данные, рекламные или написанные за деньги или подарок. Решение об удалении отзыва принимает booqi, а не салон. Салон может ответить на ваш отзыв.

Публикуя отзыв или фото, вы бесплатно и на неисключительной основе разрешаете booqi показывать их в сервисе booqi (на странице салона, в результатах поиска). Если вы удалите аккаунт, отзыв может остаться без вашего имени.

**8. Значок «Проверено», реклама и порядок показа**

Значок «Проверено» означает, что команда booqi проверила адрес салона и то, что он работает; это не гарантия качества услуг. Платные или продвигаемые размещения всегда открыто отмечены на карточке. Порядок в поиске зависит от расстояния, соответствия запросу, рейтинга, свободного времени и подобных критериев.

**9. Запрещено**

Фиктивные записи, запись от чужого имени, вред системе, автоматический сбор данных (скрапинг), оскорбления и давление на салоны или других пользователей. В таких случаях мы можем приостановить аккаунт.

**10. Ответственность**

Мы прилагаем разумные усилия, чтобы booqi работал, но не гарантируем работу без перерывов и ошибок. За процедуру, её результат, всё, что происходит в салоне, и за точность опубликованных салоном сведений (цены, фото, часы работы) отвечает салон. Этот пункт не ограничивает ваши права потребителя, которые по закону нельзя ограничить договором.

**11. Закрытие аккаунта**

Удалить аккаунт можно в любой момент: Профиль → «Удалить аккаунт». Что происходит с вашими персональными данными, описано в Политике конфиденциальности.

**12. Изменения**

Мы можем изменить эти условия. Об изменении, которое вас касается, мы сообщим по почте или в booqi не менее чем за 14 дней до его вступления в силу. Если вы не согласны, вы можете удалить аккаунт.

**13. Применимое право и споры**

К этим условиям применяется законодательство Азербайджанской Республики. Сначала мы стараемся решить спор путём переговоров: напишите на ${SUPPORT_EMAIL}, мы ответим в течение 10 рабочих дней. Если спор не решён, его рассматривают суды Азербайджанской Республики. Ваше право как потребителя обратиться в компетентные государственные органы сохраняется.

Основным является текст этих условий на азербайджанском языке; тексты на английском и русском языках — переводы.

**14. Контакты**

${ENTITY_RU} · ${SUPPORT_EMAIL}`;

/* ---------------------------------------------------------------- Privacy */

export const PRIVACY_POLICY_AZ = `**1. Məlumatlarınıza kim cavabdehdir**

booqi hesabınız və platformanın işləməsi üçün lazım olan məlumatlar üzrə ${ENTITY_AZ} cavabdehdir. Şirkətin tam adı, VÖEN-i və ünvanı dövlət qeydiyyatından sonra burada dərc olunacaq. Əlaqə: ${SUPPORT_EMAIL}.

Rezerv etdiyiniz hər salon Sizi öz müştərisi kimi qeydə alır (ad, əlaqə, vizitlər, salonun qeydləri). Bu qeydlər üzrə salon cavabdehdir; booqi həmin məlumatları salonun adından və onun göstərişi ilə saxlayır və emal edir.

**2. Hansı məlumatları toplayırıq**

- Hesab: ad, soyad, e-poçt, telefon, şifrə (yalnız bərpa olunmayan şifrələnmiş formada). Google və ya Apple ilə daxil olsanız, həmin xidmətin bizə verdiyi ad və e-poçt.
- Rezervlər: salon, xidmət, usta, tarix və saat, status (təsdiq, ləğv, gəlmədi), rezerv qeydiniz, ləğv səbəbi.
- Fəaliyyət: seçilmiş salonlar, rəylər və onlara əlavə etdiyiniz şəkillər, profil şəkli.
- Bildiriş ayarları: marketinq e-poçtu və SMS üçün razılığınız.
- Texniki məlumatlar: IP ünvanı, brauzer növü, giriş vaxtı, xəta qeydləri — təhlükəsizlik və sui-istifadənin qarşısını almaq üçün.
- Məkan: yalnız icazə versəniz, salonları məsafəyə görə sıralamaq üçün. Koordinatlar brauzerinizdə istifadə olunur və hesabınızda saxlanmır.

Ödəniş kartı məlumatı (booqi-də onlayn ödəniş yoxdur), şəxsiyyət vəsiqəsi və sağlamlıq məlumatı toplamırıq. Rezerv qeydinə sağlamlığınız barədə məlumat yazmayın.

**3. Nə üçün istifadə edirik**

- Hesab yaratmaq, rezervi salona ötürmək, təsdiq, xatırlatma və ləğv bildirişləri göndərmək üçün — İstifadə şərtləri üzrə xidməti göstərmək üçün lazımdır.
- Vizitdən sonra rəy sorğusu göndərmək üçün — xidmətin bir hissəsidir.
- Salonların təklif və kampaniyalarını e-poçt və ya SMS ilə göndərmək üçün — yalnız Sizin razılığınızla; razılığı istənilən vaxt geri götürə bilərsiniz.
- Təhlükəsizlik, saxta rezervlərin və sui-istifadənin qarşısını almaq üçün.
- Qanunla tələb olunan qeydləri saxlamaq və dövlət orqanlarının qanuni sorğularına cavab vermək üçün.

Məlumatlarınızı satmırıq və reklam şəbəkələrinə vermirik. booqi saytında reklam izləmə alətləri (məsələn, Meta pikseli) və analitika cookie-ləri yoxdur.

**4. Kim görür**

- Rezerv etdiyiniz salon — adınızı, əlaqə məlumatınızı, onunla olan rezervlərinizi və qeydinizi. Başqa salonlardakı rezervlərinizi görmür.
- Hamı — rəylərinizi, salonun səhifəsində.
- Xidmət provayderlərimiz — yalnız bizim göstərişimizlə və öz məqsədləri üçün yox: Hostinger (server və verilənlər bazası, Almaniya), Brevo (sistem e-poçtlarının göndərilməsi, Fransa), Better Stack (xəta və texniki qeydlər, şəxsi məlumatlar mümkün qədər təmizlənərək, ABŞ), Google və Apple (onlarla daxil olmağı seçsəniz, ABŞ), Google Maps (salon səhifəsindəki xəritə, ABŞ), OpenStreetMap (axtarış xəritəsinin fonu, Böyük Britaniya).

SMS göndərişi hazırda aktiv deyil. Aktiv olanda provayder bu siyahıya əlavə olunacaq.

**5. Ölkədən kənara ötürmə**

Yuxarıdakı provayderlərin bir qismi Azərbaycandan kənardadır, ona görə məlumatlarınızın bir hissəsi xaricə ötürülür. Bunu yalnız xidmət üçün lazım olan həcmdə edirik.

**6. Nə qədər saxlayırıq**

- Hesab məlumatları — hesabınız açıq olduğu müddətdə.
- Hesab silindikdən sonra rezerv qeydləri salonun iş qeydi kimi qalır, lakin booqi hesabınızla əlaqəsi kəsilir.
- Salonun müştəri qeydi — salon onu saxladığı müddətdə, yaxud Siz "Bütün salonlardakı məlumatlarımı sil" sorğusu verənə qədər. Bu zaman ad, telefon, e-poçt və qeydlər silinir; qanunla saxlanmalı olan qeydlər adsız qalır.
- Texniki qeydlər — təhlükəsizlik və xətaların aradan qaldırılması üçün lazım olan qısa müddətdə.
- Ehtiyat nüsxələr — təxminən 30 günlük dövriyyə ilə silinir.

**7. Hüquqlarınız**

- Bizdə Sizin barənizdə hansı məlumatın olduğunu öyrənmək və surətini almaq — Profil → Məxfilik → "Məlumatlarımı yüklə".
- Səhv məlumatı düzəltmək — Profil → "Şəxsi məlumatlar".
- Hesabı silmək — Profil → "Hesabı sil".
- Bütün salonlardakı müştəri qeydlərinizin silinməsini tələb etmək — Profil → Məxfilik → "Bütün salonlardakı məlumatlarımı sil".
- Marketinq razılığını geri götürmək — Profil → "Bildirişlər" və ya marketinq məktubundakı imtina linki.
- Məlumatlarınızın emalına etiraz etmək və ya başqa sualla bizə yazmaq — ${SUPPORT_EMAIL}.

Cavabımızdan razı deyilsinizsə, fərdi məlumatlar sahəsində səlahiyyətli dövlət orqanına və ya məhkəməyə müraciət edə bilərsiniz.

**8. Uşaqlar**

booqi 18 yaşdan kiçiklər üçün nəzərdə tutulmayıb; 14 yaşdan 18 yaşadək şəxslər yalnız valideynin və ya digər qanuni nümayəndənin razılığı ilə istifadə edə bilər.

**9. Təhlükəsizlik**

Məlumatlar şifrələnmiş bağlantı (HTTPS) ilə ötürülür, şifrələr bərpa olunmayan formada saxlanılır, komanda üzvlərinin girişi rola görə məhdudlaşdırılır. Məlumat sızması baş verərsə və Sizə təsir edərsə, Sizə və qanunla tələb olunduqda dövlət orqanına məlumat veririk.

**10. Cookie-lər**

Saytın hansı cookie-lərdən və brauzer yaddaşından istifadə etdiyi "Cookie-lər" səhifəsində yazılıb (/legal/cookies).

**11. Dəyişikliklər**

Əhəmiyyətli dəyişiklik barədə qüvvəyə minməsindən ən azı 14 gün əvvəl e-poçtla və ya booqi-də bildiriş göndəririk. Azərbaycan dilindəki mətn əsasdır; ingilis və rus dillərindəki mətnlər tərcümədir.

**12. Əlaqə**

${ENTITY_AZ} · ${SUPPORT_EMAIL}`;

export const PRIVACY_POLICY = `**1. Who is responsible for your data**

${ENTITY_EN} is responsible for your booqi account and the data the platform needs to work. The company's full name, tax ID (VÖEN) and address will be published here once it is registered. Contact: ${SUPPORT_EMAIL}.

Each salon you book with records you as its client (name, contact details, visits, the salon's notes). The salon is responsible for that record; booqi stores and processes it on the salon's behalf and on its instructions.

**2. What we collect**

- Account: first and last name, email, phone, password (stored only in a non-reversible hashed form). If you sign in with Google or Apple, the name and email that service gives us.
- Bookings: salon, service, staff member, date and time, status (confirmed, cancelled, no-show), your booking note, cancellation reason.
- Activity: saved salons, reviews and the photos you add to them, profile photo.
- Notification settings: your consent to marketing email and SMS.
- Technical data: IP address, browser type, sign-in time, error logs — for security and to prevent abuse.
- Location: only if you allow it, to sort salons by distance. The coordinates are used in your browser and are not stored on your account.

We do not collect card details (there is no online payment in booqi), identity documents or health data. Please do not write health information in a booking note.

**3. Why we use it**

- To create your account, pass your booking to the salon, and send confirmations, reminders and cancellation notices — needed to provide the service under the Terms.
- To ask for a review after a visit — part of the service.
- To send salons' offers and campaigns by email or SMS — only with your consent, which you can withdraw at any time.
- For security and to prevent fake bookings and abuse.
- To keep records the law requires and answer lawful requests from public authorities.

We do not sell your data or pass it to ad networks. The booqi site has no ad-tracking tools (such as the Meta pixel) and no analytics cookies.

**4. Who sees it**

- The salon you book with — your name, contact details, your bookings with it and your note. It does not see your bookings at other salons.
- Everyone — your reviews, on the salon's page.
- Our service providers — only on our instructions and not for their own purposes: Hostinger (servers and database, Germany), Brevo (sending system emails, France), Better Stack (error and technical logs, with personal data stripped as far as possible, USA), Google and Apple (if you choose to sign in with them, USA), Google Maps (the map on a salon page, USA), OpenStreetMap (the search map background, United Kingdom).

SMS sending is not active yet. When it is, the provider will be added to this list.

**5. Transfers abroad**

Some of the providers above are outside Azerbaijan, so part of your data is transferred abroad. We do this only as far as the service needs.

**6. How long we keep it**

- Account data — while your account is open.
- After you delete your account, booking records stay in the salon's business records but are no longer linked to your booqi account.
- The salon's client record — for as long as the salon keeps it, or until you request "Erase my data at all salons". Your name, phone, email and notes are then erased; records the law requires us to keep remain without your name.
- Technical logs — for the short time needed for security and fixing errors.
- Backups — deleted on a rolling cycle of about 30 days.

**7. Your rights**

- Find out what we hold about you and get a copy — Profile → Privacy → "Download my data".
- Correct wrong data — Profile → "Personal details".
- Delete your account — Profile → "Delete account".
- Have your client records erased at every salon — Profile → Privacy → "Erase my data at all salons".
- Withdraw marketing consent — Profile → "Notifications", or the opt-out link in any marketing email.
- Object to processing or ask anything else — ${SUPPORT_EMAIL}.

If you are not satisfied with our answer, you can turn to the public authority responsible for personal data, or to a court.

**8. Children**

booqi is not meant for people under 18; people aged 14 to 18 may use it only with the consent of a parent or other legal guardian.

**9. Security**

Data travels over an encrypted connection (HTTPS), passwords are stored in a non-reversible form, and team access is limited by role. If a data breach affects you, we tell you and, where the law requires, the public authority.

**10. Cookies**

The cookies and browser storage the site uses are listed on the Cookies page (/legal/cookies).

**11. Changes**

We notify you of a material change by email or in booqi at least 14 days before it takes effect. The Azerbaijani text is the one that applies; the English and Russian texts are translations.

**12. Contact**

${ENTITY_EN} · ${SUPPORT_EMAIL}`;

export const PRIVACY_POLICY_RU = `**1. Кто отвечает за ваши данные**

За ваш аккаунт booqi и данные, необходимые для работы платформы, отвечает ${ENTITY_RU}. Полное наименование компании, VÖEN (ИНН) и адрес будут опубликованы здесь после государственной регистрации. Связь: ${SUPPORT_EMAIL}.

Каждый салон, в который вы записываетесь, ведёт запись о вас как о своём клиенте (имя, контакты, визиты, заметки салона). За эту запись отвечает салон; booqi хранит и обрабатывает её от имени салона и по его указанию.

**2. Какие данные мы собираем**

- Аккаунт: имя, фамилия, почта, телефон, пароль (только в необратимо зашифрованном виде). Если вы входите через Google или Apple — имя и почта, которые передаёт этот сервис.
- Записи: салон, услуга, мастер, дата и время, статус (подтверждена, отменена, неявка), ваш комментарий, причина отмены.
- Активность: избранные салоны, отзывы и прикреплённые к ним фото, фото профиля.
- Настройки уведомлений: ваше согласие на маркетинговые письма и SMS.
- Технические данные: IP-адрес, тип браузера, время входа, журналы ошибок — для безопасности и защиты от злоупотреблений.
- Местоположение: только если вы разрешите, чтобы сортировать салоны по расстоянию. Координаты используются в вашем браузере и не сохраняются в аккаунте.

Мы не собираем данные банковских карт (онлайн-оплаты в booqi нет), документы, удостоверяющие личность, и сведения о здоровье. Не указывайте сведения о здоровье в комментарии к записи.

**3. Зачем мы их используем**

- Чтобы создать аккаунт, передать запись салону, отправлять подтверждения, напоминания и уведомления об отмене — это нужно для оказания сервиса по Условиям использования.
- Чтобы после визита попросить оставить отзыв — это часть сервиса.
- Чтобы отправлять предложения и акции салонов по почте или SMS — только с вашего согласия, которое можно отозвать в любой момент.
- Для безопасности и защиты от фиктивных записей и злоупотреблений.
- Чтобы хранить записи, которых требует закон, и отвечать на законные запросы государственных органов.

Мы не продаём ваши данные и не передаём их рекламным сетям. На сайте booqi нет инструментов рекламного отслеживания (например, пикселя Meta) и аналитических cookie.

**4. Кто их видит**

- Салон, в который вы записались, — ваше имя, контакты, ваши записи в этот салон и комментарий. Записи в другие салоны он не видит.
- Все — ваши отзывы на странице салона.
- Наши поставщики услуг — только по нашему указанию и не в собственных целях: Hostinger (серверы и база данных, Германия), Brevo (отправка системных писем, Франция), Better Stack (журналы ошибок и технические журналы, с максимально удалёнными персональными данными, США), Google и Apple (если вы входите через них, США), Google Maps (карта на странице салона, США), OpenStreetMap (подложка карты в поиске, Великобритания).

Отправка SMS пока не работает. Когда она появится, поставщик будет добавлен в этот список.

**5. Передача за границу**

Часть перечисленных поставщиков находится за пределами Азербайджана, поэтому часть ваших данных передаётся за границу. Мы делаем это только в объёме, необходимом для работы сервиса.

**6. Сколько мы храним данные**

- Данные аккаунта — пока аккаунт открыт.
- После удаления аккаунта записи остаются в учёте салона, но больше не связаны с вашим аккаунтом booqi.
- Клиентская запись салона — пока её хранит салон или пока вы не запросите «Удалить мои данные во всех салонах». Тогда имя, телефон, почта и заметки удаляются; записи, которые требуется хранить по закону, остаются без имени.
- Технические журналы — в течение короткого срока, нужного для безопасности и исправления ошибок.
- Резервные копии — удаляются по циклу примерно в 30 дней.

**7. Ваши права**

- Узнать, какие данные о вас у нас есть, и получить их копию — Профиль → Конфиденциальность → «Скачать мои данные».
- Исправить неверные данные — Профиль → «Личные данные».
- Удалить аккаунт — Профиль → «Удалить аккаунт».
- Потребовать удалить ваши клиентские записи во всех салонах — Профиль → Конфиденциальность → «Удалить мои данные во всех салонах».
- Отозвать согласие на маркетинг — Профиль → «Уведомления» или ссылка для отписки в маркетинговом письме.
- Возразить против обработки или задать другой вопрос — ${SUPPORT_EMAIL}.

Если наш ответ вас не устроит, вы можете обратиться в государственный орган, уполномоченный в сфере персональных данных, или в суд.

**8. Дети**

booqi не предназначен для лиц младше 18 лет; лица от 14 до 18 лет могут пользоваться им только с согласия родителя или иного законного представителя.

**9. Безопасность**

Данные передаются по зашифрованному соединению (HTTPS), пароли хранятся в необратимом виде, доступ сотрудников ограничен ролями. Если утечка данных затронет вас, мы сообщим вам, а если этого требует закон — и государственному органу.

**10. Cookie**

Какие cookie и данные в хранилище браузера использует сайт, описано на странице «Cookie» (/legal/cookies).

**11. Изменения**

О существенных изменениях мы сообщим по почте или в booqi не менее чем за 14 дней до вступления их в силу. Основным является текст на азербайджанском языке; тексты на английском и русском — переводы.

**12. Контакты**

${ENTITY_RU} · ${SUPPORT_EMAIL}`;

/* ---------------------------------------------------------------- Cookies */

export const COOKIES_AZ = `**1. Qısaca**

booqi saytı yalnız işləməsi üçün lazım olan cookie-lərdən və brauzer yaddaşından (localStorage) istifadə edir. Reklam, izləmə və ya analitika cookie-ləri istifadə etmirik. Bunlar olmadan sayt düzgün işləmir, ona görə ayrıca razılıq soruşmuruq.

**2. Cookie-lər**

- NEXT_LOCALE — seçdiyiniz dili yadda saxlayır. Müddət: 1 il.
- market və market_src — hansı ölkənin salonlarını göstərəcəyimizi və bunun necə seçildiyini (IP ünvanına görə və ya Sizin seçiminizlə) yadda saxlayır. Müddət: 1 il.

**3. Brauzer yaddaşı**

- booqi.token və booqi.refresh — hesabınızda daxil olmuş qalmağınız üçün. Çıxış edənə qədər.
- booqi.name və booqi.email — saytın yuxarısında adınızı göstərmək üçün. Çıxış edənə qədər.
- booqi.locale — seçdiyiniz dil.
- booqi.location.allowed — məkan icazəsini təkrar soruşmamaq üçün qeyd (koordinatların özü saxlanmır).
- booqi.support.seen — dəstək yazışmasında hansı mesajları oxuduğunuz.

**4. Üçüncü tərəflər**

- Google Maps — salon səhifəsindəki xəritə yalnız "Xəritəni göstər" düyməsini basdıqda Google-dan yüklənir; bu zaman Google IP ünvanınızı görə və öz cookie-lərini qoya bilər. Bu, Google-un məxfilik siyasəti ilə tənzimlənir.
- OpenStreetMap — axtarış xəritəsinin şəkilləri OpenStreetMap serverlərindən yüklənir və IP ünvanınız onlara görünür.
- Google və Apple ilə giriş — bu düymələrdən istifadə etsəniz, giriş həmin şirkətin səhifəsində baş verir və onların cookie-ləri tətbiq olunur.

**5. Necə idarə etmək olar**

Brauzerinizin ayarlarından cookie-ləri və sayt məlumatlarını silə və ya bloklaya bilərsiniz. Bu halda dil və ölkə seçimi sıfırlanacaq və hesabdan çıxmış olacaqsınız.

Gələcəkdə analitika və ya reklam alətləri əlavə etsək, onları yalnız Sizin razılığınızla işə salacağıq və bu səhifəni əvvəlcədən yeniləyəcəyik. Suallar: ${SUPPORT_EMAIL}.`;

export const COOKIES = `**1. In short**

The booqi site uses only the cookies and browser storage (localStorage) it needs to work. We use no advertising, tracking or analytics cookies. The site does not work properly without these, so we do not ask for separate consent.

**2. Cookies**

- NEXT_LOCALE — remembers the language you chose. Lasts 1 year.
- market and market_src — remember which country's salons to show and how that was chosen (from your IP address or by you). Last 1 year.

**3. Browser storage**

- booqi.token and booqi.refresh — keep you signed in. Until you sign out.
- booqi.name and booqi.email — show your name at the top of the site. Until you sign out.
- booqi.locale — the language you chose.
- booqi.location.allowed — a note so we do not ask for location permission again (the coordinates themselves are not stored).
- booqi.support.seen — which messages in your support conversation you have read.

**4. Third parties**

- Google Maps — the map on a salon page loads from Google only when you press "Show map"; Google can then see your IP address and may set its own cookies, under Google's privacy policy.
- OpenStreetMap — the search map's images load from OpenStreetMap servers, which see your IP address.
- Sign in with Google or Apple — if you use these buttons, sign-in happens on that company's page and its cookies apply.

**5. How to control them**

You can delete or block cookies and site data in your browser settings. Your language and country choice will then reset and you will be signed out.

If we ever add analytics or advertising tools, we will turn them on only with your consent and update this page first. The Azerbaijani text is the one that applies. Questions: ${SUPPORT_EMAIL}.`;

export const COOKIES_RU = `**1. Коротко**

Сайт booqi использует только те cookie и хранилище браузера (localStorage), которые нужны для его работы. Рекламных, отслеживающих и аналитических cookie мы не используем. Без них сайт работает неправильно, поэтому отдельного согласия мы не запрашиваем.

**2. Cookie**

- NEXT_LOCALE — запоминает выбранный язык. Срок: 1 год.
- market и market_src — запоминают, салоны какой страны показывать и как это было выбрано (по IP-адресу или вами). Срок: 1 год.

**3. Хранилище браузера**

- booqi.token и booqi.refresh — чтобы вы оставались в аккаунте. До выхода из аккаунта.
- booqi.name и booqi.email — чтобы показывать ваше имя вверху сайта. До выхода из аккаунта.
- booqi.locale — выбранный язык.
- booqi.location.allowed — отметка, чтобы не спрашивать разрешение на геолокацию повторно (сами координаты не сохраняются).
- booqi.support.seen — какие сообщения в переписке с поддержкой вы прочитали.

**4. Третьи стороны**

- Google Maps — карта на странице салона загружается с Google, только когда вы нажмёте «Показать карту»; тогда Google видит ваш IP-адрес и может установить свои cookie по своей политике конфиденциальности.
- OpenStreetMap — изображения карты в поиске загружаются с серверов OpenStreetMap, которым виден ваш IP-адрес.
- Вход через Google или Apple — если вы пользуетесь этими кнопками, вход происходит на странице этой компании и действуют её cookie.

**5. Как управлять**

Удалить или заблокировать cookie и данные сайта можно в настройках браузера. Тогда сбросятся выбор языка и страны, и вы выйдете из аккаунта.

Если мы когда-нибудь добавим инструменты аналитики или рекламы, мы включим их только с вашего согласия и заранее обновим эту страницу. Основным является текст на азербайджанском языке. Вопросы: ${SUPPORT_EMAIL}.`;

export type LegalKind = 'terms' | 'privacy' | 'cookies';

/** The English body: anchors come from its headings, so they are the same in every language. */
export const LEGAL_ANCHORS: Record<LegalKind, string> = {
  terms: TERMS_OF_SERVICE,
  privacy: PRIVACY_POLICY,
  cookies: COOKIES,
};

/**
 * The body for the active locale. Polish has no text until Poland opens (the old one promised
 * deposits and Polish law): it gets English, with the notice that the Azerbaijani text applies.
 */
export function legalBody(kind: LegalKind, locale: string): string {
  const map: Record<LegalKind, Record<string, string>> = {
    terms: { az: TERMS_OF_SERVICE_AZ, en: TERMS_OF_SERVICE, ru: TERMS_OF_SERVICE_RU },
    privacy: { az: PRIVACY_POLICY_AZ, en: PRIVACY_POLICY, ru: PRIVACY_POLICY_RU },
    cookies: { az: COOKIES_AZ, en: COOKIES, ru: COOKIES_RU },
  };
  return map[kind][locale] ?? map[kind].en;
}
