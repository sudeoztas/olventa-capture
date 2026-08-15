# Lead Collector

M1–M7 tamamlandı: schema + RLS, dashboard/widget uçları, sitelere gömülebilen embed snippet'i,
randevu alma akışı, sektöre göre self-servis form şablonları, ve lead'leri dönüşüm olasılığına
göre skorlayan bir Python ML pipeline'ı.

Her milestone'un ne yaptığını, neden öyle tasarlandığını ve adım adım nasıl doğrulanacağını
ayrı ayrı okumak için: **[docs/milestones/](docs/milestones/M7_dokumantasyon.md)**.

## Yapı

- `/widget` — React (Vite) embeddable form widget. Ziyaretçi ya bir mesaj bırakır ya da işletmenin tanımladığı uygun bir saatten randevu alır; her ikisi de Supabase'e (`leads`, `appointments`) publishable key ile doğrudan yazılır. `localhost:5174`'te bağımsız çalışır, aynı build iframe içine de gömülebilir.
- `/dashboard` — React (Vite) işletme sahibi paneli. Supabase Auth (email/password) ile giriş yapar, kendi `business_id`'sine ait lead'leri, randevuları görür ve widget'ı için randevu uygunluk saatleri tanımlar.
- `/embed` — İki örnek sayfa (`example.html`, `test-site.html`), gerçek bir müşteri sitesine
  gömme senaryosunu gösteriyor. Vanilla JS snippet'in kendisi (`embed.js`) artık
  `widget/public/embed.js`'de yaşıyor — Vite `public/`'i olduğu gibi servis ettiği için widget
  uygulamasıyla aynı adresten (dev'de `localhost:5174`, prod'da widget'ın Vercel adresi)
  gelir, ayrı bir hosting gerekmez. Widget'ı iframe olarak sayfaya enjekte eder, widget'tan
  gelen `postMessage` ile iframe yüksekliğini içeriğe göre otomatik ayarlar. Detay:
  [docs/GOMME_REHBERI.md](docs/GOMME_REHBERI.md).
- `/ml` — Python tabanlı lead skorlama pipeline'ı (M6): `leads.score`'u dönüşüm olasılığına göre
  doldurur. Detay: [ml/README.md](ml/README.md).
- `/docs` — [docs/milestones/](docs/milestones/M7_dokumantasyon.md)'da her milestone için ayrı,
  adım adım dokümantasyon (M1-M6); üst seviyede gömme rehberi, yeni sektör şablonu ekleme
  rehberi, ve proje sonuç raporu (M7).
- `/supabase` — Supabase CLI migration dosyaları (schema + RLS).

## Embed'i test etme

```bash
cd widget && npm install && npm run dev   # http://localhost:5174
```

`/embed/test-site.html`'i doğrudan `file://` ile aç (script etiketi artık `embed.js`'i
`http://localhost:5174/embed.js`'den mutlak adresle çektiği için ayrı bir dosya sunucusuna gerek
yok — widget dev server'ının ayakta olması yeterli). Sayfa, sıradan bir kuaför salonu web sitesi
gibi görünür ve `embed.js` ile gömülü widget'ı "İletişim" bölümünde gösterir. Form içeriği
(hata/başarı durumları dahil) değiştikçe iframe boyu otomatik ayarlanır.

## Supabase migration'larını uygulama

CLI kuruluysa:

```bash
supabase link --project-ref hketqhhymzhachahpiuc
supabase db push
```

CLI yoksa `supabase/migrations/*.sql` dosyalarını sırasıyla Supabase Dashboard → SQL Editor'de çalıştırabilirsin.

M4 için eklenen migration'lar:

- `supabase/migrations/20260812120000_availability_and_booking.sql` — `availability_slots`
  tablosu, `appointments.availability_slot_id` kolonu, RLS, ve slot'u atomik olarak kilitleyip
  lead+appointment oluşturan `book_slot()` fonksiyonu.
- `supabase/migrations/20260812130000_fix_availability_slots_access.sql` — ilk migration'ı
  uyguladıktan sonra dashboard'da `availability_slots` isteklerinde 404/403 görüldüyse (PostgREST
  şema cache'i gecikmesi ya da script'in bir yerde hata verip tamamının rollback olması ihtimaline
  karşı) her adımı tekrar çalıştırılabilir hale getirip sonunda `NOTIFY pgrst, 'reload schema'`
  ile PostgREST'i anında yeniletir.
