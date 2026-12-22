# Pink Home tasarım sistemi

Kaynak: `src/app/globals.css`. Bu dosya yalnızca kararları açıklar; değerler orada değişir.

## Fikir
Çeşme: kireç badana, çam, begonvil. Ahşabın sıcaklığı renkten değil fotoğraftan gelir.

| Rol | Token | Değer |
|---|---|---|
| Zemin (kireç) | `background` | `#f2f5f0` |
| Yazı | `foreground` | `#14261d` |
| Büyük koyu yüzey (çam) | `primary` | `#17352a` |
| Satın alma, indirim, etkin durum (begonvil) | `accent` | `#c2165a` |
| Pembe yüzey: vitrin, oda planı | `blush` | `#f8d5e0` |
| Çam üzerinde vurgu | `petal` | `#ffb3cb` |

## Yazı
Başlık Ysabeau Office, metin Hanken Grotesk. Büyük harfe çevirme (`uppercase`) kullanılmaz: Türkçede "Pink" → "PİNK" olur.

## Kurallar
- Yazı fotoğrafın üstüne binmez.
- Köşeler yumuşak: düğme ve form alanı `rounded-xl`, ürün görseli `rounded-2xl`, büyük görsel ve panel `rounded-3xl`. Tam genişlik renk bölümleri düz kalır.
- `joint` (geçme ek) yalnızca indirim oranı için, `background` zemininde kullanılır.
- Ölçü çizgisi yalnızca gerçek ürün ölçüsüyle gösterilir.
- Dokunma alanı en az 44 px, form yazısı 16 px.
- Bölümler `wrap` ile hizalanır.

## Alt bölüm (footer)

Tek zemin (`blush`), tek sahne: bilgiler üstte, gravür aynı zeminden doğar. Ayrı renkli bant ekleme. Çizim iki mürekkep: çam `#17352a`, begonvil `#c2165a`. Dosyalar `src/assets/footer/`, mobil ve geniş ayrı.
