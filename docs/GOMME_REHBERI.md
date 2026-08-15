# Widget'ı Gerçek Bir Siteye Gömme Rehberi

Bu rehber, `test-site.html` ile yerel test etmenin ötesinde, widget'ı **gerçek bir müşteri
sitesine** gömmeyi anlatır — self-serve, kod yazmadan, tek bir `<script>` etiketiyle.

## 1. Ön koşul: widget uygulaması yayında olmalı

`embed.js`'in enjekte ettiği `<iframe>`, `widget/` uygulamasının **canlı** (Vercel) adresine
işaret eder — `http://localhost:5174` sadece yerel geliştirme içindir. Vercel projenizin
adresini (ör. `https://<proje-adi>.vercel.app` veya bağladıysanız kendi alan adınız) Vercel
projesinin dashboard'undan alın.

**Bilinen boşluk:** `embed.js`'in kendisi de (bkz. [embed/embed.js](../embed/embed.js)) şu an
sadece bu repodaki bir dosya — herkese açık, kararlı bir URL'den servis edilmiyor henüz. Gerçek
bir müşteriye `<script src="...">` verebilmek için `embed.js`'i bir yerden (widget'ın kendi
Vercel deploy'unun `public/` klasöründen, ya da ayrı bir statik host'tan) yayınlamanız gerekiyor
— bu, bugünkü kapsamın dışında bırakıldı, bir sonraki adım olarak not edildi.

## 2. Widget id'ni bul

Dashboard'a giriş yap → ana sayfadaki **"Widget'larım"** listesinde her widget'ın yanında hem bir
test linki hem de widget id'si (`id`) görünür
([dashboard/src/components/WidgetsList.tsx](../dashboard/src/components/WidgetsList.tsx)).

## 3. Script etiketini müşterinin sitesine yapıştır

Müşterinin HTML'ine, widget'ın görünmesini istediğin yere şunu ekle:

```html
<script
  src="https://<embed-dosyasinin-yayinlandigi-adres>/embed.js"
  data-widget-id="BURAYA_WIDGET_ID"
  data-base-url="https://<widget-uygulamasinin-vercel-adresi>"
></script>
```

- `data-widget-id`: adım 2'den aldığın id.
- `data-base-url`: widget uygulamasının canlı adresi (sondaki `/` olsun olmasın fark etmez,
  `embed.js` kendisi temizliyor).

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