- `supabase/migrations/20260812140000_resync_backfilled_business_owner.sql` — 404/403 çözüldükten
  sonra INSERT'te "new row violates row-level security policy" (42501) görüldüyse: M2'deki backfill,
  test işletmesinin `owner_user_id`'sini migration çalıştığı ANDAKİ `auth.users.id`'ye sabitlemişti;
  o hesap o tarihten sonra silinip yeniden oluşturulduysa `owner_user_id` eski (artık geçersiz) id'de
  kalmış olabilir — bu da is_widget_owner()'ın gerçek sahip için bile `false` dönmesine yol açar.
  Bu migration mismatch'i tespit edip düzeltiyor ve ne bulduğunu NOTICE ile raporluyor.

Sırayla üçünü de çalıştır.

M5 için eklenen migration: `supabase/migrations/20260812150000_sector_templates.sql`
- `leads.data jsonb` kolonu (isim/iletişim/mesaj dışındaki, şablona özel alan değerleri buraya gider).
- İki gerçek sektör şablonu (`sector_templates`): "Hukuk — Yeni Müvekkil Görüşmesi" (Dava Türü
  dropdown'lı) ve "Kuaför — Randevu Talebi" (Hangi Hizmet dropdown'lı).
- Test kurulumu: mevcut `55555555…` widget'ına Hukuk şablonu atanır; aynı test hesabı
  (`sudeoztas.test1@gmail.com`) altında Kuaför şablonlu ikinci bir business+widget
  (`66666666…` / `77777777…`) oluşturulur — ikisi de aynı dashboard girişinde yan yana görünür.

