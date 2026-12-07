# Triển khai Nopiko trên một VPS

Một bộ Docker Compose chạy storefront React, API e-commerce NestJS, PostgreSQL, Redis và Caddy. Caddy phục vụ storefront, chuyển `/api/*` vào NestJS sau khi bỏ tiền tố `/api`, và chuyển `/socket.io/*` với WebSocket. Khi dùng tên miền, Caddy tự cấp và gia hạn chứng chỉ HTTPS.

Bật profile `crud` để chạy thêm API CRUD và SQLite trên cùng VPS. CRUD lắng nghe trên loopback của VPS tại cổng `3301`. Dùng SSH tunnel nếu cần truy cập từ máy khác. Thư mục `test/` và `test-script.ts` chứa script kiểm thử.

## Chuẩn bị VPS

Cài Docker Engine và Docker Compose có hỗ trợ `up --wait`. Mở cổng SSH và các cổng `80/tcp`, `443/tcp`, `443/udp` trên VPS. Trỏ bản ghi A của tên miền về IPv4 của VPS. Giữ cổng 80 và 443 mặc định khi để Caddy quản lý HTTPS.

## Cấu hình môi trường

Tại thư mục gốc repo, tạo tệp `.env` riêng cho VPS.

```bash
cp .env.production.example .env
chmod 600 .env
```

Ví dụ khi dùng tên miền:

```env
SITE_ADDRESS=shop.example.com
PUBLIC_URL=https://shop.example.com
```

`PUBLIC_URL` là địa chỉ mà trình duyệt sử dụng, bỏ dấu `/` ở cuối. Compose dùng giá trị này để tạo CORS origin, callback Google và URL media. Nếu dùng tệp `.env` cũ, cập nhật hoặc bỏ các giá trị ghi đè `CORS_ORIGIN`, `GOOGLE_REDIRECT_URI`, `GOOGLE_CLIENT_REDIRECT_URI` và `PREFIX_STATIC_ENPOINT`.

- Tạo giá trị riêng cho `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `PAYMENT_API_KEY` và `ADMIN_PASSWORD` bằng `openssl rand -hex 32`. Mật khẩu PostgreSQL và Redis dạng hex có thể dùng trực tiếp trong URL kết nối.
- Điền `ADMIN_EMAIL` cùng thông tin tài khoản Admin. Khi bật profile `crud`, tạo thêm ba giá trị độc lập cho `CRUD_ACCESS_TOKEN_SECRET`, `CRUD_REFRESH_TOKEN_SECRET` và `CRUD_API_KEY`.
- Điền `RESEND_API_KEY` và `EMAIL_FROM` thuộc tên miền gửi đã xác minh để dùng email OTP.
- Điền `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET`. Đăng ký đúng URL `https://shop.example.com/api/auth/google/callback` trong Google Cloud Console. Với HTTP, Google OAuth hỗ trợ callback localhost để thử nghiệm. [Quy tắc callback của Google](https://developers.google.com/identity/protocols/oauth2/web-server#uri-validation)
- Điền các biến `S3_*` của bucket dùng cho media. `S3_ENPOINT` là endpoint S3 API. Trước khi mở cho khách, thử upload và kiểm tra trình duyệt đọc được URL ảnh trả về.
- Nếu dùng SePay, cấu hình webhook tới `https://shop.example.com/api/payment/receiver` và đặt API key khớp `PAYMENT_API_KEY`.

Để chạy thử trên máy có Docker Desktop, đặt `SITE_ADDRESS=:80`, `WEB_BIND_ADDRESS=127.0.0.1`, `HTTP_PORT=8080` và `PUBLIC_URL=http://localhost:8080`. Có thể dùng giá trị giả cho các dịch vụ bên ngoài khi chỉ kiểm tra khởi động và định tuyến.

## Build, migration và khởi tạo dữ liệu

Chạy lệnh sau để triển khai cả hai API. Bỏ `--profile crud` ở các lệnh khi chỉ chạy storefront và API e-commerce.

```bash
docker compose --profile crud config --quiet
docker compose --profile crud up --build --wait --wait-timeout 180
docker compose --profile crud ps
```

API e-commerce tự áp dụng migration Prisma cho PostgreSQL khi khởi động. CRUD áp dụng migration riêng cho SQLite trong volume `crud_data`. Nếu chuyển một SQLite đã được tạo bằng `prisma db push` vào volume, hãy sao lưu, đối chiếu schema hiện có với `crud/prisma/migrations/0_init/migration.sql`, rồi đánh dấu migration `0_init` đã áp dụng trước lần khởi động đầu tiên. [Prisma Migrate baselining](https://www.prisma.io/docs/orm/prisma-migrate/workflows/baselining)

Sau lần khởi động đầu tiên, tạo role, Admin và ngôn ngữ `vi`/`en`, rồi đồng bộ quyền.

```bash
docker compose exec api sh -c 'node dist/initialScript/index.js && node dist/initialScript/create-permissions.js'
```

Có thể chạy lại lệnh khởi tạo. Mật khẩu Admin đã tạo được giữ nguyên. Lệnh đồng bộ quyền lập lại quyền của ba role mặc định theo danh sách endpoint và quy tắc trong script.

Nếu muốn nạp catalog demo, dùng lệnh dưới đây trên cơ sở dữ liệu thử nghiệm mới. Script có bước xóa mềm sản phẩm và thương hiệu ngoài danh mục mẫu.

```bash
docker compose exec api node dist/initialScript/seed-real-products.js
```

## Kiểm tra sau triển khai

```bash
curl -fsS https://shop.example.com/api/health
curl -fsS 'https://shop.example.com/api/products?page=1&limit=10'
curl -fsS 'https://shop.example.com/socket.io/?EIO=4&transport=polling'
curl -fsS http://127.0.0.1:3301/
```

Dùng `http://localhost:8080` khi chạy storefront trên máy local. Kiểm tra đăng nhập Admin và tải lại một trang con trên storefront. Kiểm tra Google OAuth, OTP, upload media và webhook thanh toán bằng cấu hình của VPS trước khi mở cho khách.

Khi cần Swagger, đặt `ENABLE_SWAGGER=true`, chạy `docker compose up -d api`, rồi mở `/api/api/`. Đưa cờ về `false` và chạy lại lệnh cập nhật sau khi kiểm tra.

## Cập nhật và sao lưu

```bash
git pull
docker compose --profile crud up --build --wait --wait-timeout 180
docker compose logs --tail=100 api web
```

Chạy lại script `create-permissions.js` nếu bản cập nhật thay đổi endpoint cần phân quyền. PostgreSQL, Redis, upload cục bộ, SQLite và dữ liệu Caddy nằm trong Docker volumes. Một ví dụ sao lưu PostgreSQL trên VPS Linux:

```bash
mkdir -p "$HOME/backups"
docker compose exec -T postgres sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$HOME/backups/ecom-$(date +%F-%H%M).dump"
```

Lưu bản sao ở nơi riêng với VPS. Khi cần khôi phục, dùng `pg_restore` vào một database trống và kiểm tra dữ liệu trước khi chuyển ứng dụng sang database đó.
