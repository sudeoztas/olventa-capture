# M3 — Gömülebilirlik

**Amaç:** widget'ın **başka birinin** sitesinin içinde, o siteyi bozmadan çalışması — projenin
"make-or-break" teknik milestone'u.

**İlgili commit:** `087eec3` — "M3: embeddable widget with auto-resizing iframe"

## 1. Neden iframe

Widget yabancı sitelerin içine gömülecek. Bir `<div>` + doğrudan enjekte edilen JS/CSS yerine
**`<iframe>`** seçildi çünkü izolasyon garantisi tarayıcı seviyesinde geliyor: müşteri
sitesinin CSS'i widget'ın stilini bozamaz, widget'ın JS'i müşteri sitesinin global scope'una
sızamaz. Bunun bedeli: sabit yükseklik problemi (iframe içeriği kendi başına büyüyüp
küçülemez) — bu da bu milestone'un asıl çözdüğü şey.

## 2. Nasıl çalışıyor

Üç parça:

1. **[widget/public/embed.js](../../widget/public/embed.js)** — vanilla JS, bağımlılıksız.
   `document.currentScript`'ten `data-widget-id`/`data-base-url`'i okur, bir `<iframe>` oluşturup
   script etiketinin hemen ardına ekler (`src="{baseUrl}/?widgetId={id}"`). İframe başlangıçta
   420px yükseklikte, `loading="lazy"`, `border: none`.
2. **[widget/src/lib/embedResize.ts](../../widget/src/lib/embedResize.ts)** — widget tarafında,
   `document.body`'yi (`document.documentElement` değil — body'nin `<html>` gibi bir taban
   yüksekliği yok, gerçek içerikle küçülüp büyüyebiliyor) bir `ResizeObserver` ile izler, her
   değişiklikte `window.parent.postMessage({source: 'lead-collector-widget', widgetId, type:
   'resize', height})` gönderir.
3. **`embed.js`**'in kendisi de bu mesajı dinler (`window.addEventListener('message', ...)`),
   `widgetId` eşleşiyorsa iframe'in `style.height`'ını günceller.

Sonuç: form → randevu adımı → onay ekranı gibi içerik değiştikçe iframe otomatik büyüyüp
küçülüyor, elle bir yükseklik ayarına gerek kalmıyor.

## 3. Bilinen risk ve alınan önlem

`postMessage` handshake'i yavaş ağ/cihazda gecikebilir — ilk paint ile ilk resize mesajı
arasında içerik 420px'i aşarsa (örn. mobilde randevu adımına geçiş) kırpılabilir. Bu, ayrı bir
araştırmayla incelendi (`d7c2ffb` — "Widget mobile appointment visibility: investigated, no
CSS bug found") ve gerçek bir CSS/responsive bug bulunamadı; alınan önlem: iframe'de
`scrolling="no"` gibi bir bastırma **kullanılmadı**, native scroll açık bırakıldı — handshake
gecikse bile içerik kırpılıp kaybolmak yerine kaydırılabilir kalıyor
([widget/public/embed.js:28-35](../../widget/public/embed.js) içindeki yorum).

## 4. Adım adım: yabancı bir sitede test etme

1. Widget dev server'ı başlat: `cd widget && npm run dev` (→ `http://localhost:5174` ya da
   Vite başka bir port seçerse onu kullan).
2. `/embed/test-site.html`'i **doğrudan `file://` ile aç** — sahte bir kuaför salonu sitesi,
   "İletişim" bölümünde gerçek bir embed örneği barındırıyor (script `src`'i widget dev
   server'ının adresine mutlak olarak işaret ediyor, ayrı bir dosya sunucusu gerekmiyor).
3. Sayfayı "İletişim" bölümüne kaydır — widget'ın formu, sitenin geri kalanıyla görsel
   çatışma olmadan görünmeli.
4. Formu doldur, gönder → randevu adımına geçiyorsa (uygun slot varsa) iframe'in otomatik
   büyüdüğünü gözlemle.
5. Mümkünse gerçek bir WordPress/Wix "özel HTML" bloğunda da bir kez dene — farklı bir site
   altyapısında da bozulmadığını doğrulamak için (bu adım M3'ün orijinal review checkpoint'inin
   parçası, otomatikleştirilmedi, elle yapılması gerekiyor).

Gerçek bir müşteri sitesine gömme (widget'ı canlıya aldıktan sonra) için ayrıntılı rehber:
[docs/GOMME_REHBERI.md](../GOMME_REHBERI.md).
