# Widget'ı Gerçek Bir Siteye Gömme Rehberi

Bu rehber, `test-site.html` ile yerel test etmenin ötesinde, widget'ı **gerçek bir müşteri
sitesine** gömmeyi anlatır — self-serve, kod yazmadan, tek bir `<script>` etiketiyle.

## 1. Ön koşul: widget uygulaması yayında olmalı

`embed.js`'in enjekte ettiği `<iframe>`, `widget/` uygulamasının **canlı** (Vercel) adresine
işaret eder — `http://localhost:5174` sadece yerel geliştirme içindir. Vercel projenizin
adresini (ör. `https://<proje-adi>.vercel.app` veya bağladıysanız kendi alan adınız) Vercel
projesinin dashboard'undan alın.

`embed.js`'in kendisi artık [widget/public/embed.js](../widget/public/embed.js)'de yaşıyor —
Vite, `public/` altındaki dosyaları hem `npm run dev`'de hem de production build'de olduğu gibi
servis eder. Yani ayrı bir hosting'e gerek yok: `embed.js` her zaman widget uygulamasıyla **aynı
adreste** — `data-base-url` neyse, script `src`'i de o adresin sonuna `/embed.js` eklenmiş hali.

## 2. Widget id'ni bul

Dashboard'a giriş yap → ana sayfadaki **"Widget'larım"** listesinde her widget'ın yanında hem bir
test linki hem de widget id'si (`id`) görünür
([dashboard/src/components/WidgetsList.tsx](../dashboard/src/components/WidgetsList.tsx)).

## 3. Script etiketini müşterinin sitesine yapıştır

Müşterinin HTML'ine, widget'ın görünmesini istediğin yere şunu ekle:

```html
<script
  src="https://<widget-uygulamasinin-vercel-adresi>/embed.js"
  data-widget-id="BURAYA_WIDGET_ID"
  data-base-url="https://<widget-uygulamasinin-vercel-adresi>"
></script>
```

- `data-widget-id`: adım 2'den aldığın id.
- `data-base-url` ve `src`'in host kısmı: **aynı** adres — widget uygulamasının canlı adresi
  (sondaki `/` olsun olmasın fark etmez, `embed.js` kendisi temizliyor).

Bu ikisi eksikse `embed.js` konsola açık bir hata basar (`data-widget-id eksik.` /
`data-base-url eksik.`) ve hiçbir şey enjekte etmez — sessizce bozulmaz.

## 4. Ne oluyor

- `embed.js`, script etiketinin hemen ardına bir `<iframe>` ekler; iframe'in içinde React
  widget'ı çalışır — tamamen izole, müşterinin sitesinin CSS/JS'inden etkilenmez ve onu
  etkilemez.
- İframe başlangıçta 420px yükseklikte açılır, sonra widget içeriği (form → randevu adımı →
  onay ekranı) değiştikçe otomatik olarak `postMessage` ile boyutunu güncelleyip kendini
  büyütür/küçültür — ekstra bir ayar gerekmez.
- Bu handshake gecikirse (yavaş ağ/cihaz) iframe'in kendi native scroll'u devreye girer; içerik
  kırpılıp kaybolmaz.

## 5. Test etme

Canlıya almadan önce [embed/test-site.html](../embed/test-site.html)'deki desene benzer şekilde,
düz bir HTML dosyasında dene (`data-base-url`'ü gerçek Vercel adresine, `data-widget-id`'yi kendi
widget'ına çevirerek). Mümkünse ayrıca gerçek bir WordPress/Wix "özel HTML" bloğunda da bir kez
dene — farklı bir site altyapısında da bozulmadığını doğrulamak için.
