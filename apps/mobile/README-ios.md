# iOS: TestFlight-a çatdırılma (təsisçi üçün)

Marşrut: GitHub Actions `Release` workflow-u -> `ios` job-u -> App Store Connect API açarı ilə avtomatik imza -> TestFlight.
Əllə sertifikat və provisioning profile YARADILMIR. Mac-də heç nə build edilmir.

## 1. Bir dəfəlik hazırlıq

**a) Proqramın aktivliyi.** developer.apple.com -> Account -> Membership details. Status "Active" olmalıdır (qeydiyyat 48 saata qədər çəkə bilər). Eyni səhifədən **Team ID**-ni (10 simvol) kopyala.

**b) App ID.** developer.apple.com -> Account -> Certificates, Identifiers & Profiles -> Identifiers -> "+" -> App IDs -> App -> Continue.
Description: `booqi`, Bundle ID: Explicit `az.booqi.app`. Capabilities: heç nə seçmə (kod Push, Sign in with Apple, Associated Domains istifadə etmir; Apple Pay v1-də söndürülüb). Continue -> Register.

**c) API açarı.** appstoreconnect.apple.com -> Users and Access -> Integrations -> App Store Connect API -> Team Keys -> "+".
Name: `ci`, Access: **App Manager** -> Generate. `.p8` faylını **yalnız bir dəfə** endir (təkrar yüklənmir). **Key ID** və səhifənin yuxarısındakı **Issuer ID**-ni qeyd et.

**d) Tətbiq qeydi.** App Store Connect -> Apps -> "+" -> New App: Platforms iOS, Name `booqi`, Primary Language Azerbaijani (və ya English), Bundle ID `az.booqi.app` (siyahıda b) addımından sonra görünür), SKU `booqi-customer`, User Access Full Access -> Create.

**e) GitHub secret-ləri** (terminalda; `.p8` yolu fayl yoludur, məzmunu heç yerə yapışdırma):
```
gh secret set APPLE_TEAM_ID  -R BooksyApp/customer-new-app --body "TEAMID1234"
gh secret set ASC_KEY_ID     -R BooksyApp/customer-new-app --body "KEYID12345"
gh secret set ASC_ISSUER_ID  -R BooksyApp/customer-new-app --body "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
base64 -i ~/Downloads/AuthKey_KEYID12345.p8 | gh secret set ASC_KEY_P8 -R BooksyApp/customer-new-app
```

**f) İmzanı aç:**
```
gh variable set IOS_SIGNING_READY --body true -R BooksyApp/customer-new-app
```
(Dəyişən `true` deyilsə, job imzasız simulyator .app qurur.)

## 2. Hər buraxılış

**g)** GitHub -> Actions -> Release -> Run workflow: `ios` işarələ, `version` yaz (məs. `2.0.1`), lazım deyilsə `android`/`web`-i söndür -> Run. Təxminən 25-40 dəq. macOS dəqiqəsi 10x bahadır, ona görə `ios`-u yalnız lazım olanda işarələ.
Build nömrəsi avtomatik artır (GitHub run nömrəsi), marketing versiyası `version` girişidir. IPA GitHub Release-ə qoşulmur (məxfidir); release `ios-v<version>` yalnız qeyd və TestFlight linki saxlayır.

**h) TestFlight.** App Store Connect -> Apps -> booqi -> TestFlight. Build 5-30 dəq "Processing" olur, sonra görünür.
- Internal Testing -> "+" -> qrup yarat (məs. `team`) -> testerləri Apple ID e-poçtu ilə əlavə et (maks. 100; onlar əvvəlcə Users and Access-də istifadəçi kimi dəvət olunmalıdır, App Manager/Developer/Marketing rolu) -> qrupa build-i əlavə et.
- Tester telefonda App Store-dan **TestFlight** tətbiqini qurur, dəvətdən qəbul edir.
- İlk build-də "Export Compliance" sualı çıxmamalıdır (`ITSAppUsesNonExemptEncryption=false` qoyulub). Çıxsa: "No" / "None of the algorithms above" seç.

## 3. Yükləmə uğursuz olarsa

| Xəta | Səbəb / həll |
|---|---|
| "Cannot determine the Apple ID from Bundle ID" / app not found | d) addımı edilməyib və ya Bundle ID fərqlidir. Tətbiq qeydini yarat. |
| "bundle version must be higher" / "redundant binary upload" | Build nömrəsi təkrarlanıb. Workflow-u yenidən işə sal (yeni run nömrəsi) və ya version-u artır. Heç vaxt eyni run-u "Re-run" etmə. |
| "No profiles for 'az.booqi.app' were found" / "Failed to register bundle identifier" | App ID (b) yoxdur və ya açarın rolu App Manager-dən aşağıdır; açarı App Manager ilə yenidən yarat. |
| "Invalid bundle" / "Missing app icon 1024" | `apps/mobile/assets/icon.png` 1024x1024 və şəffaflıqsız olmalıdır (hazırda belədir). |
| "Authentication credentials are missing or invalid" | ASC_KEY_ID / ASC_ISSUER_ID / ASC_KEY_P8 yanlışdır; `.p8` base64 olaraq verilməlidir, yeni sətirsiz. |
| "Cloud signing permission error" / certificate limit | Açar App Manager olmalıdır; Account Holder bütün Apple Distribution sertifikat limitini (3) doldurubsa, köhnəsini developer.apple.com-dan ləğv et. |
| "Missing Purpose String" | `app.json` -> `ios.infoPlist` icazə mətni əlavə et. |

## 4. İstəyə bağlı: Firebase App Distribution (iOS)
Tövsiyə: **TestFlight** (profil və UDID yoxdur, 100 daxili tester, Apple-ın öz yeniləmə sistemi). Firebase iOS üçün yalnız lazım olsa:
- hər test cihazın UDID-i toplanmalı (Finder/Apple Configurator ya da Firebase-in "register device" linki) və developer.apple.com -> Devices-də əlavə olunmalı (ildə 100 cihaz);
- **Ad Hoc** provisioning profile + Apple Distribution sertifikatı lazımdır (avtomatik imza ilə `method: ad-hoc` export olunur, amma hər yeni cihazdan sonra profil yenilənməlidir);
- sonra `firebase appdistribution:distribute app.ipa --app 1:209520070443:ios:3e3e0a103f6b28f0757f6e --groups testers`.
Workflow-da bu yol qurulmayıb; lazım olsa ayrıca əlavə olunar.
