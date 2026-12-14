# Pink Home — Butik Ahşap Mobilya E-Ticaret Platformu

Özel üretim ahşap mobilya satan bir firma için geliştirilmiş, tek bir Next.js uygulaması içinde çalışan e-ticaret ve içerik yönetim sistemi.

Müşteri tarafı sade ve katalog odaklıdır: ürünler incelenir, sepete eklenir, sipariş talebi oluşturulur. Sipariş doğrudan bir satış olarak kabul edilmez; admin panelinde **onay bekleyen sipariş** olarak düşer ve firma süreci buradan yönetir. Ödeme havale/EFT ile veya NkolayPos sanal POS üzerinden 3D Secure ile alınabilir.

---

## İçindekiler

- [Özellikler](#özellikler)
- [Teknoloji Yığını](#teknoloji-yığını)
- [Mimari](#mimari)
- [Kurulum](#kurulum)
- [Ortam Değişkenleri](#ortam-değişkenleri)
- [Veritabanı](#veritabanı)
- [Sipariş Yaşam Döngüsü](#sipariş-yaşam-döngüsü)
- [Ödeme Akışı](#ödeme-akışı)
- [E-posta ve Bildirimler](#e-posta-ve-bildirimler)
- [Admin Paneli](#admin-paneli)
- [Güvenlik](#güvenlik)
- [Testler](#testler)
- [Dağıtım](#dağıtım)

---

## Özellikler

### Vitrin (Storefront)

- **Ana sayfa** — CMS'den yönetilen hero slider, kategori vitrini, öne çıkan ürünler, marka hikâyesi, süreç adımları ve SSS bölümleri
- **Ürün kataloğu** — kategori filtreleme, arama, sıralama; çoklu kategori desteği
- **Ürün detayı** — çoklu görsel galerisi (zoom destekli), indirim yüzdesi, malzeme/ölçü/üretim süresi bilgisi
- **Sepet** — `localStorage` tabanlı kalıcı sepet; fiyat ve stok server tarafında doğrulanır
- **Sipariş oluşturma** — misafir (üye olmadan) veya üye olarak; fatura türü (bireysel/kurumsal), yasal onay kaydı
- **Üyelik** — e-posta + şifre ile kayıt/giriş; **e-posta doğrulaması yoktur**, hesap kayıt anında aktiftir
- **Hesabım** — sipariş listesi, sipariş detayı, hesap bilgisi güncelleme
- **Sipariş takibi** — sipariş numarası + tahmin edilemez erişim anahtarı ile durum sayfası
- **Mobil öncelikli responsive tasarım** — editorial mobilya katalog dili
- **Yasal sayfalar** — KVKK, gizlilik, mesafeli satış, teslimat/iade, ön bilgilendirme, çerez politikası (tümü CMS'den düzenlenebilir)
- **SEO** — dinamik metadata, OpenGraph, sitemap, robots, Product JSON-LD
- **Bakım modu** — admin önizlemesiyle birlikte

### Admin Paneli (`/admin`)

- **Dashboard** — bekleyen/onaylanan/üretimde/tamamlanan sipariş özeti
- **Sipariş yönetimi** — durum akışı, üretim hattı takibi, admin notları, sipariş maddeleri checklist'i, yeniden e-posta gönderme
- **Üretim panosu** — siparişleri aşamalara göre izleyen Jira/Slack tarzı pano
- **Ürün yönetimi** — CRUD, görsel yükleme (WebP/AVIF optimizasyonu), vitrin seçimi, toplu işlemler
- **Kategori yönetimi** — CRUD, sıralama, aktif/pasif
- **Medya kütüphanesi** — merkezi görsel deposu, referans takibi, kullanılmayanları temizleme
- **İçerik yönetimi (CMS)** — ana sayfa, footer, navbar, vitrin, yasal sayfalar, zengin metin editörü
- **Site ayarları** — firma künyesi, iletişim, banka hesapları, yasal metinler, mağaza metinleri, güvenlik, sanal POS
- **Kullanıcı yönetimi** — ADMIN/EDITOR rolleri, şifre sıfırlama
- **Güvenlik** — 2FA (TOTP), oturum iptali, audit log

---

## Teknoloji Yığını

| Katman | Teknoloji |
|---|---|
| Framework | Next.js 16 (App Router) |
| Dil | TypeScript |
| UI | React 19, Tailwind CSS 4, Radix UI / shadcn |
| Veritabanı | PostgreSQL 16 |
| ORM | Prisma 7 |
| Doğrulama | Zod |
| Oturum | JWT (jose), HTTP-only çerez |
| Şifre | bcryptjs |
| Görsel işleme | sharp |
| HTML temizleme | sanitize-html |
| Ödeme | NkolayPos (Paynkolay) sanal POS, 3D Secure |
| E-posta | Mailflare (self-hosted webmail API) |
| Bildirim | Telegram Bot API |
| Test | Node.js test runner (`tsx --test`) |

---

## Mimari

Tek bir Next.js uygulaması; ayrı backend servisi yoktur.

```
Client (tarayıcı)
   │
   ▼
Next.js (App Router)
   ├── (store)   → vitrin sayfaları
   ├── admin     → yönetim paneli
   └── api       → route handler'lar (sipariş, ödeme, medya, sepet)
   │
   ▼
Prisma ORM
   │
   ▼
PostgreSQL
```

### Klasör Yapısı

```
src/
├── app/
│   ├── (store)/          # Vitrin sayfaları (ürün, sepet, sipariş, hesap, yasal)
│   ├── admin/            # Yönetim paneli (login + (panel) grubu)
│   └── api/              # Route handler'lar
├── components/
│   ├── storefront/       # Vitrin bileşenleri
│   ├── admin/            # Panel bileşenleri
│   └── ui/               # Paylaşılan UI primitifleri
├── lib/
│   ├── auth.ts           # Admin oturumu + yetkilendirme
│   ├── customer-auth.ts  # Müşteri oturumu
│   ├── prisma.ts         # Prisma singleton
│   ├── orders/           # Sipariş oluşturma servisi
│   ├── email/            # Mailflare entegrasyonu + şablonlar
│   ├── nkolay/           # Sanal POS istemcisi, hash, şifreli ayar yönetimi
│   ├── notify/           # Telegram bildirimleri
│   ├── security/         # Şifre politikası, TOTP
│   ├── rate-limit.ts     # Hız sınırlama
│   ├── storage.ts        # Görsel yükleme + optimizasyon
│   └── safe-redirect.ts  # Açık yönlendirme koruması
├── services/             # Katalog/içerik sorgu katmanı
├── validations/          # Zod şemaları
└── proxy.ts              # Next 16 middleware (CSP nonce, API flood limiti)

prisma/
├── schema.prisma         # 23 model
├── migrations/           # 20 migration
└── seed.ts               # Geliştirme verisi
```

### Veri Modeli (özet)

- **Müşteri & sipariş** — `Customer`, `Order`, `OrderItem`, `OrderSequence`, `Payment`, `OrderNote`, `OrderEmail`
- **Katalog** — `Category`, `Product`, `ProductImage`, `ShowcaseProduct`
- **CMS** — `CmsPage`, `HomepageContent`, `HeroSlide`, `HeaderLink`, `FooterLinkGroup`, `FooterLink`, `StorefrontText`
- **Ayarlar & medya** — `SiteSetting`, `BankAccount`, `MediaAsset`, `AuditLog`
- **Kimlik** — `AdminUser`, `Customer`

Sipariş kalemleri ürün adı, kodu ve birim fiyatı **snapshot** olarak saklar; ürünün sonraki fiyat değişiklikleri geçmiş siparişleri etkilemez.

---

## Kurulum

### Gereksinimler

- Node.js 20+ (22 önerilir)
- PostgreSQL 16
- npm (production/CI) veya pnpm

### Adımlar

```bash
# 1. Depoyu klonla
git clone https://github.com/birhatmf/Zojo-Home.git
cd Zojo-Home

# 2. Bağımlılıkları kur
npm install

# 3. Ortam değişkenlerini hazırla
cp .env.example .env
# .env içindeki DATABASE_URL, AUTH_SECRET ve diğer değerleri doldur

# 4. Veritabanı şemasını uygula
npm run db:deploy        # mevcut migration'ları uygular
# veya ilk kurulumda:
npm run db:migrate

# 5. Örnek veriyi yükle (yalnızca geliştirme)
npm run db:seed

# 6. Geliştirme sunucusunu başlat
npm run dev
```

Uygulama `http://localhost:3000` adresinde açılır. Yönetim paneli: `/admin/login`.

> `db:seed` production'da çalışmaz; `ALLOW_SEED=true` verilmedikçe engellenir.
> Seed için `SEED_ADMIN_PASSWORD` en az 12 karakter ve 3 karakter sınıfı içermelidir.

### Kullanılabilir Komutlar

| Komut | Açıklama |
|---|---|
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` | Production derlemesi |
| `npm run start` | Production sunucusu |
| `npm run lint` | ESLint |
| `npm test` | Test paketi |
| `npm run db:migrate` | Yeni migration oluştur/uygula |
| `npm run db:deploy` | Migration'ları uygula |
| `npm run db:push` | Şemayı doğrudan eşitle |
| `npm run db:seed` | Örnek veri yükle |
| `npm run db:studio` | Prisma Studio |

---

## Ortam Değişkenleri

Tüm değerler `.env.example` içinde açıklanmıştır. Zorunlu olanlar:

| Değişken | Açıklama |
|---|---|
| `DATABASE_URL` | PostgreSQL bağlantı adresi |
| `AUTH_SECRET` | Oturum imzalama ve POS şifreleme anahtarı (min 32 karakter) |
| `NEXT_PUBLIC_SITE_URL` | Sitenin dışarıdan erişilen adresi (yönlendirmeler için) |

İsteğe bağlı / entegrasyonlar:

| Değişken | Açıklama |
|---|---|
| `MAIL_ENABLED`, `MAILFLARE_API_URL`, `MAILFLARE_API_KEY`, `MAILFLARE_MAILBOX_ID`, `MAIL_FROM` | Sipariş e-postaları (Mailflare) |
| `TELEGRAM_ENABLED`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Yeni sipariş Telegram bildirimi |
| `NKOLAY_*` | NkolayPos sanal POS (panelden de girilebilir) |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Seed admin hesabı |
| `STORAGE_*` | Nesne depolama (S3/R2 adaptörü için) |

> **Not:** Nkolay POS token'ları admin panelinden girilirse veritabanında `AUTH_SECRET`'tan türetilen anahtarla (AES-256-GCM) şifrelenerek saklanır ve env değerlerini geçersiz kılar.

---

## Veritabanı

Prisma 7 kullanılır, üretilen istemci `src/generated/prisma` altına yazılır.

```bash
# Yeni migration
npx prisma migrate dev --name <ad>

# Production'da uygula
npm run db:deploy

# Şema ilişkisini görselleştir
npm run db:studio
```

`seed.ts` geliştirme için örnek admin, kategoriler, ürünler, banka hesabı, varsayılan ayarlar ve yasal CMS sayfalarını oluşturur.

---

## Sipariş Yaşam Döngüsü

```
PENDING → APPROVED → PAYMENT_PENDING → PAID → IN_PRODUCTION → READY → SHIPPED → COMPLETED
                                                                             ↘ CANCELLED
```

Geçerli durum geçişleri `src/lib/order-transitions.ts` içinde tanımlıdır ve UI/API tarafından doğrulanır.

Üretim hattı ayrıca aşama bazlı takip edilir:

```
QUEUED → CUTTING → ASSEMBLY → PAINTING → UPHOLSTERY → READY → SHIPPED
```

Sipariş numarası atomik sayaç ile üretilir (`PH-2026-000001`); prefix ayarlardan değiştirilebilir.

---

## Ödeme Akışı

### Havale / EFT
Sipariş oluşturulur, müşteriye IBAN bilgileri gösterilir. Admin ödemeyi doğrular.

### Kredi/Banka Kartı (NkolayPos)
1. Checkout formu `POST /api/payment/nkolay/init` çağırır.
2. Sistem siparişi oluşturur ve yeni bir `Payment` kaydı açar (`PENDING`).
3. Banka ödeme formu üretilir, müşteri 3D Secure sayfasına yönlendirilir.
4. Banka `POST /api/payment/nkolay/callback` adresine döner:
   - SHA-512 imza doğrulanır (imza geçersizse hiçbir kayıt değişmez)
   - Tutar kontrolü yapılır
   - Banka referansı yalnızca tek bir ödemeyi onaylayabilir
   - `Payment` ve `Order` durumu idempotent biçimde `PAID` olur
5. Başarısız ödemede sipariş iptal edilmez; kullanıcı aynı sipariş için `POST /api/payment/nkolay/retry` ile yeniden deneyebilir.

---

## E-posta ve Bildirimler

- **Sipariş e-postaları** Mailflare API üzerinden gönderilir (`ORDER_RECEIVED`, `PAYMENT_PENDING`, `PAID`, `SHIPPED`, `COMPLETED`, `CANCELLED`).
- Gönderimler `OrderEmail` tablosunda `@@unique([orderId, type])` ile idempotent kayıt altına alınır.
- E-posta gönderimi başarısız olsa bile sipariş akışı etkilenmez; admin panelinden tekrar gönderilebilir.
- Yeni siparişler Telegram'a bildirilir.

---

## Admin Paneli

- `/admin/login` — kullanıcı adı/e-posta + şifre (+ etkinse TOTP)
- Roller: `ADMIN` (tam yetki), `EDITOR` (içerik/ürün/sipariş işlemleri)
- Rol ve oturum doğrulaması her sayfa/action/API için sunucu tarafında yapılır
- Giriş denemeleri hız limitine tabidir; ardışık başarısızlıkta hesap geçici kilitlenir
- Şifre değişikliğinde `sessionVersion` artırılır, eski oturumlar geçersizleşir

---

## Güvenlik

- **Yetkilendirme** — admin ve müşteri oturumları ayrı çerezler ve ayrı imza bağlamı kullanır; müşteri jetonu admin jetonu olarak kabul edilmez.
- **Sipariş erişimi** — sıralı sipariş numarası tek başına yetkilendirme sayılmaz; 128-bit tahmin edilemez `accessToken` gerekir. Üye siparişleri `customerId` ile kapsamlanır.
- **Fiyat güvenliği** — sipariş tutarı her zaman veritabanındaki ürün fiyatından hesaplanır; istemciden gelen tutara güvenilmez.
- **Açık yönlendirme koruması** — `safeRedirectPath()` ters bölü/`//` baypaslarına karşı sabit origin'e göre çözümleme yapar.
- **CSP** — istek başına nonce ile `script-src` kısıtlanır.
- **HTML temizleme** — CMS içeriği hem yazımda hem okumada `sanitize-html` ile temizlenir.
- **Hız sınırlama** — giriş, kayıt, sipariş oluşturma ve API uçlarında IP tabanlı limitler.
- **POS ayarları** — token/secret değerleri veritabanında düz metin tutulmaz; AES-256-GCM ile şifrelenir.
- **KVKK onay kaydı** — sipariş anındaki onay IP'si, tarayıcı bilgisi ve yasal metin snapshot'ı saklanır.
- **Medya güvenliği** — yüklenen dosyalarda tür/boyut kontrolü, dosya adı temizliği ve yol geçişi koruması.

---

## Testler

```bash
npm test
```

Testler Node.js test runner ile çalışır (`tsx --test`). Kapsam:

- Sipariş durum geçişleri (`order-transitions`)
- Açık yönlendirme koruması (`safe-redirect`)
- Müşteri kayıt/giriş doğrulamaları (`customer`)
- Fiyat biçimlendirme (`format`)
- Slug üretimi (`slugify`)

---

## Dağıtım

Uygulama tek bir Node.js süreci olarak çalışır (arkasında nginx, PM2 ile yönetilir).

```bash
npm ci
npx prisma generate
npm run db:deploy
npm run build
npm run start        # varsayılan port 3000; PORT ile değiştirilebilir
```

Örnek pm2 yapılandırması ve nginx ayarları repoda bulunur (`ecosystem.config.js`, `deploy/`).

**Production kontrol listesi:**

- [ ] `AUTH_SECRET` en az 32 karakter rastgele değer (yedekle — kaybolursa şifreli POS verisi çözülemez)
- [ ] `NEXT_PUBLIC_SITE_URL` doğru ayarlanmış (HTTPS)
- [ ] Veritabanı kullanıcısı süper kullanıcı değil, yalnızca uygulama tablolarına yetkili
- [ ] PostgreSQL yalnızca localhost'tan erişilebilir
- [ ] HTTPS zorunlu, HSTS aktif
- [ ] Yasal metinler ve iletişim bilgileri admin panelinden güncellendi
- [ ] Yedekleme (veritabanı + `storage/media`) otomatikleştirildi

---

## Lisans

Bu proje özel bir işletme için geliştirilmiştir. Tüm hakları saklıdır.
