Nginx Sanal POS (NkolayPos) Güvenlik ve Konfigürasyon Rehberi

Bu doküman, Next.js + NkolayPos (Paynkolay) sanal POS entegrasyonu çalışan sunucuda Nginx Reverse Proxy katmanında uygulanması gereken güvenlik önlemlerini, başlık (header) ayarlarını ve örnek yapılandırmayı içerir.

1. Korunması Gereken Kritik Alanlar

1.1. SSL / TLS Sıkılaştırması (En Az TLS 1.2)

NkolayPos, API ve ödeme sayfaları için minimum TLS 1.2 zorunlu tutar.

Eski ve güvensiz protokoller (TLSv1, TLSv1.1) devre dışı bırakılmalı, yalnızca TLSv1.2 ve TLSv1.3 aktif edilmelidir.

Strict-Transport-Security (HSTS) başlığı ile tarayıcıların yalnızca HTTPS üzerinden bağlanması sağlanmalıdır.

Kritik Uyarı: Nkolay'a iletilen successUrl ve failUrl adresleri mutlaka doğrudan https:// ile başlamalıdır. HTTP'ye düşen bir POST isteği 301 yönlendirmesinde GET'e dönüşür ve bankadan gelen ödeme verisi (formData) kaybolur.

1.2. Gerçek Kullanıcı IP'sinin İletilmesi (cardHolderIP)

NkolayPos ödeme başlatma isteğinde müşterinin gerçek IP adresi (cardHolderIP) zorunludur.

Nginx gerekli proxy başlıklarını iletmezse Next.js her isteği 127.0.0.1 olarak görür ve işlemler banka güvenlik/fraud filtresine takılabilir.

Gerekli başlıklar:

X-Real-IP

X-Forwarded-For

X-Forwarded-Proto

Cloudflare Kullanılıyorsa: Nginx ve Next.js tarafında öncelikli olarak CF-Connecting-IP başlığı okunmalı veya Nginx'te set_real_ip_from ile Cloudflare IP aralıkları tanımlanmalıdır.

1.3. Rate Limiting (Kart Deneme / Card Testing Koruması)

Sanal POS entegrasyonlarında en yaygın saldırı türü, botların ödeme başlatma endpoint'ine yüksek hızda istek göndererek çalıntı kart denemesi yapmasıdır.

Ödeme Başlatma (/api/payment/nkolay/init): Sıkı rate limit uygulanmalıdır (örn. IP başına dakikada 10 istek, burst=5).

Callback (/api/payment/nkolay/callback): Sıkı rate limit uygulanmamalıdır. Nkolay sunucularından aynı anda dönen bildirimler 429 Too Many Requests hatası alırsa ödemesi alınan siparişler sistemde PENDING durumunda kalır.

1.4. Güvenlik Başlıkları ve CSP (Content-Security-Policy)

server_tokens off; ile Nginx sürüm bilgisi yanıt başlıklarından gizlenmelidir.

X-Content-Type-Options: nosniff, X-Frame-Options: SAMEORIGIN ve Referrer-Policy: strict-origin-when-cross-origin başlıkları tanımlanmalıdır.

CSP Kuralı: Sitede Content-Security-Policy kullanılıyorsa ödeme yönlendirmesinin engellenmemesi için:

form-action içine https://paynkolay.nkolayislem.com.tr (ve test ortamı için https://paynkolaytest.nkolayislem.com.tr) eklenmelidir.

Ortak Ödeme Sayfası iFrame içinde açılacaksa frame-src içine de aynı adresler eklenmelidir.

1.5. Gizli Dosya Koruması ve Timeout Ayarları

.env, .git, .htaccess gibi nokta (.) ile başlayan gizli dosyalara dışarıdan erişim kesinlikle engellenmelidir.

Banka ve 3D Secure API yanıtları zaman zaman 15–25 saniyeyi bulabildiği için ödeme rotalarında proxy_read_timeout değeri en az 60s olmalıdır.

2. Örnek Nginx Konfigürasyonu (/etc/nginx/conf.d/zoyo.conf)

Not: limit_req_zone direktifi http { ... } bloğu içinde (veya conf.d dosyasının server {} bloğundan hemen önce) tanımlanmalıdır. Next.js uygulama portunu (3001) kendi PM2/Node portuna göre güncelle.

# Ödeme başlatma endpoint'i için IP bazlı hız sınırı (dakikada 10 istek)
limit_req_zone $binary_remote_addr zone=payment_init:10m rate=10r/m;

# HTTP -> HTTPS yönlendirmesi
server {
    listen 80;
    server_name zoyo.com.tr www.zoyo.com.tr;
    return 301 https://$host$request_uri;
}

# Ana HTTPS sunucu bloğu
server {
    listen 443 ssl http2;
    server_name zoyo.com.tr www.zoyo.com.tr;

    # Sunucu sürüm bilgisini gizle
    server_tokens off;

    # SSL Sertifika yolları (Certbot / Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/zoyo.com.tr/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/zoyo.com.tr/privkey.pem;

    # TLS 1.2 ve 1.3 zorunluluğu
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;

    # Temel güvenlik başlıkları
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # İsteğe bağlı: CSP kullanılıyorsa Nkolay form/frame izinleri
    # add_header Content-Security-Policy "form-action 'self' https://paynkolay.nkolayislem.com.tr https://paynkolaytest.nkolayislem.com.tr; frame-src 'self' https://paynkolay.nkolayislem.com.tr https://paynkolaytest.nkolayislem.com.tr;" always;

    # Gizli dosya erişimini engelle (.env, .git vb.)
    location ~ /\. {
        deny all;
        return 404;
    }

    # Ödeme başlatma rotası (Rate Limit korumalı)
    location = /api/payment/nkolay/init {
        limit_req zone=payment_init burst=5 nodelay;
        limit_req_status 429;

        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
        proxy_connect_timeout 30s;
    }

    # Ödeme callback rotası (Rate Limit olmadan, POST gövdesi korunarak)
    location = /api/payment/nkolay/callback {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
        proxy_connect_timeout 30s;
    }

    # Genel Next.js uygulaması
    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}


3. Uygulama ve Doğrulama Komutları

Konfigürasyon kaydedildikten sonra sırasıyla aşağıdaki kontroller yapılmalıdır:

# 1. Nginx sözdizimi testi
sudo nginx -t

# 2. Kesintisiz yeniden yükleme
sudo systemctl reload nginx

# 3. TLS sürümü ve güvenlik başlıklarının kontrolü
curl -I https://zoyo.com.tr

# 4. Gizli dosya korumasının testi (404 dönmeli)
curl -I https://zoyo.com.tr/.env


4. Sunucu Kontrol Listesi

[ ] ssl_protocols yalnızca TLSv1.2 TLSv1.3 içeriyor.

[ ] server_tokens off; aktif.

[ ] /api/payment/nkolay/init rotasında rate limit aktif ve test edildi.

[ ] /api/payment/nkolay/callback rotası rate limit dışında bırakıldı ve POST gövdesi eksiksiz iletiliyor.

[ ] X-Forwarded-For (ve varsa CF-Connecting-IP) Next.js tarafında gerçek kullanıcı IP'si olarak okunuyor.

[ ] .env ve .git gibi yollara dışarıdan erişim 404 ile engelleniyor.

[ ] Ödeme rotalarında proxy_read_timeout en az 60s.
