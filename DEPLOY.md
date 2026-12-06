# Hướng dẫn Deploy All-in-One trên 1 VPS (Docker Compose + Caddy)

Cấu hình này đóng gói toàn bộ hệ thống (`client` + `ecom` + `PostgreSQL` + `Redis` + `Caddy`) chạy ổn định trên **1 server duy nhất**, hỗ trợ đầy đủ **Socket.IO (WebSocket)**, **BullMQ**, **Cronjob**, và **tự động cấp/gia hạn SSL HTTPS (Let's Encrypt)**.

## Kiến trúc

```text
Internet (80 / 443)
        │
        ▼
   web (Caddy 2)  ── serve static React SPA (/srv)
     ├── /api/*        ──► api:3000 (NestJS ecom, tự bỏ prefix /api)
     └── /socket.io/*  ──► api:3000 (WebSocket upgrade tự động)
                              ├── postgres:5432 (chỉ mạng nội bộ)
                              └── redis:6379    (chỉ mạng nội bộ, có password)
```

* Các cổng `3000`, `5432`, `6379` **không** mở ra internet.
* Dữ liệu bền vững được lưu trong Docker volumes: `postgres_data`, `redis_data`, `ecom_uploads`, `caddy_data`, `caddy_config`.
* Log của mọi container được xoay vòng tự động (`10MB x 5 file`).

> **Ghi chú:** Thư mục `crud/` không nằm trong stack deploy này (chỉ deploy dự án chính `ecom` + `client`).

---

## Yêu cầu VPS khuyến nghị

* **OS**: Ubuntu 22.04 / 24.04 LTS (hoặc Debian 12)
* **Cấu hình**: Tối thiểu `2 vCPU / 2 GB RAM` (khuyên dùng `4 GB RAM` nếu build Docker trực tiếp trên VPS), ổ SSD >= `25 GB`
* **Region**: Việt Nam hoặc Singapore (ping thấp)
* **Swap** (nếu VPS 2 GB RAM, nên thêm 2 GB swap để build không bị OOM):
  ```bash
  sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
  ```

---

## Bước 1: Cài Docker & mở Firewall trên VPS

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker "$USER"
newgrp docker

# Kiểm tra
docker --version
docker compose version

# Mở port SSH, HTTP, HTTPS (UFW)
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw enable
```

---

## Bước 2: Clone code & tạo file `.env`

```bash
git clone <URL_REPO_CUA_BAN> app
cd app
cp .env.production.example .env
```

Tạo nhanh các chuỗi mật khẩu/secret mạnh (dạng hex thuần để tránh lỗi URL encoding cho Postgres/Redis):

```bash
echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)"
echo "REDIS_PASSWORD=$(openssl rand -hex 24)"
echo "ACCESS_TOKEN_SECRET=$(openssl rand -hex 32)"
echo "REFRESH_TOKEN_SECRET=$(openssl rand -hex 32)"
echo "PAYMENT_API_KEY=$(openssl rand -hex 32)"
```

Mở `.env` (`nano .env`) và điền đầy đủ giá trị thật:

* **Nếu chưa có tên miền (test bằng IP VPS `1.2.3.4` hoặc `localhost`)**:
  ```env
  SITE_ADDRESS=:80
  CORS_ORIGIN=http://1.2.3.4
  GOOGLE_REDIRECT_URI=http://1.2.3.4/api/auth/google/callback
  GOOGLE_CLIENT_REDIRECT_URI=http://1.2.3.4/oauth-google-callback
  PREFIX_STATIC_ENPOINT=http://1.2.3.4/api/media/static
  ```
* **Nếu đã có tên miền (`yourdomain.com`)**:
  1. Vào trang quản lý DNS, tạo `A record` trỏ `@` (và `www` nếu dùng) về IP VPS.
  2. Cập nhật trong `.env`:
     ```env
     SITE_ADDRESS=yourdomain.com
     CORS_ORIGIN=https://yourdomain.com
     GOOGLE_REDIRECT_URI=https://yourdomain.com/api/auth/google/callback
     GOOGLE_CLIENT_REDIRECT_URI=https://yourdomain.com/oauth-google-callback
     PREFIX_STATIC_ENPOINT=https://yourdomain.com/api/media/static
     ```
  3. Cập nhật `GOOGLE_REDIRECT_URI` tương ứng trên Google Cloud Console.
  4. Điền thông tin **Resend** (`RESEND_API_KEY`, `EMAIL_FROM`) và **S3 / Cloudflare R2** (`S3_*`).

---

## Bước 3: Build & khởi chạy toàn bộ hệ thống

```bash
docker compose up -d --build
```

Khi khởi động, container `api` sẽ tự chạy `prisma migrate deploy` trước khi bật NestJS.

Kiểm tra trạng thái các container:

```bash
docker compose ps
docker compose logs -f api web
```

Đảm bảo cả 4 service (`postgres`, `redis`, `api`, `web`) đều `Up (healthy)`.

---

## Bước 4: Seed dữ liệu lần đầu (chỉ chạy 1 lần)

Sau khi `api` đã `healthy`:

```bash
# 1. Tạo các role (ADMIN, CLIENT, SELLER) và tài khoản Admin từ biến ADMIN_* trong .env
docker compose exec api node dist/initialScript/index.js

