# M7 — Dokümantasyon ve Teslim

**Amaç:** projenin, onu inşa etmemiş biri tarafından da anlaşılıp sürdürülebilmesi.

**Review checkpoint:** "supervisor dokümantasyonu takip ederek widget'ı gömebilir ve yeni bir
sektör şablonu ekleyebilir" — yani bu doküman kümesinin kendisi, M7'nin teslimatı.

## Milestone dokümanları (bu klasör)

Her biri "ne yapıldı, neden, adım adım nasıl doğrulanır" formatında:

- [M1 — Temeller ve veri modeli](M1_temeller.md) — şema, RLS, auth, ER diyagramı
- [M2 — Uçtan uca lead yakalama](M2_lead_yakalama.md) — temel döngü
- [M3 — Gömülebilirlik](M3_gomulebilirlik.md) — iframe izolasyonu, otomatik boyutlandırma
- [M4 — Randevu alma](M4_randevu_alma.md) — atomik slot rezervasyonu
- [M5 — Sektör şablonları](M5_sektor_sablonlari.md) — self-serve, veri odaklı şablonlar
- [M6 — Lead skorlama (ML)](M6_lead_skorlama.md) — Python pipeline, skor, otomasyon

## Görev odaklı rehberler (`docs/`)

Belirli bir işi yapmak istediğinde:

- [docs/GOMME_REHBERI.md](../GOMME_REHBERI.md) — widget'ı gerçek bir müşteri sitesine gömme
- [docs/SEKTOR_SABLONU_EKLEME.md](../SEKTOR_SABLONU_EKLEME.md) — yeni bir sektör şablonu ekleme
  (self-serve ya da yeniden kullanılabilir şablon olarak)
- [ml/README.md](../../ml/README.md) — ML pipeline'ını kurma/çalıştırma
- [docs/PROJE_RAPORU.md](../PROJE_RAPORU.md) — üst seviye özet: ne yapıldı, önemli kararlar,
  ML sonuçları, sırada ne var

## Nereden başlamalı

- **Projeyi ilk kez görüyorsan:** [docs/PROJE_RAPORU.md](../PROJE_RAPORU.md) ile üst seviye
  resmi al, sonra kök [README.md](../../README.md)'deki "Yapı" bölümünden repo'yu gez.
- **Belirli bir milestone'un nasıl çalıştığını anlamak istiyorsan:** yukarıdaki M1-M6
  dokümanlarından ilgilisini oku — her biri kendi migration/commit referanslarıyla birlikte.
- **Bir şey yapmak istiyorsan** (gömme, şablon ekleme, ML çalıştırma): görev odaklı
  rehberlere git, milestone dokümanları "neden böyle" sorusunu cevaplıyor, rehberler "nasıl
  yapılır"ı.
