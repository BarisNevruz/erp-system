<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Program Kullanımı kılavuzu (zorunlu)

Programa özellik eklenince, bir ekran, alan, mesaj veya hesap kuralı değişince aynı işte kılavuz da güncellenir. `npm run build` önce `gelistirme/kilavuz-denetle.mjs` çalıştırır; kılavuz eskiyse derleme durur.

1. `lib/kilavuz/sayfalar.ts`: ilgili sayfanın adımları, kutuları, nereye kaydettiği, neyi etkilediği. Yeni sekme için yeni kayıt.
2. `lib/kilavuz/yardim.ts`: `YENILIKLER` listesinin en üstüne tarihli kayıt; gerekiyorsa senaryo, sorun ve sözlük.
3. `cd gelistirme && npm install && npm run gorsel`: numaralı ekran görüntüleri uydurma veriyle yeniden çekilir. Gerçek müşteri verisi kullanılmaz, depo herkese açıktır.
4. Görüntülere ve sayfaya gözle bakın, sonra `npm run kilavuz-onayla`. Kılavuz güncellenmeden onaylamayın.