# 2. Đồng bộ danh sách permissions cho các role
docker compose exec api node dist/initialScript/create-permissions.js

# 3. (Tùy chọn) Seed sản phẩm mẫu
docker compose exec api node dist/initialScript/seed-real-products.js
```

---

## Bước 5: Kiểm tra nhanh

```bash
# Kiểm tra health backend qua Caddy
curl -i http://localhost/api/health
# Hoặc với domain HTTPS:
curl -i https://yourdomain.com/api/health
```

Kết quả mong đợi: HTTP `200` với `{"status":"ok","timestamp":"..."}`. Sau đó mở trình duyệt vào `https://yourdomain.com` (hoặc `http://<IP_VPS>`).

---

## Vận hành thường ngày

### Cập nhật bản mới
```bash
git pull
docker compose up -d --build
# Nếu có thêm endpoint mới, đồng bộ lại permission:
docker compose exec api node dist/initialScript/create-permissions.js
```

### Xem log & restart
```bash
docker compose logs -f --tail=100 api
docker compose restart api
```

### Backup & Restore PostgreSQL
```bash
# Tạo thư mục backup
mkdir -p ~/backups

# Backup thủ công (file nén .sql.gz)
set -a && source .env && set +a
docker compose exec -T postgres pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > ~/backups/ecom_$(date +%F_%H%M).sql.gz

# Restore từ file backup
gunzip -c ~/backups/ecom_YYYY-MM-DD_HHMM.sql.gz | docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
```

Cronjob backup tự động lúc 3h sáng mỗi ngày (giữ 7 ngày gần nhất) — chạy `crontab -e`:
```cron
0 3 * * * cd /path/to/app && set -a && . ./.env && set +a && docker compose exec -T postgres pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > ~/backups/ecom_$(date +\%F).sql.gz && find ~/backups -name "ecom_*.sql.gz" -mtime +7 -delete
```

---

## Lưu ý nâng cao

* **Tạm bật Swagger trên server**: Đặt `ENABLE_SWAGGER=true` trong `.env`, chạy `docker compose up -d api`, rồi mở `https://yourdomain.com/api/api/`. Nhớ tắt lại (`false`) sau khi kiểm tra xong.
* **Chạy sau Cloudflare Proxy (mây cam)**:
  * Đặt SSL/TLS mode trên Cloudflare là **Full (strict)**.
  * Đổi `TRUST_PROXY=2` (hoặc cấu hình dải IP proxy phù hợp) để rate limit đọc đúng IP người dùng.
* **Muốn tách subdomain `api.yourdomain.com`**: Xem phần comment cuối file `deploy/Caddyfile`, đổi `VITE_API_URL=https://api.yourdomain.com` trong `.env`, rồi chạy `docker compose up -d --build web`.
* **Test trên máy local (Windows/macOS)**: Bật Docker Desktop, chạy `cp .env.production.example .env` (nếu cổng 80 đang bận, đổi `HTTP_PORT=8080` và `CORS_ORIGIN=http://localhost:8080`), sau đó chạy `docker compose up -d --build`.
* **Bảo mật repo**: Kiểm tra không commit `.env` hay các file chứa token thật (ví dụ `token.md`) lên repository public.