**Önemli:** bu migration'ı uygulamadan widget'ın mesaj formunu (herhangi bir widget'ta) test etme —
kod artık `leads` tablosuna `data` kolonuyla birlikte yazıyor, o kolon migration uygulanana kadar
yok, submit denemesi "Could not find the 'data' column" hatasıyla başarısız olur. Randevu alma
akışı (M4) bundan etkilenmez, o hâlâ eski sabit alanları kullanıyor (aşağıya bak).

⚠️ Bu migration'ı hazırlarken, `widgets` tablosuna salt-okunur (anon key ile herkese açık) REST
istekleri attım ve geçici bir test hesabı oluşturmayı denedim (`rls-debug-test-...@gmail.com` —
e-posta onayı gerektiği için oturum açamadım, zararsız ama kullanılmayan bir satır olarak
`auth.users`'ta duruyor, isterseniz silebilirsiniz).

## Sektör şablonları (M5)

- Dashboard → **Widget Ayarları**: her widget için bir şablon seçip "Şablonu uygula" ile
  `widgets.config`'i o şablonun başlığı/gönder butonu metni/alanlarıyla değiştirebilirsin.
- Şablon uygulandıktan sonra alan listesi düzenlenebilir: bir alanın adını (etiketini) değiştirmek,
  yeni bir alan eklemek (Metin / Uzun metin / Seçenekli — seçenekli için virgülle ayrılmış liste),
  ya da bir alanı silmek mümkün; "Değişiklikleri kaydet" ile `widgets.config.fields`'a yazılır.
- Widget uygulaması artık sabit "Ad Soyad / E-posta / Mesaj" yerine `widgets.config.fields`'a göre
  formu dinamik kuruyor; hiç şablon uygulanmamışsa aynı 3 alanlık varsayılana düşer (geriye dönük
  uyumlu). `name`/`contact`/`message` anahtarlı alanlar kendi sabit kolonlarına, diğer her şey
  (`case_type`, `service`, ...) `leads.data` jsonb'sine yazılır; dashboard'daki Lead'ler tablosunda
  "Ek bilgi" sütununda görünür.
- **Kapsam notu:** dinamik alanlar sadece "Mesaj gönder" formuna uygulandı. M4'teki "Randevu al"
  formu hâlâ sabit Ad Soyad/E-posta/Not alanlarını kullanıyor — `book_slot()` imzasını
  genişletmek (M4'teki RLS sorunlarından sonra) bu milestone'un kapsamı dışında tutuldu.

## Randevu akışı (M4, otomatik mesai saatleriyle güncellendi)

- Dashboard → **Randevu**: her widget için haftanın günlerini açık/kapalı işaretleyip başlangıç/bitiş
  saati ve randevu süresi (30/45/60/90 dk) girersin — **bir kerelik ayar**, elle tek tek slot
  eklemek gerekmez. Detay: [docs/milestones/M4_randevu_alma.md](docs/milestones/M4_randevu_alma.md).
- Widget, `get_available_slots()` RPC'siyle o mesai saatleri içindeki (ve henüz onaylı bir
  randevusu olmayan) tüm saatleri hesaplar; hiç açık gün yoksa (M1–M3'teki gibi) sadece mesaj
  formu görünür.
- Randevu, `book_slot()` Postgres fonksiyonu üzerinden atomik olarak alınır — artık kilitlenecek
  fiziksel bir slot satırı yok, bunun yerine `appointments`'ta bir kısmi unique index aynı
  saatin iki kez onaylanmasını engelliyor. Lead ve appointment kaydı aynı fonksiyon içinde
  birlikte oluşturulur, widget'ta "Randevunuz alındı: …" onay mesajı gösterilir.
- Dashboard → **Görüşme Talebi** bölümünde gelen randevular, ait oldukları lead ile birlikte
  görünür (bkz. M6 bölümü).

## Lead skorlama (M6)

- `leads.score` (M1'den beri var, kullanılmıyordu) artık `ml/` altındaki bir Python pipeline'ı
  tarafından dolduruluyor — bir lead'in randevuya dönüşme olasılığını tahmin eden basit bir
  `LogisticRegression` modeli. Yeterli gerçek veri yoksa (bugünkü durum) şema uyumlu sentetik
  veriyle eğitiliyor; yeterli gerçek lead birikince pipeline otomatik olarak gerçek veriye geçer.
- Dashboard → **Görüşme Talebi** sayfasındaki "Puan" sütunu bu skoru gösterir; liste skora göre
  (yüksekten düşüğe, henüz skorlanmamışlar en sona) sıralanır.
- Kurulum, çalıştırma, ve modelin değerlendirme raporu için bkz. [ml/README.md](ml/README.md).
- Skorlama hem elle (`python score_leads.py` / `python train.py`) hem de otomatik çalışır:
  [.github/workflows/score_leads.yml](.github/workflows/score_leads.yml) her gün 03:00 UTC'de
  (ve elle "Run workflow" ile istendiğinde) `train.py`'ı çalıştırır ve değişirse
  `evaluation_report.md`'yi otomatik commit'ler. Çalışması için repo secrets'a `SUPABASE_URL`
  ve `SUPABASE_SERVICE_ROLE_KEY` eklenmesi gerekir (Settings → Secrets and variables →
  Actions).

## Dokümantasyon (M7)

- [docs/GOMME_REHBERI.md](docs/GOMME_REHBERI.md) — widget'ı gerçek bir müşteri sitesine gömme.
- [docs/SEKTOR_SABLONU_EKLEME.md](docs/SEKTOR_SABLONU_EKLEME.md) — yeni bir sektör şablonu
  ekleme (self-serve alan editörü ve yeniden kullanılabilir `sector_templates` satırı olmak
  üzere iki yol).
- [docs/PROJE_RAPORU.md](docs/PROJE_RAPORU.md) — ne yapıldı, önemli kararlar, ML sonuçları,
  sırada ne var.

## Ortam değişkenleri

`widget/.env` ve `dashboard/.env` dosyalarında:

```
VITE_SUPABASE_URL=https://hketqhhymzhachahpiuc.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_gTwqv858UJ81pANsJh7LTA_0A3qToX4
```
