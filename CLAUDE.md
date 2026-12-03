# B2B Tuxum Distribyutsiya CRM

Do'konlarga tuxum (va boshqa mahsulotlar) yetkazib beruvchi biznes uchun CRM. Ikki rol bor:

- **Ega** (`owner`): katalog, narxlar, ombor, xodimlar, hisobotlar, kuryerlarni xaritada jonli kuzatish.
- **Kuryer** (`courier`): smena, do'konga check-in, savdo, qarz yig'ish, singan tuxum almashtirish.

Manbalar:

- **Sxema:** `supabase/schema.sql`. Foydalanuvchi 2026-11-30 da Supabase'dagi to'liq SQL sifatida bergan, jonli bazada tekshirilmagan. Ustun, tip va cheklovlar uchun asosiy manba shu.
- **10-bosqich:** `supabase/10_bosqich.sql` (RLS, GRANT, RPC). Jonli bazadagi holati "10- va 11-bosqich holati" bo'limida. PGlite'da (PostgreSQL 19, Supabase rollari va `auth.uid()` taqlid qilingan) ruxsatlar va hisob-kitoblar sinovdan o'tgan. Savdo va qarz RPC'lari haqiqiy Data API orqali, Realtime va parallel so'rovlar esa umuman sinalmagan.
- **11-bosqich:** `supabase/11_bosqich.sql` (singan tuxum donada, avtomatik kuryer ID, eski qarz). 10-bosqichdan keyin ishga tushiriladi. PGlite'da sinalgan, jonli bazadagi holati o'sha bo'limda.
- **12-bosqich:** `supabase/12_bosqich.sql` (cheklar, minimal qoldiq, qoldiq hisobi). PGlite'da sinalgan. Foydalanuvchi "hammasi tayyor" dedi (2026-11-30), shuning uchun qo'llangan deb hisoblanadi, tekshiruv raqamlari yuborilmagan. Batafsil: "12-bosqich" bo'limi.
- **14-bosqich:** `supabase/14_bosqich.sql` (kuryer mashinadagidan ko'p sota va almashtira olmaydi). Jonli bazada qo'llangan (2026-12-03). Batafsil: "14-bosqich" bo'limi.
- **13-bosqich:** `supabase/13_bosqich.sql` (bir xil nomli mahsulot bitta, kirim nom bilan, minimal qoldiq olib tashlangan). Jonli bazada qo'llangan (foydalanuvchi: "SQL da hammasi to'g'ri ishladi", 2026-12-02). Batafsil: "13-bosqich" bo'limi.
- **15-bosqich:** `supabase/15_bosqich.sql` (smenalar jurnali, oylik hisobot, kuryerlar faoliyati). 2026-12-03 yozilgan, **jonli bazada hali qo'llanmagan**. Batafsil: "15-bosqich" bo'limi.
- **16-bosqich:** `supabase/16_bosqich.sql` (dam olish kunlari, kuryer kassasi, qarzdorlar). 2026-12-03 yozilgan, **jonli bazada hali qo'llanmagan**, 15-bosqichdan keyin. Batafsil: "16-bosqich" bo'limi.
- **17-bosqich:** `supabase/17_bosqich.sql` (kuryer sotuvda narxni o'zi yozadi: `create_order` `p_items[].unit_price` ni qabul qiladi, `INVALID_PRICE`; berilmasa avvalgidek do'kon/standart narx). 2026-12-03 yozilgan, **jonli bazada hali qo'llanmagan**. Qo'llanmaguncha baza `unit_price` ni e'tiborsiz qoldiradi va narx o'zgartirilgan sotuv `TOTAL_MISMATCH` bilan rad etiladi. PGlite'da sinalgan (12 ta), kuryer sahifalari 71 ta tekshiruv.
- **Xarita (GPS), `/map` (2026-12-03):** `src/pages/MapPage.tsx` (lazy yuklanadi), so'rovlar `src/lib/map.ts`. Leaflet + OpenStreetMap kataklari (kalitsiz; atribut ko'rsatiladi). Faol kuryerlarning oxirgi joylashuvi (smenada — brand, yo'q — kulrang; smenada bo'lib 5 daqiqadan (`STALE_MINUTES`) eski yoki yo'q bo'lsa sariq ogohlantirish), koordinatali do'konlar (qarzdor — qizil), kuryer tanlansa tanlangan kunning yo'li (`courier_locations`, `fetchAll` bilan), yurgan masofa (25 m dan kichik sakrashlar hisoblanmaydi) va `store_visits` tashriflari. Har 30 soniyada yangilanadi. **Faqat Samarqand viloyati** (foydalanuvchi talabi, 2026-12-03): chegara `src/lib/samarkandRegion.ts` (OSM relation 196249, soddalashtirilgan), `maxBounds` + `minZoom` (butun viloyat), kataklar faqat viloyat atrofida yuklanadi, tashqarisi `canvas` rangli qatlam bilan yopiladi (`region-mask` pane, belgilar ostida), `zoomSnap: 0.5`. Boshqa shahar kerak bo'lsa shu faylni almashtirish kifoya. **Noto'g'ri nuqtalar** (IP bo'yicha joylashuv, masalan Toshkent): kuryer ilovasi va `gps` funksiyasi aniqligi 150 m dan yomon nuqtani saqlamaydi (funksiya koordinatasiz chaqiradi: faqat oxirgi signal/batareya yangilanadi, javob `LOW_ACCURACY`); xaritada `cleanRoute` viloyatdan tashqaridagi va yakka sakrash (>55 m/s ikkala qo'shnidan) nuqtalarni olib tashlaydi, oxirgi joylashuv viloyat ichidagi oxirgi 10 nuqtadan olinadi. Bazadagi eski yozuvlar o'chirilmaydi. Xarita sozlamasi umumiy: `src/lib/regionMap.ts` (`createRegionMap`, `REGION`, `themeColor`). **Kuryer yangi do'kon qo'shganda joy xaritadan tanlanadi** (`src/components/LocationPicker.tsx`, lazy): aniq GPS (≤150 m, viloyat ichida) belgini o'zi qo'yadi; xaritaga bosish yoki belgini surish bilan o'zgartiriladi; taxminiy GPS belgini qo'ymaydi va tanlangan joyni almashtirmaydi; viloyatdan tashqariga qo'yib bo'lmaydi. Joysiz ham saqlash mumkin. Manzil matni qo'lda yoziladi. **Leaflet animatsiyalari o'chirilgan** (`zoomAnimation: false` va h.k.): `index.css` dagi global `transition: none` bilan Leaflet zoom animatsiyasi tugamay qolib ketadi. Yangi SQL kerak bo'lmadi (RLS Egaga ruxsat beradi, indeks bor). Brauzerda soxta server bilan sinalgan (23 ta tekshiruv), haqiqiy GPS bilan sinalmagan. Cheklov: kuryer joylashuvi faqat ilova telefonda ochiq turganda yuboriladi.
- **18-bosqich, fonda GPS (Traccar Client, 2026-12-03):** `supabase/18_bosqich.sql` + Edge Function `supabase/functions/gps` (`config.toml`: `verify_jwt = false`, deploy: `supabase functions deploy gps --no-verify-jwt`). **Jonli bazada hali qo'llanmagan, funksiya deploy qilinmagan.** Ega Kuryerlar sahifasida kuryerga GPS kod yaratadi (`create_gps_code`, ko'rinishi `k001-<16 hex>`, bazada faqat SHA-256 xeshi `private.gps_devices` da, kod bir marta ko'rsatiladi; yangisi eskisini bekor qiladi; `revoke_gps_code`; holat `gps_devices_status`: oxirgi signal, batareya). Traccar Client: Device identifier = kod, Server URL = `<SUPABASE_URL>/functions/v1/gps`. Funksiya form/query/JSON maydonlarini (`id, lat, lon, timestamp, speed` (uzel → m/s), `batt`) o'qib, secret kalit bilan `gps_ingest` ni chaqiradi (uni faqat `service_role` bajaradi). Nuqta faqat kuryer faol va o'sha vaqtda `courier_shifts` oralig'ida bo'lsa `courier_locations` ga yoziladi; 3 kundan eski — rad, kelajakdagi vaqt — server vaqti, 20 soniya ichida boshqa nuqta bo'lsa — takror (brauzer GPS bilan ikki marta yozilmasin). Traccar 2xx bo'lmasa qayta yuboradi, shuning uchun faqat baza xatosida 500, qolganida 200 + matn (`OK`, `UNKNOWN_DEVICE`, `OFF_SHIFT`, ...). Fayllar: `src/lib/gps.ts`, `src/components/GpsSetup.tsx`; `CopyField` ga `stacked`. PGlite (34), funksiya soxta server bilan (12), brauzer (21) sinalgan; haqiqiy telefon bilan sinalmagan.
- **Tozalash:** `supabase/tozalash.sql` — Egadan boshqa barcha ma'lumotni o'chiradi. Foydalanuvchi 2026-12-03 da jonli bazada ishga tushirgan ("hammasi tozalandi").
- **Foydalanuvchi javoblari (2026-11-30):** kirish usuli, kuryer ID, birliklar, almashtirish, do'konlarga ruxsat, to'lov va eski qarzlar. Quyidagi qoidalarga kiritilgan, PDF'ga zid bo'lsa, shu javoblar ustun.
- **Biznes jarayonlari:** "Supabase Jadvallari va Murojaat Qilish Yo'riqnomasi" (PDF, repoda yo'q, mazmuni shu faylda).

## Stack va buyruqlar

React 19, TypeScript, Vite, Tailwind CSS v4, react-router-dom v7, lucide-react, clsx, @fontsource-variable/inter. Backend: Supabase (PostgreSQL + Realtime). Paket menejeri: npm.

```bash
npm run dev      # dev server
npm run build    # tsc -b && vite build (tiplarni ham tekshiradi)
npm run lint     # oxlint
```

Test freymvorki o'rnatilmagan.

TypeScript cheklovlari (`tsconfig.app.json`):

- `verbatimModuleSyntax`: tiplar uchun `import type` ishlatiladi.
- `erasableSyntaxOnly`: `enum`, `namespace` va konstruktor parameter property'lari mumkin emas. `enum` o'rniga union tip yoki `as const` obyekt.
- `noUnusedLocals`, `noUnusedParameters` yoqilgan.

### Hozirgi holat (2026-11-30)

O'zgargan bandni yangilash kerak.

- **Tayyor:** yangi dizayndagi kirish sahifasi, Ega menyusi (`src/layout/`: kompyuterda yon menyu, telefonda 4 ta bo'lim va "Yana"), "Kuryerlar" (`/couriers`: ro'yxat, smena holati, yangi kuryer, ID'dan nusxa olish) va "Sozlamalar" (`/settings`: profil va chiqish). Profil `src/auth/` da yuklanadi. Kirish sahifasining alohida manzili yo'q, u sessiya bo'lmaganda ko'rsatiladi. Menyudagi qolgan bo'limlarda "Bu sahifa hali tayyor emas" yozuvi (`ComingSoonPage`) chiqadi. Sahifa tayyor bo'lgach, `App.tsx` ga route va `READY_PATHS` ga manzili qo'shiladi.
- **Ombor (`src/pages/warehouse/`, so'rovlar `src/lib/warehouse.ts` da):** `/warehouse` (amal tugmalari, qoldiq, oxirgi 10 ta chek), `/warehouse/in` (`StockInPage`: kirim mahsulot nomi bilan), `/out`, `/return` (`NewDocPage`), `/warehouse/docs/:id` (chek va chop etish), `/warehouse/products/:id` (tahrirlash; `/products/new` kirimga yo'naltiradi). Saqlash mantiqi `useDocSave.ts` va `DocSaveFooter.tsx` da. Chrome'da 1–13-bosqich SQL'lari ishlagan PGlite bilan sinalgan (2026-12-02, 33 ta tekshiruv). Jadval so'rovlari (`select`, join) soxta serverda taqlid qilingan. Haqiqiy Supabase'da va haqiqiy printerda hali sinalmagan. Foydalanuvchi haqiqiy loyihada "Ombor va mahsulotlar sahifasi to'liq ishladi" dedi (2026-12-02).
- **Do'konlar (`src/pages/stores/`, so'rovlar `src/lib/stores.ts` da, 2026-12-02):** `/stores` (ro'yxat, umumiy qarz, filtrlar, qidiruv), `/stores/new`, `/stores/:id/edit` (nomi, egasi, telefon, manzil, koordinatalar: brauzer joylashuvi yoki "lat, lng" matni; faol/nofaol), `/stores/:id` (ma'lumot, qarz, `record_debt_payment` bilan to'lov qabul qilish, `set_opening_debt` bilan eski qarz, so'nggi 10 ta to'lov va savdo). **"Maxsus narxlar" bo'limi olib tashlangan** (foydalanuvchi so'rovi, 2026-12-03): narxni kuryer sotuvda yozadi. Yangi SQL kerak bo'lmadi. To'lov formasi `requestId` ni forma ochiq turganda o'zgartirmaydi, natija noma'lum bo'lsa forma qulflanadi (ombor bilan bir xil qoida). To'lov usullari faqat naqd va karta: foydalanuvchi 2026-12-02 da o'tkazma kerak emasligini tasdiqladi. Chrome'da PGlite bilan sinalgan (35 ta tekshiruv), haqiqiy Supabase'da hali sinalmagan.
- **Ombor formasi qoidalari:** `requestId` forma ochiq turganda o'zgarmaydi. Natija noma'lum bo'lsa (`isDefiniteError` false), forma qulflanadi va faqat o'sha so'rov qayta yuboriladi. Buni buzish cheklar ikki marta yozilishiga olib keladi. Chekni tahrirlash yoki o'chirish yo'q. Mavjud mahsulotning birligi o'zgartirilmaydi, fletkadagi soni esa faqat noto'g'ri (1) bo'lsa tuzatiladi. "Dona" birligidagi miqdor butun son bo'lishini faqat forma tekshiradi.
- **Umumiy yordamchilar:** `useLoad` (yuklash), `LoadStatus`, `formatNumber`, `formatDateTime` (Toshkent vaqti), `parseDecimal` ("40 000" va "10,5" ni o'qiydi, "40.000" ni noaniq deb rad etadi).
- **Yangi dizayn sinovi (menyu, kirish, kuryerlar, sozlamalar):** Chrome'da (1360px va 360px) soxta Supabase serveri bilan sinalgan, haqiqiy loyihada hali sinalmagan. Build'da JS fayli 500 KB dan sal oshgani haqida ogohlantirish chiqadi, bu xato emas.
- `npm run dev` odatda foydalanuvchida ochiq turadi, shunda Vite ikkinchi dev serverni ishga tushirmaydi. Uni to'xtatmasdan, sinov uchun alohida papkaga build qilinadi.
- **Sinov:** build va lint o'tgan. Edge Function Node'da soxta Supabase serveri bilan sinalgan. Foydalanuvchi haqiqiy loyihada Ega kirishi, funksiyani joylash, kuryer qo'shish va kuryer kirishini sinash ko'rsatmalaridan keyin "hammasi ishladi" dedi (2026-11-30). Savdo, qarz, almashtirish, ombor, GPS va Realtime haqiqiy loyihada hali sinalmagan.
- **Boshqaruv paneli (`/dashboard`, bosh sahifa; `src/pages/DashboardPage.tsx`, `src/lib/dashboard.ts`, 2026-12-02):** ombordagi qoldiq (birliklar alohida), bugun chiqqan va reyslar soni (`out` cheklari), bugun qaytgan va singan, smenadagi kuryerlar, bugungi savdo, do'konlar qarzi, kuryerlarning bugungi reyslari, so'nggi cheklar. "Bugun" Toshkent vaqti bo'yicha (`tashkentDayStart`, UTC+5). Foydalanuvchi "do'konlar ishladi" dedi (2026-12-02), u ham ichki sahifalarda orqaga qaytish tugmasini so'radi: `PageHeader` ning `back` prop'i.
- **Harakatlar tarixi (`/history`, `src/pages/HistoryPage.tsx`):** davr (bugun, 7 kun, shu oy) va tur filtri, eng ko'pi 300 ta chek (`HISTORY_LIMIT`), CSV yuklab olish (Excel uchun `;`, UTF-8 BOM, kasr vergul bilan, har bir mahsulot alohida qator). Panel va tarix Chrome'da PGlite bilan sinalgan (28 ta tekshiruv), haqiqiy Supabase'da hali sinalmagan.
- **Kuryer ilovasi (`src/pages/courier/`, so'rovlar `src/lib/courier.ts`, 2026-12-02):** `CourierApp` (rol `courier` bo'lsa `App.tsx` shuni ko'rsatadi, menyusiz, telefon uchun, kengligi `max-w-lg`). Sahifalar: `/` (salomlashish, smena tugmasi `set_shift`, "Mashinada" va "Bugun sotildi", bugungi savdolar ro'yxati, savdo tafsiloti oynasi faqat o'qish uchun), `/sale` (do'kon tanlash, qidiruv, GPS bo'lsa eng yaqini yuqorida, qarzi ko'rinadi), `/sale/new-store` (kuryer yangi do'kon qo'shadi, joylashuv avtomatik), `/sale/:storeId` (sotuv), `/receipt` (oxirgi chek), `/settings` (umumiy `SettingsPage`, `back` prop bilan). Yangi SQL kerak bo'lmadi. Chrome'da 1–13-bosqich SQL'lari ishlagan PGlite bilan, so'rovlar kuryer nomidan RLS orqali sinalgan (68 ta tekshiruv), haqiqiy Supabase'da hali sinalmagan.
  - **Sotuv sahifasi:** har bir faol mahsulot uchun miqdor (`−`/`+` va yozish; fletka va dona butun son, kg 2 xonali), **narxni kuryer o'zi yozadi** (foydalanuvchi qarori, 2026-12-03; boshida mahsulotning standart narxi turadi, o'zgarsa "Standart narx: ... qaytarish" chiqadi; 0 dan katta bo'lishi shart; do'konning saqlangan narxi o'zgarmaydi; 17-bosqich), "Mashinada: ...". **Mashinadagidan ko'p sotib bo'lmaydi** (foydalanuvchi qarori, 2026-12-02): fletkada donada solishtiriladi, almashtirib berilgan butun tuxum ham hisobga kiradi. Frontend ham, 14-bosqichdan keyin baza ham tekshiradi (`INSUFFICIENT_STOCK`). Singan tuxum almashtirish donada: "Singani oldim" yozilsa, "Butun berdim" o'zi teng bo'ladi (qo'lda o'zgartirilguncha). Mijoz bergan pul bitta maydonda: tovar narxidan ortig'i **eski qarzga** `record_debt_payment` bilan yoziladi (do'kon qarzidan ko'p bo'lsa xato). Tugmalar: "Hammasini berdi", "Qarzini ham to'ladi" (qarz bo'lsa), "Hech narsa bermadi". Pul olinsa, naqd yoki karta tanlanadi (savdo ham, qarz to'lovi ham shu usulda).
  - **Saqlash:** ketma-ket `create_order`, `record_debt_payment`, `egg_exchanges` insert; har birining `request_id` si sahifa ochilganda yaratiladi va o'zgarmaydi. Natija noma'lum bo'lsa forma qulflanadi, "Qayta yuborish" saqlangan qadamni takrorlamaydi (server avvalgi ID'ni qaytaradi, almashtirishda `23505` tekshiriladi). Birinchi qadam rad etilsa, forma tuzatiladi; keyingi qadam rad etilsa, chekda ogohlantirish chiqadi. Keyin joylashuv olinsa, `store_visits` ga "Keldim" yoziladi (xatosi savdoga ta'sir qilmaydi).
  - **Chek:** saqlangandan keyin yangi qarz bazadan o'qiladi, oldingi qarz undan hisoblanadi. Chek ma'lumoti faqat shu telefonda (`localStorage`, `courier-last-receipt`) "Oxirgi chek" uchun saqlanadi. Chekda biznes nomi, do'kon nomi, `owner_name` bo'lsa "Mijoz", vaqt, kuryer, mahsulotlar, singan/butun, oldingi qarz, to'ladi (usuli bilan), shundan qarzga, qarzga yozildi, yangi qarz. Chop etish `window.print()` (Bluetooth printer telefonda brauzer orqali ulanadi). **Printer 80 mm termo** (2026-12-03): chek sahifasi o'zining `@page { size: 80mm <chek balandligi>mm; margin: 0 }` ini qo'yadi (`auto` balandlikni Chrome qabul qilmaydi, shuning uchun balandlik ResizeObserver bilan o'lchanadi), chop etishda eni 72 mm, matn qora/fon oq (qorong'i mavzuda ham), tepada EggShop va "Egasi: Jalol Narziyev". Puppeteer PDF bilan tekshirilgan: 80 mm, bitta sahifa. Haqiqiy printerda sinalmagan.
  - **GPS:** smena yoqilgan va ilova ochiq turganda `watchPosition`, bazaga ko'pi bilan 60 soniyada bir marta (`GPS_INTERVAL_MS`). Ilova yopilsa yoki telefon uxlasa, yuborilmaydi.
  - **Dizayndan olib tashlangan:** sotuvni tahrirlash (baza buni qo'llamaydi, qarz buziladi), "Bluetooth printerdan chiqadi" yozuvi. Qo'shilgan: smena, do'kon tanlash va yangi do'kon, bir nechta mahsulot, naqd/karta, eski qarzni yig'ish, GPS va check-in.
- **Hali yo'q:** hisobot va xarita sahifalari. Kuryerlarning GPS holati ("Yo'lda", "To'xtagan") kuryer ilovasidan keyin. "Kuryerlar" sahifasida reyslar soni ham hali yo'q.
- **Xavfsizlik:** `VITE_SUPABASE_SECRET_KEY` `.env` dan olib tashlangan, uni qaytarish mumkin emas. Kalit Supabase'da almashtirilgani noma'lum. `vite.config.ts` dagi `envPrefix` brauzerga faqat `VITE_SUPABASE_URL` va `VITE_SUPABASE_ANON_KEY` ni beradi. Uni umumiy `VITE_` ga qaytarish mumkin emas. Yangi ommaviy o'zgaruvchi kerak bo'lsa, nomi shu ro'yxatga qo'shiladi.
- `.env` va `*.local` `.gitignore` da.

## Dizayn

Foydalanuvchi 2026-11-30 da `Ombor CRM (1).html` (3 MB) yubordi. U suhbat limitidan oshgani uchun Ega sahifalari, kirish sahifasi va cheklarning shriftsiz kodi `design/` ga ajratib olindi. **Asl 3 MB faylni to'liq o'qish mumkin emas.** `design/` fayllari faqat namuna: brauzerda to'g'ri ochilmaydi, ilovaga ulanmaydi, ichidagi ma'lumotlar haqiqiy emas. Tailwind bu papkani skanerlamasligi kerak (`src/index.css` da `@source not "../design";`).

Foydalanuvchi javoblari:

- Bu dizayn Ega uchun. Undagi kuryer sahifalari yaratilmadi. **Kuryer dizayni** 2026-12-02 da alohida keldi (`design/kuryer-*.html`, shriftsiz nusxa). Foydalanuvchi uning ranglarini ilovanikiga moslashni, keraksiz funksiyalarni olib, keraklilarini qo'shishni so'radi: ko'k va sariq ranglar o'rniga ilovaning `brand` ranglari ishlatilgan.
- Sahifalar telefon va kompyuter uchun.
- Dizaynning kerakli joyini o'zgartirish mumkin.
- Logo, shrift va ranglarni Claude tanlaydi, ular kodda bo'ladi.

Dizayndagi uslub: Inter, asosiy rang `#0F766E`, och foni `#ECF5F4`, matn `#18181B`, ikkinchi darajali matn `#6B6B66`, sahifa foni `#F7F7F5`, chegara `#E8E8E4`. Karta burchagi 16px, tugma burchagi 10px va balandligi kamida 44px. Kompyuterda 232px yon menyu, 760px gacha pastki menyu.

Ranglar va umumiy klasslar (`card`, `btn`, `input`, `tag`) `src/index.css` da.

**Yorug' va qorong'i mavzu** (foydalanuvchi so'rovi, 2026-12-02): ranglar faqat `src/index.css` dagi o'zgaruvchilar orqali ishlatiladi (`bg-surface`, `bg-canvas`, `text-ink`, `text-muted`, `border-line`, `text-on-brand`, `text-on-ink`, `border-line-strong`, `.btn-dark`). **`bg-white`, `text-white`, `zinc-*`, `slate-*` va boshqa tayyor ranglar ishlatilmaydi**, aks holda qorong'i rejim buziladi (`print:bg-white` bundan mustasno). Qorong'i qiymatlar `html[data-theme="dark"]` da, faqat `@media screen` ichida, shuning uchun chop etilgan chek doim yorug'. Tanlov (Tizim / Yorug' / Qorong'i) Sozlamalar'da (`ThemePicker`), `localStorage` dagi `theme` kalitida. `index.html` dagi kichik skript va `src/lib/theme.ts` bir xil qoidani ishlatadi. Foydalanuvchi haqiqiy ilovada "hammasi ishladi" dedi (2026-12-02). **Animatsiya va `transition` yo'q**: `index.css` da hammasi o'chirilgan (foydalanuvchi ortiqcha animatsiya istamaydi), yangi animatsiya qo'shilmaydi. Shrift `@fontsource-variable/inter` paketidan olinadi. Logo `Logo.tsx` va `public/favicon.svg` da. Biznes nomi **EggShop**, egasi **Jalol Narziyev** (foydalanuvchi aytdi, 2026-12-03): `src/lib/brand.ts` (`BRAND_NAME`, `BRAND_OWNER`) va `index.html` <title>.

Kelishilgan qarorlar (2026-11-30):

- **Cheklar:** bir nechta mahsulotli, raqami `KR` (kirim), `CH` (chiqim), `QY` (qaytish).
- **"Kam" / "Kritik" holatlari va minimal qoldiq yo'q** (foydalanuvchi 2026-12-02 da olib tashlashni so'radi).
- **Ombor sahifasi sodda bo'lishi kerak** (foydalanuvchi eski variantni tushunarsiz dedi, 2026-12-02): yuqorida "Kirim", "Chiqim", "Qaytarish" tugmalari, ostida mahsulot va qoldig'i, oxirgi cheklar. Alohida "Mahsulot qo'shish" yo'q: yangi mahsulot kirimda nomi yozilganda ochiladi.
- **Reyslar soni:** kuryer ombordan necha marta yuk olgan bo'lsa, shuncha. Har bir yuk olish bitta `CH` cheki deb yozilgani uchun reyslar soni `out` cheklari soniga teng. Bitta yuk ikki chekka bo'linmaydi.
- **Olib tashlandi:** chiqimdagi bitta manzil, SKU, transport, QR kod, chekdagi GPS haqidagi yozuv, xaritadagi ombor, "Qaytmoqda" va yetib borish vaqti. "Yo'lda", "To'xtagan" va "Signal yo'q" GPS'dan aniqlanadi (vaqt chegaralari hali aniq emas). GPS bo'lmaguncha soxta ma'lumot ko'rsatilmaydi.
- **Chekda manzil o'rniga mijozning ismi** chiqadi. Claude buni shunday tushungan: ombor chiqim chekida ixtiyoriy `customer_name`, savdo chekida do'kon egasining ismi (`owner_name`, bo'lmasa do'kon nomi). Shu talqin so'ralganda foydalanuvchi "ha hammasi tayyor" dedi (2026-11-30), 2026-12-02 da yana "manzil o'rniga sotib olayotgan mijozning ismi" deb tasdiqladi. Shu kuni keyinroq **"kuryerga yuk berish" (chiqim) formasidan mijoz ismi maydonini olib tashlashni so'radi**: forma `customer_name` yubormaydi, ustun va chekdagi qator (eski cheklar uchun) qoladi. Savdo chekidagi mijoz ismi (do'kon egasi) bunga kirmaydi. Biznes nomi 2026-12-03 da berildi (EggShop).
- **Cheklarda "Omborchi" o'rniga "Ega".** Qaytarish chekida kuryer topshiradi, Ega qabul qiladi.
- **Kirish:** ro'yxatdan o'tish formasi yo'q.
- **Birliklar:** fletka, dona va kg bitta songa qo'shilmaydi.

Dizaynda yo'q: do'konlar, maxsus narx va qarz sahifalari, mahsulot va ombor formalari. "Hisobotlar" va "Sozlamalar" faqat menyuda bor.

## Kirish (auth)

- **Ega:** Google orqali kiradi (Supabase Google OAuth).
- **Kuryer:** Ega "Kuryerlar" sahifasida "Kuryer qo'shish" tugmasi bilan akkaunt ochadi. Kuryer **kuryer ID (`users.login_id`) va parol** bilan kiradi. `login_id` kichik lotin harfi yoki raqam bilan boshlanadi, 3-32 belgi, ichida `-` va `_` mumkin. U `users.id` (UUID) emas.
- Parol faqat Supabase Auth'da saqlanadi, `public.users` ga yozilmaydi.
- Google orqali kirgan odam avtomatik Ega bo'lmaydi. `users` da faol profili bo'lmagan akkaunt biznes ma'lumotlarini ko'rmaydi. Rolni kirish usuliga yoki Auth `user_metadata` ga qarab emas, faqat `users.role` dan aniqlash kerak.

### Kuryer yaratish

Edge Function: `supabase/functions/create-courier/index.ts`. Supabase'ga joylangan (foydalanuvchi xabari, 2026-11-30). Kod o'zgarsa, foydalanuvchi uni `--no-verify-jwt` bilan qayta joylashi kerak. 10- va 11-bosqichga bog'liq. Secret kalit kerakligi uchun bu ish frontendda bajarilmaydi, `signUp` ham ishlatilmaydi.

1. Funksiya tokenni tekshiradi va yuboruvchi faol `owner` ekanini bazadan aniqlaydi. Shu sabab platformaning "Verify JWT" tekshiruvi o'chiq (`supabase/config.toml`). Funksiya ichidagi tekshiruvlarni olib tashlash mumkin emas.
2. Ism, telefon (`+998` va 9 ta raqam) va parolni (kamida 8 belgi, 72 baytgacha) tekshiradi.
3. `next_courier_login_id()` avtomatik ID beradi: `k001`, `k002`, ... `k999`, `k1000`. Yaratish xato bersa, raqam o'tkazib yuboriladi, bu normal holat. ID qo'lda kiritilmaydi va tahrirlanmaydi: UI'da faqat o'qiladi va undan nusxa olinadi (`CopyField`).
4. `login_id@courier.invalid` emaili va `email_confirm: true` bilan Auth akkaunti ochiladi. Domen `create-courier/index.ts` va `src/lib/courierLogin.ts` da **bir xil** bo'lishi shart. Akkauntlar ochilgach uni o'zgartirish mavjud kuryerlarning kirishini buzadi. Foydalanuvchi xabariga ko'ra, kuryer yaratish va kirish shu domen bilan ishlaydi. **Domen endi o'zgartirilmaydi.**
5. `public.users` ga profil yoziladi. Rol doim `courier`, so'rovdan olinmaydi. Yozilmasa, Auth akkaunti o'chiriladi.

Frontend funksiyani `src/lib/createCourier.ts` orqali chaqiradi. Tarmoq xatosida kuryer yaratilgan bo'lishi mumkin, shuning uchun har bir urinishdan keyin ro'yxat yangilanadi. Parol faqat yaratish paytida ko'rinadi.

**Hali yo'q:** Ega kuryer parolini almashtiradigan Edge Function. Email orqali tiklash kuryerlar uchun ishlamaydi.

### Egani birinchi marta sozlash

10-bosqich qo'llangach, tartib muhim:

1. Supabase'da Google provider va redirect URL'lar sozlanadi, Ega Google orqali bir marta kiradi. Hali profili bo'lmagani uchun ma'lumot ko'rmaydi.
2. Authentication sozlamalarida yangi foydalanuvchilarning mustaqil ro'yxatdan o'tishi o'chiriladi. Email provider yoqilgan qoladi (kuryerlar parol bilan kiradi). `auth.admin.createUser` ishlashda davom etadi.
3. Authentication > Users bo'limida Ega akkauntining yagona provideri **Google** ekani tekshiriladi va uning UUID'si olinadi. Email provideri ham bo'lsa, davom etilmaydi: uni boshqa odam parol bilan ochgan bo'lishi mumkin.
4. SQL Editor'da bir marta bajariladi (qiymatlar almashtiriladi):

```sql
INSERT INTO public.users (auth_user_id, full_name, phone, role)
VALUES ('EGA_AUTH_UUID', 'Ega ismi', '+998XXXXXXXXX', 'owner');
```

## 10- va 11-bosqich holati

**2026-11-30:** 11-bosqich va tekshiruv ko'rsatmalaridan keyin foydalanuvchi "hammasi tayyor" dedi. Shunga ko'ra **10- va 11-bosqich qo'llangan deb hisoblanadi**, lekin tekshiruv natijasi (raqamlar) yuborilmagan. Keyin Egani sozlash ko'rsatmalaridan so'ng foydalanuvchi **"men kirdim"** dedi (Google orqali Ega sifatida kirgan deb tushunilgan, "Sozlamalar" ochilgani alohida aytilmagan). Edge Function'ni joylash va kuryerni sinashdan keyin **"hammasi ishladi"** dedi.

Tekshiruvda kutiladigan natija: 11-bosqichdan keyin `public` da 24 ta policy va RLS yoqilgan 12 ta jadval (10-bosqichdan keyin 23 va 11).

- Ustun, jadval yoki RPC topilmasa yoki kutilmagan bo'sh natija chiqsa, avval shu raqamlar tekshiriladi.
- Yechim sifatida RLS **o'chirilmaydi** va hammaga ochiq `USING (true)` policy yozilmaydi.

`schema.sql` da faqat 1-9-bosqich bor. To'liq sxema: `schema.sql` + `10_bosqich.sql` + `11_bosqich.sql`.

Xatolarni ajratish: `permission denied for table` grant yetishmasligini, `new row violates row-level security policy` esa policy to'sganini bildiradi. Ikkalasining kodi ham `42501`. Ustunlarga grant alohida berilgan, shuning uchun **ruxsat etilmagan bitta ustunni yuborish butun `insert`/`update` ni rad ettiradi**.

### Ruxsatlar (10- va 11-bosqichdan keyin)

`anon` hech bir jadvalga kira olmaydi. Quyidagilar faqat faol foydalanuvchilar uchun, nofaol foydalanuvchi faqat o'z profilini o'qiy oladi. Kuryer bloklansa (`is_active = false`), bazaga kirishi darhol to'xtaydi.

| Jadval | Ega | Kuryer |
|---|---|---|
| `users` | Hammani ko'radi; kuryerlarning `full_name`, `phone`, `is_active` ustunlarini o'zgartiradi | Faqat o'zini ko'radi |
| `products` | Ko'radi, qo'shadi, o'zgartiradi | Ko'radi |
| `store_prices` | Ko'radi, qo'shadi, o'zgartiradi, o'chiradi | Ko'radi |
| `stores` | Ko'radi, qo'shadi, o'zgartiradi (`total_debt` dan tashqari) | **Hammasini** ko'radi, yangisini qo'shadi |
| `warehouse_logs` | Ko'radi, qo'shadi | O'ziga tegishlisini ko'radi |
| `orders`, `order_items` | Hammasini ko'radi | O'zinikini ko'radi; `create_order` |
| `debt_payments` | Hammasini ko'radi; `record_debt_payment` | O'zinikini ko'radi; `record_debt_payment` |
| `egg_exchanges` | Hammasini ko'radi | O'zinikini ko'radi va qo'shadi |
| `courier_locations` | Hammasini ko'radi | O'zinikini ko'radi; faqat smenada qo'shadi |
| `store_visits` | Hammasini ko'radi | O'zinikini ko'radi va qo'shadi |
| `store_opening_debts` | Ko'radi; `set_opening_debt` | Ko'rmaydi (do'konning `total_debt` qiymatini ko'radi) |

- Kuryer savdo, to'lov va boshqa yozuvlardan faqat o'zinikini ko'rishi **xavfsiz standart sifatida tanlangan**, foydalanuvchi faqat do'konlar haqida javob bergan. Savdo va to'lovni tahrirlash/o'chirish huquqi hech kimga berilmagan.
- `warehouse_logs` da `created_by` ga Eganing `users.id` si yoziladi. `in` da `courier_id` bo'lmaydi, qolgan turlarda majburiy.
- `total_debt`, `role`, `login_id`, `is_on_shift`, `recorded_at`, `checked_in_at`, `distance_meters` va `is_verified` frontenddan to'g'ridan-to'g'ri yozilmaydi. Check-in masofasi hali hisoblanmaydi: `is_verified` doim `false` bo'lib qoladi.

### Sxemani o'zgartirish

- `schema.sql`, `10_bosqich.sql` va `11_bosqich.sql` ni bazada **qayta ishga tushirish mumkin emas**: mavjud obyektlarda xato beradi. 10- va 11-bosqichning har biri bitta tranzaksiya: xato bo'lsa, o'sha fayldan hech narsa qo'llanmaydi.
- Har bir yangi o'zgarish alohida SQL fayl bo'ladi (`12_bosqich.sql` va h.k.). U bazada qo'llangani tasdiqlangach, `schema.sql` va shu fayl yangilanadi.
- Jonli bazaga SQL faqat foydalanuvchi ruxsati bilan qo'llanadi.
- Yangi jadval uchun RLS, policy va `GRANT` birga yoziladi. `private` sxemasi Data API'ning "Exposed schemas" ro'yxatiga qo'shilmaydi.

## 12-bosqich

Qo'llangan deb hisoblanadi (foydalanuvchi xabari, 2026-11-30). Jadval yoki RPC topilmasa, avval quyidagi raqamlar tekshiriladi. Ushbu bo'lim 12-bosqichdan keyingi holatni yozadi va fayldagi boshqa joylarga zid bo'lsa, shu bo'lim ustun. Kutiladigan natija: `public` da 24 ta policy va RLS yoqilgan 13 ta jadval. Faylni qayta ishga tushirish mumkin emas.

- **`products.min_stock`:** 13-bosqichda olib tashlanadi.
- **`warehouse_docs`:** `request_id`, `doc_number` (unique), `type` (`in`, `out`, `return`), `courier_id?`, `created_by`, `customer_name?` (faqat `out` da), `note?`, `created_at`. Ega hammasini, kuryer o'zinikini ko'radi. Ularni to'g'ridan-to'g'ri yozib bo'lmaydi.
- **`warehouse_logs.doc_id?`:** chekka bog'lanadi, eski yozuvlarda `NULL`. **Jurnalga to'g'ridan-to'g'ri `insert` yopiladi**, hamma harakat `create_warehouse_doc` orqali yoziladi.
- **`create_warehouse_doc(p_request_id, p_type, p_items, p_courier_id, p_customer_name, p_note)`** (faqat Ega) `{ id, doc_number }` qaytaradi. `p_items`: `[{ product_id, quantity, broken }]`. `broken: true` faqat `return` da, miqdor butun donada, kg'dagi mahsulotda mumkin emas. Bitta mahsulotning yaroqli va singan qaytishi ikki qator bo'ladi. `p_request_id` qayta urinishda o'zgarmaydi.
- Ombordagidan ko'p chiqim yozilmaydi (Claude tanlagan qoida). Bloklangan kuryerga yoki nofaol mahsulotdan chiqim qilinmaydi, lekin qaytarib olish mumkin. Qaytish kuryerdagi miqdor bilan solishtirilmaydi.
- **`get_warehouse_stock()`** (faqat Ega): har bir mahsulot uchun `product_id`, `stock`, `out_today`, `returned_good_today`. "Bugun" Toshkent vaqti bo'yicha. Qoldiq frontendda jurnal qatorlaridan hisoblanmaydi.
- **Xato kodlari:** `NOT_ALLOWED`, `REQUEST_ID_REQUIRED`, `INVALID_TYPE`, `INVALID_COURIER`, `INVALID_CUSTOMER`, `INVALID_NOTE`, `INVALID_ITEMS`, `DUPLICATE_PRODUCT`, `PRODUCT_NOT_FOUND`, `INSUFFICIENT_STOCK`.

## 13-bosqich

`supabase/13_bosqich.sql`. **Jonli bazada qo'llangan** (2026-12-02). Birinchi urinishda ikkita "SINOV" mahsuloti birligi har xil bo'lgani uchun fayl to'xtagan, foydalanuvchi birining nomini o'zgartirgan. Tekshiruv natijasi `true, true, true, 24` deb tasdiqlangan. Frontend (kirim sahifasi) shunga bog'liq. Kutiladigan natija o'zgarmaydi: 24 ta policy, RLS yoqilgan 13 ta jadval. Bu faylni **qayta ishga tushirish xavfsiz** (`OR REPLACE`, `IF EXISTS`). Supabase SQL Editor'da `CREATE TEMP TABLE ... ON COMMIT DROP` keyingi buyruqqa yetib bormadi (`42P01`), shuning uchun yordamchi jadval `private` da yaratilib, oxirida o'chiriladi. Keyingi SQL fayllarda ham TEMP jadval ishlatilmasin.

Sabab: foydalanuvchi bir xil nomli mahsulotni ikki marta qo'shganda ikkita mahsulot paydo bo'ldi. Talab: nomi bir xil bo'lsa, bitta mahsulot, miqdorlar qo'shiladi ("Tuxum 100" + "Tuxum 200" = "Tuxum 300"), nomi boshqa bo'lsa, alohida.

- **Nom:** trigger (`private.normalize_product_name`) ortiqcha bo'sh joyni olib tashlaydi. `uq_products_name` unique indeks `lower(name)` bo'yicha: katta-kichik harf farq qilmaydi. Takroriy nom `23505` beradi. Frontend `productKey()` bilan bir xil qoidani qo'llaydi.
- **Mavjud takrorlar** eng eski mahsulotga birlashtiriladi: jurnal, savdo, almashtirish yozuvlari va maxsus narxlar o'tkaziladi. Birligi yoki fletkadagi soni boshqacha takror bo'lsa, fayl xato bilan to'xtaydi va nomlarni ko'rsatadi.
- **`create_stock_in(p_request_id, p_items, p_note)`** (faqat Ega): `p_items`: `[{ name, quantity }]`, yangi mahsulot uchun `unit`, `items_per_unit`, `default_price` ham. Nom bo'yicha topadi yoki yaratadi, nofaol mahsulotni faollashtiradi, keyin `create_warehouse_doc(..., 'in', ...)` ni chaqiradi. Mavjud mahsulotning narxi o'zgarmaydi. Yangi xato kodlari: `INVALID_NAME`, `INVALID_UNIT`, `INVALID_ITEMS_PER_UNIT`, `INVALID_PRICE`, `UNIT_MISMATCH`.
- `products.min_stock` va "Kam"/"Kritik" holatlari olib tashlangan (foydalanuvchi qarori, 2026-12-02).
- PGlite'da 12-bosqich ustidan, takrorli ma'lumot bilan sinalgan (133 ta sinov).

## 14-bosqich

`supabase/14_bosqich.sql` (2026-12-02 yozilgan). **Jonli bazada qo'llangan** (2026-12-03): birinchi tekshiruvda ikki ustun nomi bir xil bo'lgani uchun ikkita true ko'ringan, nomlangan so'rovdan keyin foydalanuvchi "tayyor" dedi, natija raqamlari yuborilmagan. Qayta ishga tushirish xavfsiz. Jadval va policy o'zgarmaydi (24 ta policy, RLS yoqilgan 13 ta jadval).

- **`private.courier_available(courier_id, product_id)`:** kuryerdagi yaroqli tovar, fletka mahsulotida **donada**, boshqalarida mahsulot birligida. Formula "Qoldiq hisobi" va `fetchCarStock` bilan bir xil (vaqt tartibi: bir vaqtda bo'lsa avval almashtirish, keyin `return_broken`). Ikkalasini birga o'zgartirish kerak.
- **`create_order`** (`OR REPLACE`, 10-bosqichdagi bilan bir xil + tekshiruv): takroriy so'rovdan keyin, `DUPLICATE_PRODUCT` tekshiruvidan so'ng kuryer qulflanadi (`private.lock_courier_stock`, advisory lock) va biror mahsulot mashinadagidan ko'p bo'lsa `INSUFFICIENT_STOCK`. Takroriy so'rov qoldiqdan qat'i nazar avvalgi ID'ni qaytaradi.
- **`trg_egg_exchanges_stock`** (BEFORE INSERT): `replaced_good_qty` mashinadagi donadan ko'p bo'lsa `INSUFFICIENT_STOCK`. Shu `request_id` li yozuv bo'lsa, tekshirmaydi (takroriy so'rov avvalgidek `23505` beradi).
- PGlite'da 13-bosqich ustidan sinalgan (30 ta tekshiruv), kuryer sahifalari ham 14-bosqich bilan qayta sinalgan (68 ta).

## 15-bosqich

`supabase/15_bosqich.sql` (2026-12-03). Qayta ishga tushirish xavfsiz. Hisobotlar sahifasi (`/reports`, `src/pages/reports/`, `src/lib/reports.ts`) shunga bog'liq: qo'llanmaguncha sahifa xato beradi.

- **`courier_shifts`** (yangi jadval, RLS: kuryer o'zinikini, Ega hammasini ko'radi; yozish faqat `set_shift` orqali). Bir kuryerda bitta ochiq smena (partial unique index). Qo'llash paytida smenada turganlarga ochiq smena ochiladi. 25 ta policy, RLS yoqilgan 14 ta jadval.
- **`set_shift`** (`OR REPLACE`): avvalgidek + jurnal (boshlash: ochiq smena bo'lmasa yangi qator; tugatish: ochiqlarini yopadi).
- **`monthly_report(p_months)`** (faqat Ega, 1–36): oylar bo'yicha sotuv, tushum (sotuvda + qarz to'lovi, usul bo'yicha), qarzga yozilgan/to'langan, yangi do'konlar, mahsulotlar (kirim, kuryerlarga, sotildi, qaytdi, singan, almashtirish) va kim qancha sotgan/pul olgan (Ega olgan qarz to'lovlari ham).
- **`courier_activity(p_from, p_to)`** (faqat Ega, ≤400 kun): har bir kuryerning ish kunlari. **Ishga chiqqan kun** = smena boshlagan YOKI sotuv, qarz to'lovi, almashtirish YOKI ombor cheki (out/return). "Ishga chiqmagan" kunlar frontendda: birinchi ish kunidan bugungacha (bugun hisoblanmaydi), nofaol kuryerda oxirgi ish kunigacha. Dam olish kunlari hali yo'q.
- Kun va oy chegarasi Toshkent vaqti (`private.tk_day`, `private.tk_start`). Smena boshlangan kunga yoziladi.
- PGlite'da sinalgan (27 ta tekshiruv), sahifa brauzerda sinalgan (16 ta).

## 16-bosqich

`supabase/16_bosqich.sql` (2026-12-03, foydalanuvchi tanlagan g'oyalar: 1, 2, 3, 7). Qayta ishga tushirish xavfsiz. Hisobotlar sahifasidagi "Kassa" va "Qarzdorlar" bo'limlari, dam olish kunlari shunga bog'liq. Kuryer bosh sahifasidagi "Qo'limdagi naqd" `my_cash` xato bersa ko'rinmaydi (sahifa ishlayveradi).

- **`users.days_off`** (SMALLINT[], 0 = dushanba ... 6 = yakshanba, ko'pi bilan 6 ta). Ega o'zgartiradi (`GRANT UPDATE (days_off)`, policy faqat kuryer qatorlari). Hisobotda ishga chiqmagan dam olish kuni "dam olish" (qizil emas). Tarix saqlanmaydi: o'tgan oylar ham hozirgi belgilanish bo'yicha ko'rsatiladi. `courier_activity` `days_off` ni ham qaytaradi.
- **Kassa:** `cash_handovers` (RLS: kuryer o'zinikini, Ega hammasini; yozish faqat RPC). Qo'ldagi naqd = `orders.paid_amount` (cash) + `debt_payments` (cash, shu kuryer qabul qilgan) − topshirilgan (`private.courier_cash`). Karta va o'tkazma kassaga kirmaydi. `record_cash_handover(request_id, courier_id, amount, note)` — faqat Ega, idempotent, qo'ldagidan ko'p bo'lsa `AMOUNT_EXCEEDS_CASH`. `my_cash()` — kuryer uchun. `cash_report(from, to)` — Ega uchun kunlar bo'yicha.
- **Qarzdorlar:** `debtors_report()` (faqat Ega). Qoldiq `stores.total_debt` dan; to'lovlar eng eski qarzni yopadi deb hisoblanadi (FIFO), qolgan qarz eng yangi qarz yozuvlari (`orders.debt_amount`, `store_opening_debts`). Yozuvlardan ortiq qarz eng eski deb olinadi. Guruhlar: 0–30, 31–60, 61–90, 90+ kun.
- **Excel:** `src/lib/xlsx.ts` — o'zimizning .xlsx yozuvchi (siqilmagan ZIP, tashqi kutubxona yo'q). Har bir hisobot bo'limida "Excel'ga yuklab olish". openpyxl bilan tekshirilgan.
- Sahifa fayllari: `src/pages/reports/` (`ReportsPage` — bo'limlar `?tab=couriers|cash|debtors`, `MonthlyTab`, `ActivityTab`, `CashTab`, `DebtorsTab`, `ui.tsx`, `reportUtils.ts`).
- 26 ta policy, RLS yoqilgan 15 ta jadval. PGlite'da sinalgan (28 ta tekshiruv), hisobotlar sahifasi brauzerda (30 ta), kuryer sahifalari 15–16-bosqich bilan qayta sinalgan (68 ta).

## Ma'lumotlar bazasi (11 jadval, 11-bosqichdan keyin 12)

Barcha `id` lar `UUID` va bazada yaratiladi. `?` ustun `NULL` bo'lishi mumkinligini, **[10]** va **[11]** esa ustun yoki jadval shu bosqichda qo'shilishini bildiradi. Jadvalda `id` va `created_at`/`updated_at` ko'rsatilmagan.

| Jadval | Vazifasi | Ustunlar |
|---|---|---|
| `users` | Foydalanuvchilar, roli va smena holati | `auth_user_id?` (unique), `login_id?` (unique) **[10]**, `full_name`, `phone` (unique), `role`, `is_on_shift`, `is_active` |
| `products` | Katalog va standart narx | `name`, `unit`, `items_per_unit` (butun, > 0), `default_price`, `is_active` |
| `stores` | Do'konlar, GPS nuqtasi, umumiy qarz | `name`, `owner_name?`, `phone?`, `address?`, `lat?`, `lng?`, `total_debt`, `is_active` |
| `store_prices` | Do'kon + mahsulot uchun maxsus narx | `store_id`, `product_id`, `custom_price`; unique (`store_id`, `product_id`) |
| `warehouse_logs` | Ombor kirim-chiqimi | `product_id`, `courier_id?`, `created_by?`, `type`, `quantity` (> 0), `note?` |
| `orders` | Do'konga savdo/chek | `store_id`, `courier_id`, `payment_status`, `payment_method?` **[10]**, `total_amount`, `paid_amount`, `debt_amount`, `request_id?` (unique) **[10]**, `note?` |
| `order_items` | Chek tarkibi | `order_id`, `product_id`, `quantity` (> 0), `unit_price`, `line_total` |
| `debt_payments` | Eski nasiya qarzini keyin uzish | `store_id`, `courier_id?` (pulni qabul qilgan foydalanuvchi, Ega ham bo'lishi mumkin), `amount` (> 0), `payment_method`, `request_id?` (unique) **[10]**, `note?` |
| `egg_exchanges` | Singan tuxumni almashtirish (donada) | `store_id`, `courier_id`, `product_id`, `returned_broken_qty`, `replaced_good_qty`, `request_id?` (unique) **[10]**, `note?` |
| `courier_locations` | Kuryerning GPS izi | `courier_id`, `lat`, `lng`, `speed?`, `recorded_at` |
| `store_visits` | Do'konga check-in | `courier_id`, `store_id`, `check_in_lat`, `check_in_lng`, `distance_meters?`, `is_verified` (default `false`), `checked_in_at` |
| `store_opening_debts` **[11]** | Do'konning tizimdan oldingi qarzi, har do'konga bitta yozuv | `store_id` (primary key, alohida `id` yo'q), `amount` (>= 0), `note?`, `updated_by?` |

- **Vaqt:** `created_at` `order_items`, `courier_locations` va `store_visits` da yo'q. `updated_at` faqat `users`, `products`, `stores`, `store_prices` va `store_opening_debts` da bor va trigger bilan yangilanadi, frontenddan yuborilmaydi.
- **Sonlar:** pul `NUMERIC(14,2)`, miqdor `NUMERIC(12,2)`. Narx, savdo summalari va almashtirish miqdorlari manfiy bo'lmaydi. `stores.total_debt` da bunday cheklov yo'q, lekin `record_debt_payment` qarzdan ortiq to'lovni rad etadi.

Ruxsat etilgan qiymatlar (`CHECK`):

```ts
type UserRole = 'owner' | 'courier';
type ProductUnit = 'fletka' | 'dona' | 'kg';
type WarehouseLogType = 'in' | 'out_to_courier' | 'return_good' | 'return_broken';
type PaymentStatus = 'paid' | 'partial' | 'credit';
type PaymentMethod = 'cash' | 'card' | 'transfer'; // debt_payments, 10-bosqichdan keyin orders ham
```

### Sxemaning muhim xususiyatlari

- **`users.id` bilan `auth.uid()` boshqa-boshqa.** Auth foydalanuvchisi `users.auth_user_id` orqali topiladi. Barcha `courier_id` va `created_by` ustunlariga **`users.id`** yoziladi, `session.user.id` emas. `auth_user_id` da `auth.users` ga foreign key yo'q.
- **Fletka:** 10-bosqichdan keyin `unit = 'fletka'` bo'lsa, `items_per_unit > 1` shart (masalan, 30, aniq qiymatni Ega kiritadi). Formada bu maydon majburiy bo'ladi. Eski noto'g'ri qator tuzatilmaguncha uni tahrirlab bo'lmaydi.
- `unit` yoki `items_per_unit` ni tarixi bor mahsulotda o'zgartirish eski miqdorlar ma'nosini buzadi. Yangi mahsulot ochib, eskisini nofaol qilish afzal.
- **Qoldiq jadvali yo'q.** Ombor va kuryer qoldig'i harakatlardan hisoblanadi ("Qoldiq hisobi" bo'limi).
- **O'chirish o'rniga `is_active = false`** ishlatiladi (`users`, `products`, `stores`). Foreign key'lar yozuvga qarab o'chirishni to'sadi (`RESTRICT`) yoki tarixni yo'qotadi (`CASCADE`, `SET NULL`).
- **Savdoni bekor qilish** uchun status yoki jarayon yo'q.
- **Realtime** faqat `courier_locations` uchun yoqilgan.

### Kim, qachon, qanday murojaat qiladi

10- va 11-bosqich qo'llangandan keyingi holat:

| Hodisa | Amal |
|---|---|
| Ega kuryer qo'shadi | Edge Function `create-courier` |
| Ega do'konning eski qarzini kiritadi yoki tuzatadi | RPC `set_opening_debt` |
| Kuryer smenani boshlaydi/tugatadi | RPC `set_shift` |
| Ega xodimlarni ko'radi/bloklaydi | `users` select; update: `is_active` |
| Ega mahsulot qo'shadi; katalog va standart narxlar olinadi | `products` insert; select |
| Do'kon tanlanadi; Ega yoki kuryer yangi do'kon qo'shadi | `stores` select; insert |
| Savdoda narx ko'rsatiladi | `products.default_price` (2026-12-03 dan `store_prices` o'qilmaydi), kuryer o'zgartiradi |
| Ega kirim-chiqim kiritadi; qoldiq hisoblanadi | `warehouse_logs` insert; select |
| Kuryer savdoni yakunlaydi | RPC `create_order` |
| Sotuv tarixi, oylik hisobot, chek | `orders` select, tarkibi uchun `order_items` join |
| Do'kondan eski qarz yig'iladi | RPC `record_debt_payment` |
| Singan tuxum almashtiriladi; chek va brak hisoboti | `egg_exchanges` insert; select |
| Smenadagi kuryer harakatlanadi; Ega xaritada kuzatadi | `courier_locations` insert; Realtime obuna |
| Kuryer do'kon yonida "Keldim" bosadi; Ega nazorat hisobotini ko'radi | `store_visits` insert; select |

PDF'da "Omborchi" tilga olingan, lekin bazada bunday rol yo'q. Hozir omborga faqat Ega yozadi.

## Biznes qoidalari

1. **Narx (2026-12-03 dan):** kuryer sotuvda narxni o'zi yozadi, boshida `products.default_price` turadi (17-bosqich, `unit_price`). Do'konga maxsus narx berish joyi Ega ilovasidan olib tashlangan; `store_prices` jadvali bazada qolgan, ilova uni o'qimaydi va yozmaydi. `create_order` faqat `unit_price` berilmaganda (eski ilova) `store_prices` ga qaraydi. Sotilgan narx `order_items.unit_price` da saqlanadi, eski cheklar joriy narx bilan qayta hisoblanmaydi.
2. **Birliklar:** asosiy miqdor **fletkada**, almashtirish (`egg_exchanges`) **donada** va butun sonda. **Omborga qaytgan singan tuxum (`return_broken`) ham donada** va butun sonda, 11-bosqichda buni baza tekshiradi. Savdo, omborning qolgan turlari (`in`, `out_to_courier`, `return_good`) va narx mahsulotning `unit` birligida deb olingan: tuxum uchun fletka, boshqa mahsulotlar uchun o'z birligi. Donani fletkaga `items_per_unit` orqali o'tkazish kerak, ikkalasi to'g'ridan-to'g'ri qo'shilmaydi. Almashtirish formasida faqat tuxum mahsulotlari ko'rsatiladi, baza buni tekshirmaydi.
3. **Savdoda to'lov:** naqd, karta, qisman to'lov va qarz bor. Bazada ular ikki ustunda saqlanadi: `payment_status` (qancha to'langani, `p_paid_amount` ga qarab server belgilaydi) va `payment_method` (pul qanday olingani):

   | Ekranda | `p_paid_amount` | `p_payment_method` | `payment_status` | Umumiy qarz |
   |---|---|---|---|---|
   | Naqd | jami summa | `cash` | `paid` | o'zgarmaydi |
   | Karta | jami summa | `card` | `paid` | o'zgarmaydi |
   | Qisman | 0 dan katta, jamidan kam | `cash` yoki `card` | `partial` | **qolgan qismi qo'shiladi** |
   | Qarz | 0 | `null` | `credit` | to'liq summa qo'shiladi |

   "Qisman" tanlanganda pul naqd yoki karta orqali olingani ham so'raladi. `p_payment_method` har doim aniq yuboriladi: berilmasa va pul olingan bo'lsa, `cash` yoziladi. Bitta savdoda faqat bitta usul saqlanadi, naqd va kartaga bo'lingan to'lov qo'llanmaydi. Baza `transfer` ni ham qabul qiladi, lekin foydalanuvchi uni aytmagan, savdo ekraniga qo'shilmaydi.
4. **Qarzni faqat RPC'lar o'zgartiradi:** `create_order` oshiradi, `record_debt_payment` kamaytiradi, `set_opening_debt` esa eski qarz farqiga o'zgartiradi. Bunga qo'shimcha trigger **yozilmaydi**, aks holda qarz ikki marta hisoblanadi. Frontend `total_debt` ni yozmaydi.
5. **Almashtirish do'kon qarziga ta'sir qilmaydi.** PDF'dagi eslatma o'rniga foydalanuvchining shu javobi amal qiladi.
6. **Qarz turlari farqlanadi:** savdo paytidagi to'lov `orders.paid_amount` ga, keyinroq uzilgan eski qarz `debt_payments` ga yoziladi. Bitta to'lov ikkala joyga yozilmaydi.
7. **`return_broken`** ga kuryerda singan tuxum ham, do'kondan almashtirib olingan singan tuxum ham kiradi.
8. **GPS faqat smena vaqtida** qabul qilinadi. 10-bosqichda buni RLS tekshiradi.
9. **Eski qarz** (tizimdan oldingi) faqat Ega tomonidan `set_opening_debt` bilan kiritiladi va umumiy qarzga qo'shiladi. Savdo yoki `debt_payments` sifatida yozilmaydi. Eski qarz allaqachon `total_debt` ga qo'lda yozilgan bo'lsa, uni yana kiritish qarzni **ikki marta** hisoblaydi. Birinchi kiritishdan oldin do'konning `total_debt` qiymati tekshiriladi.

### Qoldiq hisobi

Ombordagi yaroqli qoldiq formulasini foydalanuvchi tasdiqlagan (2026-11-30), u 12-bosqichda `get_warehouse_stock` da hisoblanadi. Kuryerdagi qoldiq kuryer ilovasida ("Mashinada") frontendda hisoblanadi (`fetchCarStock`), **foydalanuvchi tasdiqlagan (2026-12-02)**: yaroqli tovar = (`out_to_courier` − `return_good` − sotilgan) − almashtirib berilgan butun tuxum − mashinada singan tuxum. Omborga topshirilgan singan tuxum (`return_broken`) vaqt tartibida avval do'kondan olingan, hali topshirilmagan singanlar hisobidan olinadi, qolgani mashinada singan deb hisoblanadi. Mashinada singan, lekin topshirilmagan tuxum bilinmaydi. Kuryer o'z yozuvlarini 1000 talik sahifalar bilan o'qiydi.

- **Ombordagi yaroqli qoldiq** (mahsulot birligida) = `in` − `out_to_courier` + `return_good`. `return_broken` yaroqli qoldiqqa qo'shilmaydi.
- **Kuryerdagi barcha tuxum, yaroqli va singan** (donada) = (`out_to_courier` − `return_good` − sotilgan) × `items_per_unit` − `return_broken` + `returned_broken_qty` − `replaced_good_qty`. Qavs ichidagilar fletkada, qolganlari donada. **`return_broken` `items_per_unit` ga ko'paytirilmaydi.**
- Kuryerdagi tuxumning qanchasi yaroqli ekanini faqat barcha singan tuxum omborga topshirilgach aniq bilish mumkin. Shunda **kuryerning o'zida singan tuxum** (donada) = `return_broken` − `returned_broken_qty`, natija shu davrdagi barcha yozuvlar uchun hisoblanadi.
- 11-bosqichdan oldin yozilgan `return_broken` yozuvlari fletkada bo'lishi mumkin. Bunday yozuvlar bo'lsa, hisobdan oldin foydalanuvchi bilan tekshiriladi.

## So'rov namunalari

10-bosqich (eski qarz uchun 11-bosqich ham) qo'llangandan keyin ishlaydi. Har bir so'rovda `error` tekshiriladi.

### Savdo

```ts
// requestId: crypto.randomUUID()
const { data: orderId, error } = await supabase.rpc('create_order', {
  p_request_id: requestId,
  p_store_id: storeId,
  p_items: [{ product_id: productId, quantity: 10 }], // mahsulot birligida, tuxum uchun fletka
  p_expected_total: shownTotal, // ekranda ko'rsatilgan jami
  p_paid_amount: paidAmount,
  p_payment_method: 'cash', // 'cash' | 'card', to'liq qarzda null
});
```

- **`requestId` bitta savdo uchun bir marta yaratiladi** va javob kelmasa, qayta urinishda ham o'zgarmaydi. Har bosishda yangisi yaratilsa, savdo ikki marta yozilishi mumkin. Savdo ma'lumotlari ham o'zgartirilmasdan yuboriladi: takroriy so'rovda server yangi tarkibni tekshirmaydi, avvalgi savdoning ID'sini qaytaradi. `record_debt_payment` ham shunday ishlaydi.
- Bitta mahsulot `p_items` da faqat bir marta bo'ladi. Miqdor 0 dan katta, 100 000 dan oshmaydi va ko'pi bilan 2 xonali kasr bo'ladi.
- Har bir qator jami 2 xonagacha yaxlitlanib, keyin qo'shiladi. JavaScript'dagi kasr xatosi soxta `TOTAL_MISMATCH` berishi mumkin, shuning uchun pul tiyinda butun son bilan yoki decimal kutubxonada hisoblanadi.
- `TOTAL_MISMATCH` da narxlar qayta olinadi va kuryer yangi jamini tasdiqlaydi. Savdo avtomatik qayta yuborilmaydi.

### Eski qarzni to'lash va smena

```ts
const { data: paymentId, error } = await supabase.rpc('record_debt_payment', {
  p_request_id: requestId,
  p_store_id: storeId,
  p_amount: amount,
  p_payment_method: 'cash', // 'cash' | 'card' | 'transfer'
});
```

```ts
// PDF'dagi users.update({ is_on_shift }) endi ishlamaydi
const { error } = await supabase.rpc('set_shift', { p_on: true });
```

```ts
// Tizimdan oldingi qarz (faqat Ega)
const { data: newTotalDebt, error } = await supabase.rpc('set_opening_debt', {
  p_store_id: storeId,
  p_amount: openingDebt, // eski qarzning TO'LIQ summasi, qo'shimcha summa emas
  p_note: note,
});
```

Bir xil summani qayta yuborish qarzni yana oshirmaydi. Summa tuzatilganda `total_debt` faqat farqiga o'zgaradi. `p_note` yuborilmasa, avvalgi izoh o'chadi. Avvalgi summalar tarixi saqlanmaydi.

RPC xatolari `error.message` da kod bo'lib keladi, UI ularni o'zbekcha matnga aylantiradi:

- **Umumiy:** `NOT_ALLOWED`, `REQUEST_ID_REQUIRED`, `STORE_NOT_FOUND`, `INVALID_PAYMENT_METHOD`
- **Savdo:** `STORE_INACTIVE`, `INVALID_ITEMS`, `DUPLICATE_PRODUCT`, `PRODUCT_NOT_FOUND` (yo'q yoki nofaol), `TOTAL_MISMATCH`, `INVALID_PAID_AMOUNT`
- **Qarz:** `INVALID_AMOUNT`, `AMOUNT_EXCEEDS_DEBT`
- **Eski qarz:** `INVALID_AMOUNT`, `OPENING_DEBT_TOO_LOW` (yangi summa umumiy qarzni manfiy qiladi)
- **Smena:** `INVALID_SHIFT_VALUE`

PostgreSQL yoki tarmoqning boshqa xatolari ham kelishi mumkin, ular uchun umumiy xabar kerak.

### Singan tuxumni almashtirish

```ts
const { error } = await supabase
  .from('egg_exchanges')
  .insert({
    request_id: requestId, // qayta urinishda o'zgarmaydi
    store_id: storeId,
    courier_id: profile.id, // users.id
    product_id: productId,
    returned_broken_qty: 12, // dona, butun son
    replaced_good_qty: 12,
    note: '12 dona singan tuxum almashtirildi',
  });
```

Qayta urinishda `23505` xatosi kelsa, shu `request_id` li yozuv borligi `select` bilan tekshiriladi. Yozuv topilsa, almashtirish avvalroq saqlangan bo'ladi.

### Narx va profil

```ts
// Maxsus narx. Yozuv bo'lmasligi mumkin, shuning uchun .single() emas, .maybeSingle()
const { data, error } = await supabase
  .from('store_prices')
  .select('custom_price, products(name, unit)')
  .eq('store_id', selectedStoreId)
  .eq('product_id', selectedProductId)
  .maybeSingle();
```

Yozuv topilmasa, `data` `null` bo'ladi va `products` join'i ham kelmaydi. Standart narx uchun `products` dan `default_price` alohida olinadi. `error` bo'lsa, standart narxga o'tilmaydi. Narx `0` ham qiymat, shuning uchun `||` emas, `??` ishlatiladi. Bu narx faqat ekran uchun, yakuniy narxni `create_order` aniqlaydi.

```ts
// Maxsus narxni qo'shish yoki yangilash (faqat Ega)
const { error } = await supabase
  .from('store_prices')
  .upsert(
    { store_id: storeId, product_id: productId, custom_price: price },
    { onConflict: 'store_id,product_id' },
  );
```

```ts
// Joriy foydalanuvchi profili. authUserId: Supabase Auth'dagi user.id
const { data: profile, error } = await supabase
  .from('users')
  .select('id, login_id, full_name, phone, role, is_on_shift, is_active')
  .eq('auth_user_id', authUserId)
  .maybeSingle();
```

Profil topilmasa yoki `is_active = false` bo'lsa, ilovaga kiritilmaydi. Ega hamma profilni ko'rgani uchun `auth_user_id` filtri tashlab ketilmaydi.

### Ombor jurnali

```ts
// warehouse_logs da users ga ikkita FK bor, shuning uchun oddiy users(...) noaniqlik xatosini beradi
const { data, error } = await supabase
  .from('warehouse_logs')
  .select(`
    id, type, quantity, created_at,
    products(name, unit),
    courier:users!warehouse_logs_courier_id_fkey(full_name),
    creator:users!warehouse_logs_created_by_fkey(full_name)
  `);
```

Kuryer boshqalarning profilini ko'rmaydi, shuning uchun unda `creator` `null` bo'ladi.

`update` ga hech qaysi qator mos kelmasa yoki RLS uni yashirsa, xato chiqmasligi mumkin. Natija muhim bo'lsa, `.select('id').single()` qo'shiladi.

## Amalga oshirish bo'yicha tavsiyalar

- **Himoya bazada.** Sahifa yoki tugmani yashirish faqat qulaylik uchun, ruxsatni RLS, grant va RPC ta'minlaydi.
- **Yangi `SECURITY DEFINER` funksiya:** ichida foydalanuvchi va roli tekshiriladi, `search_path = ''` beriladi, obyektlar sxema nomi bilan yoziladi. `EXECUTE` huquqi `PUBLIC` va `anon` dan olinib, faqat kerakli rolga beriladi.
- **`users` policy'lari** rolni `private.has_role()` orqali tekshiradi. Policy ichidan `users` ga to'g'ridan-to'g'ri so'rov cheksiz rekursiya berishi mumkin. Kuryerga `users` uchun `UPDATE` policy qo'shilmaydi, aks holda u `is_active` kabi ustunlarni ham o'zgartira oladi.
- **Check-in:** ruxsat etilgan masofa aniq bo'lgach, `distance_meters` va `is_verified` serverda hisoblanadi. Bu qurilma yuborgan soxta GPS'dan to'liq himoya qilmaydi. `stores.lat/lng` `NULL` bo'lsa, masofani hisoblab bo'lmaydi.
- **Kalitlar:** frontendda faqat ommaviy (anon/publishable) kalit ishlatiladi. `service_role`/secret kalit faqat Edge Function'da saqlanadi, frontend kodiga yoki `VITE_` o'zgaruvchisiga qo'yilmaydi.
- **Realtime:** komponent unmount bo'lganda kanal o'chiriladi (`supabase.removeChannel`). Realtime eski yozuvlarni yubormaydi, oxirgi joylashuvlar alohida `select` bilan olinadi.
- **Tiplar:** imkon bo'lsa, Supabase sxemasidan generatsiya qilinadi. `CHECK` li `TEXT` ustunlar generatsiyada oddiy `string` bo'ladi, ular uchun yuqoridagi union tiplar ishlatiladi.

## Noma'lum: taxmin qilinmasin

Kod shularga bog'liq bo'lsa, foydalanuvchidan so'rash kerak:

- Bitta savdoda naqd va karta birga ishlatiladimi (hozir saqlab bo'lmaydi).
- Kuryer boshqa kuryerlarning savdo va to'lovlarini ko'rishi kerakmi (hozir yo'q).
- Singan va almashtirilgan miqdor har doim teng bo'lishi shartmi.
- Savdo, to'lov yoki almashtirishni tahrirlash/bekor qilish mumkinmi, kim qila oladi.
- Savdo uchun kuryer smenada bo'lishi yoki avval check-in qilishi shartmi (hozir talab qilinmaydi).
- Check-in uchun ruxsat etilgan masofa.
- GPS yozish oralig'i, GPS tarixi qancha saqlanishi va xarita kutubxonasi.
- Omborchi uchun alohida rol kerakmi.
