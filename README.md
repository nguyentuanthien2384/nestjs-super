<div align="center">

<br />

<img src="./client/public/favicon.svg" width="84" height="84" alt="Nopiko Ecom Logo" />

# Nopiko Ecom

**Nền tảng thương mại điện tử đa cửa hàng Full-Stack hiện đại — Giao diện tinh gọn, bảo mật đa lớp & thanh toán thời gian thực**

<br />

[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)](https://nestjs.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=1C1917)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?style=for-the-badge&logo=socketdotio&logoColor=white)](https://socket.io/)
[![Docker](https://img.shields.io/badge/Docker_Compose-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![Caddy](https://img.shields.io/badge/Caddy-2_HTTPS-1F88C0?style=for-the-badge&logo=caddy&logoColor=white)](https://caddyserver.com/)

<br />

<p>
  <a href="#-tổng-quan-hệ-sinh-thái">Tổng quan</a> •
  <a href="#-tính-năng-nổi-bật">Tính năng</a> •
  <a href="#-kiến-trúc-hệ-thống">Kiến trúc</a> •
  <a href="#-công-nghệ-sử-dụng">Tech Stack</a> •
  <a href="#-bản-đồ-giao-diện--api">Routes & API</a> •
  <a href="#-hướng-dẫn-cài-đặt--chạy-local">Cài đặt Local</a> •
  <a href="#-triển-khai-production-vps">Triển khai VPS</a>
</p>

</div>

---

> [!TIP]
> **Nopiko Ecom** được xây dựng theo hướng **production-ready monorepo**: kết hợp trải nghiệm mua sắm tối ưu trên trình duyệt (`client/`), lõi API thương mại điện tử chịu tải cao (`ecom/`), reverse proxy tự động HTTPS (`deploy/Caddyfile`) và tuỳ chọn dịch vụ CRUD độc lập (`crud/`).

---

## 📦 Tổng quan hệ sinh thái

Repository được tổ chức thành các phân hệ rõ ràng, sẵn sàng chạy cục bộ hoặc đóng gói toàn bộ bằng Docker Compose:

| Thành phần | Đường dẫn | Vai trò chính | Công nghệ cốt lõi |
| :--- | :--- | :--- | :--- |
| **Storefront & Admin SPA** | [`client/`](./client) | Giao diện mua sắm trực tuyến, giỏ hàng đa shop, theo dõi đơn, hồ sơ 2FA và bảng quản trị 8 phân hệ | React 19, React Router 7, Vite 6, Tailwind CSS 4, Lucide |
| **Core E-Commerce API** | [`ecom/`](./ecom) | API trung tâm xử lý Auth, RBAC động, Catalog đa ngôn ngữ, Redlock tồn kho, BullMQ, Webhook thanh toán & WebSocket | NestJS 11, Prisma 6, PostgreSQL 16, Redis 7, Zod 4 |
| **CRUD Standalone API** | [`crud/`](./crud) | Dịch vụ quản lý User / Post & JWT đa thiết bị chạy độc lập qua Docker Compose `--profile crud` | NestJS 11, Prisma 6, SQLite |
| **Reverse Proxy & TLS** | [`deploy/Caddyfile`](./deploy/Caddyfile) | Phục vụ static SPA, định tuyến `/api/*` (strip prefix), chuyển tiếp `/socket.io/*` và tự động gia hạn HTTPS | Caddy 2 (Alpine) |
| **Orchestration & Deploy** | [`docker-compose.yml`](./docker-compose.yml) | Điều phối PostgreSQL, Redis, API, Web (Caddy) và tuỳ chọn CRUD trên cùng mạng nội bộ | Docker Compose, Healthcheck |
| **Testing Utilities** | [`test/`](./test) & [`test-script.ts`](./test-script.ts) | Script kiểm thử tải và luồng thanh toán/tích hợp | TypeScript / Node.js |

---

## ✨ Tính năng nổi bật

<table>
<tr>
<td width="50%" valign="top">

### 🛍️ Trải nghiệm Storefront & UI/UX
- **Hệ thống thiết kế nhất quán**: Tông nền ấm `#F7F6F3` kết hợp điểm nhấn cam thương hiệu `#EA580C`, typography tiếng Việt sắc nét (`Be Vietnam Pro`), hỗ trợ responsive từ mobile đến desktop.
- **Tìm kiếm Command Palette (`Ctrl K` / `⌘K`)**: Hộp thoại tìm kiếm nhanh gợi ý sản phẩm, danh mục, thương hiệu theo thời gian thực và lưu lịch sử tìm kiếm gần đây.
- **Lọc & sắp xếp thông minh**: Lọc đa tầng theo danh mục cha–con, thương hiệu, khoảng giá (`₫`), sắp xếp theo mới nhất, bán chạy và giá tăng/giảm.
- **Biến thể SKU & Đánh giá đa phương tiện**: Chọn phân loại sản phẩm (màu sắc, kích cỡ, dung lượng…), kiểm tra tồn kho theo từng SKU, xem và gửi đánh giá kèm ảnh/video sau khi nhận hàng.
- **Song ngữ VI / EN tức thì**: Chuyển đổi ngôn ngữ giao diện (`client/src/lib/i18n.ts`) đồng bộ với hệ thống dịch nội dung (`Language`, `ProductTranslation`, `CategoryTranslation`, `BrandTranslation`, `UserTranslation`).

</td>
<td width="50%" valign="top">

### 🔐 Bảo mật, RBAC & Xử lý đồng thời
- **Xác thực đa phương thức**: Đăng nhập Email/Password, xác thực OTP qua Email (**Resend + React Email**), đăng nhập **Google OAuth 2.0** và bảo mật 2 lớp **TOTP 2FA** (`otpauth`).
- **Quản lý phiên theo thiết bị**: Access Token stateless + Refresh Token stateful gắn với từng `Device` (`userAgent`, `ip`, `lastActive`), tự động dọn dẹp token hết hạn bằng Cronjob (`@nestjs/schedule`).
- **Phân quyền động RBAC chi tiết**: Kiểm soát quyền truy cập theo từng cặp `HTTP Method` + `Path` + `Module` cho các vai trò (`ADMIN`, `SELLER`, `CLIENT`) và đồng bộ tự động qua script.
- **Chống bán âm kho (Overselling)**: Khoá phân tán **Redis Redlock** (`OrderRepo`) đảm bảo trừ tồn kho nguyên tử khi nhiều người đặt cùng một SKU tại cùng thời điểm.
- **Hàng đợi & Phòng thủ API**: **BullMQ** tự động huỷ đơn quá hạn thanh toán (`PaymentConsumer`), **Helmet**, **ThrottlerBehindProxyGuard** giới hạn tần suất request, **Pino** ghi log có cấu trúc.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 📊 Cổng quản trị & Người bán (`/admin`)
- **8 tab quản trị phân quyền theo Role/Permission**:
  1. `Products` — Sản phẩm, biến thể & tồn kho SKU
  2. `Orders` — Quản lý đơn hàng & chuyển trạng thái hợp lệ
  3. `Brands` — Thương hiệu & bản dịch đa ngôn ngữ
  4. `Categories` — Cây danh mục đa cấp & bản dịch
  5. `Users` — Quản lý người dùng & trạng thái tài khoản
  6. `Roles` — Vai trò & ma trận phân quyền
  7. `Permissions` — Danh mục API endpoints được bảo vệ
  8. `Languages` — Quản lý ngôn ngữ hệ thống (`vi`, `en`, …)
- **Thư viện Media (`/upload`)**: Upload ảnh/media trực tiếp qua **S3 / S3-compatible Presigned URL** hoặc lưu trữ static tại `/api/media/static`.

</td>
<td width="50%" valign="top">

### ⚡ Đơn hàng & Thanh toán thời gian thực
- **Đặt hàng tách theo Shop**: Hỗ trợ đặt cùng lúc nhiều sản phẩm từ nhiều cửa hàng (`Shop`), lưu snapshot bất biến (`ProductSKUSnapshot`) tại thời điểm mua.
- **Vòng đời đơn hàng chặt chẽ**:
  `PENDING_PAYMENT` → `PENDING_PICKUP` → `PENDING_DELIVERY` → `DELIVERED` *(hoặc `RETURNED` / `CANCELLED`)*.
- **Webhook SePay + Socket.IO Realtime**:
  - Endpoint `POST /payment/receiver` được bảo vệ bởi `PaymentAPIKeyGuard` (`payment-api-key`).
  - Khi giao dịch thành công, hệ thống cập nhật `Payment` / `Order` và phát sự kiện WebSocket `payment` tới đúng phòng người dùng qua namespace `/payment` (đồng bộ đa instance bằng `@socket.io/redis-adapter`).

</td>
</tr>
</table>

---

## 🏗️ Kiến trúc hệ thống

### 1. Sơ đồ tổng thể các dịch vụ (Docker Compose)

```mermaid
flowchart LR
    User(["🌐 Trình duyệt / Client"]) -->|"HTTP :80 / HTTPS :443"| Caddy["🛡️ Caddy 2 Reverse Proxy<br/>(web container)"]

    subgraph Internal["Docker Internal Network"]
        Caddy -->|"/* (SPA & Static Assets)"| SPA["⚛️ React 19 + Vite Build<br/>(/srv)"]
        Caddy -->|"/api/* (strip /api)"| API["🚀 NestJS 11 API<br/>(ecom :3000)"]
        Caddy -->|"/socket.io/*"| WS["🔌 Socket.IO Gateway<br/>(/payment & /chat)"]

        API <-->|"Prisma ORM"| PG[("🐘 PostgreSQL 16<br/>(postgres_data)")]
        API <-->|"Cache / Redlock / BullMQ / WS Adapter"| Redis[("⚡ Redis 7<br/>(redis_data)")]
        WS <--> Redis
    end

    API -->|"Presigned Upload & Static"| S3[("☁️ S3 / Object Storage")]
    API -->|"OTP Email Templates"| Resend["✉️ Resend Mail API"]
    API <-->|"OAuth 2.0"| Google["🔑 Google Identity"]
    SePay["💳 SePay Payment Gateway"] -->|"POST /api/payment/receiver"| Caddy

    Dev(["🛠️ Admin / SSH Tunnel"]) -.->|"127.0.0.1:3301"| CRUD["📦 CRUD API (--profile crud)<br/>NestJS + SQLite"]
```

### 2. Luồng đặt hàng, giữ tồn kho & thanh toán thời gian thực

```mermaid
sequenceDiagram
    actor Buyer as 👤 Người mua
    participant Client as ⚛️ React Client
    participant API as 🚀 NestJS Order/Payment
    participant Redis as ⚡ Redis (Redlock + BullMQ)
    participant DB as 🐘 PostgreSQL
    participant SePay as 💳 SePay Webhook
    participant WS as 🔌 Socket.IO (/payment)

    Buyer->>Client: Nhấn đặt hàng từ giỏ hàng
    Client->>API: POST /api/orders
    API->>Redis: Acquire Redlock trên các SKU liên quan
    API->>DB: Transaction: kiểm tra & trừ stock, tạo Payment (PENDING), Order (PENDING_PAYMENT)
    API->>Redis: Đẩy job CANCEL_PAYMENT vào BullMQ (tự huỷ nếu quá hạn)
    API->>Redis: Release Redlock
    API-->>Client: Trả về paymentId & danh sách đơn hàng

    Note over Buyer,SePay: Người mua chuyển khoản QR theo nội dung giao dịch
    SePay->>API: POST /api/payment/receiver (kèm payment-api-key)
    API->>DB: Lưu PaymentTransaction, cập nhật Payment = SUCCESS & Order = PENDING_PICKUP
    API->>WS: Emit sự kiện "payment" { status: "success" } tới room userId
    WS-->>Client: Cập nhật giao diện thanh toán thành công ngay lập tức
```

---

## 🛠️ Công nghệ sử dụng

<details open>
<summary><strong>Chi tiết Tech Stack theo từng lớp kiến trúc</strong></summary>

| Lớp | Công nghệ & Thư viện | Mục đích sử dụng |
| :--- | :--- | :--- |
| **Frontend (`client/`)** | `React 19`, `React Router 7`, `TypeScript 5.7` | Xây dựng SPA, điều hướng route & bảo vệ trang (`ProtectedRoute`) |
| **UI & Styling** | `Tailwind CSS 4` (`@tailwindcss/vite`), `Lucide React`, `Be Vietnam Pro` | Utility-first styling, hệ thống icon sắc nét, font tối ưu tiếng Việt |
| **HTTP Client** | `Axios` + Interceptors | Tự động đính kèm Bearer token, xử lý refresh token & thông báo toast |
| **Backend (`ecom/`)** | `NestJS 11`, `TypeScript 5.9`, `SWC` | Kiến trúc module hoá, Dependency Injection, Guards/Interceptors/Filters |
| **Validation & API Docs** | `Zod 4`, `nestjs-zod`, `@nestjs/swagger` | Chuẩn hoá DTO, validate dữ liệu đầu vào/ra và sinh OpenAPI docs tự động |
| **ORM & Database** | `Prisma 6`, `PostgreSQL 16`, `SQLite` (`crud/`) | Type-safe query, migration tự động khi container khởi động |
| **Cache, Lock & Queue** | `Redis 7`, `@keyv/redis`, `Redlock`, `BullMQ`, `@nestjs/schedule` | Cache dữ liệu, khoá phân tán trừ tồn kho, job nền huỷ đơn & cronjob |
| **Realtime** | `Socket.IO 4`, `@socket.io/redis-adapter` | Gateway `/payment` và `/chat` có khả năng scale ngang nhiều node |
| **Auth & Security** | `@nestjs/jwt`, `bcrypt`, `otpauth`, `googleapis`, `helmet`, `@nestjs/throttler` | JWT, hash mật khẩu, TOTP 2FA, Google OAuth, HTTP headers & Rate Limiting |
| **Email & Storage** | `Resend`, `@react-email/components`, `@aws-sdk/client-s3`, `s3-request-presigner` | Render email OTP bằng React Email, upload ảnh S3 Presigned URL |
| **Observability & i18n** | `nestjs-pino`, `pino-http`, `nestjs-i18n` | Structured logging và phản hồi thông báo lỗi đa ngôn ngữ (`vi` / `en`) |
| **Infra & Proxy** | `Docker Compose`, `Caddy 2` | Multi-stage Docker build, healthchecks, nén `zstd`/`gzip`, Auto HTTPS |

</details>

---

## 📂 Cấu trúc dự án

```text
nestjs-super/
├── client/                         # Frontend Storefront & Admin Portal (React 19 + Vite 6 + Tailwind 4)
│   ├── public/
│   │   ├── favicon.svg             # Brand favicon Nopiko Ecom
│   │   └── site.webmanifest        # Web App Manifest
│   ├── src/
│   │   ├── components/
│   │   │   ├── admin/              # 8 tab quản trị (Products, Orders, Brands, Categories, Users, Roles, Permissions, Languages)
│   │   │   ├── Layout.tsx          # Header, Search bar, Language switcher, Cart badge, User menu, Footer
│   │   │   ├── SearchModal.tsx     # Hộp thoại tìm kiếm nhanh Ctrl+K / ⌘K
│   │   │   └── ...                 # Pagination, ProductImage, ProtectedRoute, RelatedProducts, StarRating
│   │   ├── contexts/               # AuthContext, CartContext, ToastContext
│   │   ├── lib/                    # http.ts, i18n.ts (VI/EN), format.ts, catalogCache.ts, orderManagement.ts
│   │   ├── pages/                  # HomePage, ProductDetailPage, CartPage, OrdersPage, ProfilePage, AdminPage, Auth...
│   │   ├── types/                  # Định nghĩa kiểu API TypeScript
│   │   ├── index.css               # Tailwind v4 theme & animations
│   │   └── main.tsx                # Khai báo BrowserRouter & toàn bộ routes
│   ├── Dockerfile                  # Multi-stage build (Node 24 -> Caddy 2 runner)
│   └── index.html                  # HTML entry với brand metadata & Google Fonts
│
├── ecom/                           # Backend Core E-Commerce API (NestJS 11 + Prisma + PostgreSQL + Redis)
│   ├── prisma/                     # schema.prisma (20+ models) & migrations
│   ├── initialScript/              # Seed dữ liệu khởi tạo
│   │   ├── index.ts                # Tạo Role mặc định, Admin user, Language (vi/en)
│   │   ├── create-permissions.ts   # Quét routes & đồng bộ Permission cho các Role
│   │   └── seed-real-products.ts   # Nạp catalog sản phẩm, danh mục & thương hiệu mẫu
│   ├── emails/                     # React Email templates
│   └── src/
│       ├── cronjobs/               # RemoveRefreshTokenCronjob
│       ├── i18n/                   # Từ điển thông báo lỗi đa ngôn ngữ (en/, vi/)
│       ├── queues/                 # PaymentConsumer (BullMQ)
│       ├── routes/                 # auth, brand, cart, category, language, media, order, payment, permission, product, profile, review, role, user
│       ├── shared/                 # Config, Guards, Filters, Interceptors, Pipes, Repositories, Services (Prisma, S3, Email, 2FA, Token)
│       └── websockets/             # PaymentGateway, ChatGateway, WebsocketAdapter (Redis)
│
├── crud/                           # Dịch vụ CRUD độc lập (NestJS + Prisma + SQLite)
│   ├── prisma/                     # SQLite schema & migrations
│   └── src/routes/                 # auth, posts
│
├── deploy/
│   └── Caddyfile                   # Cấu hình Reverse Proxy (/api/*, /socket.io/*, SPA fallback)
├── test/                           # Bộ test script bổ trợ
├── .env.production.example         # Mẫu biến môi trường chuẩn cho Docker Compose & Production
├── docker-compose.yml              # Định nghĩa stack: postgres, redis, api, web, crud (profile)
├── DEPLOY.md                       # Hướng dẫn triển khai chi tiết lên VPS
└── README.md                       # Tài liệu tổng quan dự án
```

---

## 🗺️ Bản đồ giao diện & API

### Giao diện Frontend (`client/`)

| Route | Trang | Quyền truy cập | Mô tả chức năng |
| :--- | :--- | :--- | :--- |
| `/` | `HomePage` | Công khai | Banner giới thiệu, danh mục nổi bật, bộ lọc thương hiệu/khoảng giá, sắp xếp & phân trang sản phẩm |
| `/products/:productId` | `ProductDetailPage` | Công khai | Thư viện ảnh, chọn biến thể SKU (màu/size/giá/tồn kho), mô tả chi tiết, đánh giá & sản phẩm liên quan |
| `/cart` | `CartPage` | Đã đăng nhập | Quản lý giỏ hàng nhóm theo Shop, cập nhật số lượng, chọn địa chỉ & đặt hàng |
| `/orders` | `OrdersPage` | Đã đăng nhập | Danh sách đơn mua theo trạng thái, chi tiết snapshot sản phẩm, huỷ đơn & gửi đánh giá |
| `/profile` | `ProfilePage` | Đã đăng nhập | Cập nhật hồ sơ cá nhân, đổi mật khẩu, thiết lập/tắt xác thực 2FA (TOTP QR) |
| `/admin` | `AdminPage` | `ADMIN` / `SELLER` / Có quyền | Bảng điều khiển 8 phân hệ quản trị hiển thị động theo quyền của người dùng |
| `/upload` | `UploadPage` | Hỗ trợ tải ảnh | Tải ảnh lên S3 / Media library và sao chép URL sử dụng |
| `/login`, `/register`, `/forgot-password` | Auth Pages | Công khai | Đăng nhập thường / Google OAuth / 2FA, đăng ký OTP email, khôi phục mật khẩu |
| `/oauth-google-callback` | `OauthPage` | Công khai | Tiếp nhận callback OAuth 2.0 từ Google và lưu phiên đăng nhập |

### API Endpoints chính (`ecom/`)

> [!NOTE]
> Khi chạy qua Caddy (`docker-compose.yml`), toàn bộ API có tiền tố `/api` (ví dụ `GET /api/products`). Khi bật `ENABLE_SWAGGER=true`, tài liệu OpenAPI tương tác có tại `/api/api/`.

| Nhóm Module | Base Path | Chức năng chính |
| :--- | :--- | :--- |
| **System Health** | `/health` | Kiểm tra trạng thái hoạt động của API (`@IsPublic`, `@SkipThrottle`) |
| **Authentication** | `/auth` | Đăng ký, đăng nhập, OTP email, Google OAuth, Refresh Token, Logout, bật/tắt 2FA |
| **Profile & Users** | `/profile`, `/users` | Hồ sơ cá nhân, đổi mật khẩu, quản trị tài khoản người dùng |
| **RBAC & i18n** | `/roles`, `/permissions`, `/languages` | Quản lý vai trò, phân quyền theo HTTP Method + Path và ngôn ngữ hệ thống |
| **Catalog** | `/products`, `/manage-product/products`, `/categories`, `/brands` | Duyệt sản phẩm công khai; CRUD sản phẩm/SKU cho Admin/Seller; danh mục & thương hiệu |
| **Translations** | `/product-translations`, `/category-translations`, `/brand-translations` | Quản lý bản dịch đa ngôn ngữ cho sản phẩm, danh mục, thương hiệu |
| **Cart & Orders** | `/cart`, `/orders`, `/manage-order/orders` | Giỏ hàng, đặt hàng với Redlock, huỷ đơn và quản trị trạng thái đơn cho Shop/Admin |
| **Payment & Review** | `/payment`, `/reviews`, `/media` | Webhook nhận thanh toán SePay (`/payment/receiver`), đánh giá sản phẩm kèm media, upload S3 |
| **WebSockets** | `/payment`, `/chat` | Thông báo thanh toán thành công tức thì và nhắn tin thời gian thực |

<details>
<summary><strong>📊 Mô hình dữ liệu Prisma (<code>ecom/prisma/schema.prisma</code> — 20+ bảng)</strong></summary>

- **Định danh & Bảo mật**: `User`, `UserTranslation`, `Device`, `RefreshToken`, `VerificationCode`, `Role`, `Permission`, `Language`
- **Sản phẩm & Phân loại**: `Product`, `ProductTranslation`, `SKU`, `Category`, `CategoryTranslation`, `Brand`, `BrandTranslation`
- **Mua sắm & Thanh toán**: `CartItem`, `Order`, `ProductSKUSnapshot`, `Payment`, `PaymentTransaction`
- **Tương tác & Thời gian thực**: `Review`, `ReviewMedia`, `Message`, `Websocket`

</details>

---

## 🚀 Hướng dẫn cài đặt & Chạy Local

### Yêu cầu môi trường
- **Cách 1 (Khuyên dùng):** Docker Engine & Docker Compose (hỗ trợ `docker compose up --wait`)
- **Cách 2 (Chạy trực tiếp trên máy dev):** Node.js >= 22 (Docker dùng Node 24), PostgreSQL 16, Redis 7

---

### Cách 1: Chạy toàn bộ hệ thống bằng Docker Compose (Local)

**Bước 1 — Tạo tệp cấu hình `.env` từ mẫu:**

```bash
cp .env.production.example .env
```

Mở `.env` và điều chỉnh nhanh cho môi trường máy cá nhân (Docker Desktop):

```env
SITE_ADDRESS=:80
WEB_BIND_ADDRESS=127.0.0.1
HTTP_PORT=8080
PUBLIC_URL=http://localhost:8080

# Điền mật khẩu và secret (có thể sinh nhanh bằng: openssl rand -hex 32)
POSTGRES_PASSWORD=...
REDIS_PASSWORD=...
ACCESS_TOKEN_SECRET=...
REFRESH_TOKEN_SECRET=...
PAYMENT_API_KEY=...
ADMIN_EMAIL=admin@nopiko.local
ADMIN_PASSWORD=...
```

> [!IMPORTANT]
> Trong file `.env`, các biến có đánh dấu bắt buộc trong [`docker-compose.yml`](./docker-compose.yml) (`RESEND_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `S3_BUCKET_NAME`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_ENPOINT`) cần có giá trị (có thể điền giá trị giữ chỗ nếu chỉ kiểm tra khởi động và giao diện local).

**Bước 2 — Build & khởi chạy các container:**

```bash
# Chạy storefront + ecom API + PostgreSQL + Redis
docker compose up --build --wait --wait-timeout 180

# (Tuỳ chọn) Bật thêm dịch vụ CRUD API (SQLite) tại 127.0.0.1:3301
docker compose --profile crud up --build --wait --wait-timeout 180
```

**Bước 3 — Khởi tạo Role, Admin, Ngôn ngữ & Dữ liệu mẫu:**

```bash
# 1. Tạo Role mặc định, tài khoản Admin và ngôn ngữ vi/en + đồng bộ Permissions
docker compose exec api sh -c "node dist/initialScript/index.js && node dist/initialScript/create-permissions.js"

# 2. (Tuỳ chọn) Nạp danh mục & sản phẩm mẫu cho database thử nghiệm mới
docker compose exec api node dist/initialScript/seed-real-products.js
```

> [!WARNING]
> Script `seed-real-products.js` thực hiện xoá mềm sản phẩm và thương hiệu ngoài danh mục mẫu — chỉ nên chạy trên cơ sở dữ liệu thử nghiệm mới.

**Truy cập ứng dụng:**
- **Storefront & Admin:** `http://localhost:8080`
- **API Healthcheck:** `http://localhost:8080/api/health`
- **Swagger UI** *(khi bật `ENABLE_SWAGGER=true`)*: `http://localhost:8080/api/api/`

---

### Cách 2: Chạy phát triển thủ công (Dev Mode)

<details>
<summary><strong>Mở hướng dẫn chạy từng service riêng lẻ (Backend + Frontend + CRUD)</strong></summary>

#### 1. Backend E-Commerce (`ecom/` — mặc định cổng `3000`)

```bash
cd ecom
npm install
# Cấu hình ecom/.env (DATABASE_URL, REDIS_URL, JWT secrets, S3, Resend, Google OAuth...)
npx prisma migrate deploy
npm run init-seed-data
npm run create-permissions
# (Tuỳ chọn) npm run seed:real-products
npm run start:dev
```

#### 2. Frontend Storefront (`client/` — cổng `3300`)

```bash
cd client
npm install
# Tạo client/.env với VITE_API_URL=http://localhost:3000 (nếu chạy trực tiếp không qua Caddy)
npm run dev
```

#### 3. Dịch vụ CRUD độc lập (`crud/` — tuỳ chọn)

```bash
cd crud
npm install
npx prisma migrate deploy
npm run start:dev
```

</details>

---

## ⚙️ Biến môi trường, Scripts & Kiểm thử

<details>
<summary><strong>Danh sách nhóm biến môi trường chính (<code>.env.production.example</code>)</strong></summary>

| Nhóm | Biến tiêu biểu | Mô tả |
| :--- | :--- | :--- |
| **Domain & Proxy** | `SITE_ADDRESS`, `PUBLIC_URL`, `HTTP_PORT`, `HTTPS_PORT`, `VITE_API_URL` | Địa chỉ phục vụ của Caddy và URL gốc dùng cho CORS / OAuth / Media |
| **Database & Cache** | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `REDIS_PASSWORD` | Thông tin kết nối PostgreSQL 16 và Redis 7 |
| **Auth & Security** | `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `PAYMENT_API_KEY`, `OTP_EXPIRES_IN` | Khoá ký JWT, API key xác thực webhook thanh toán SePay và thời hạn OTP |
| **Admin mặc định** | `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_PHONE_NUMBER` | Thông tin tài khoản Admin khi chạy script khởi tạo lần đầu |
| **Tích hợp ngoài** | `RESEND_API_KEY`, `EMAIL_FROM`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `S3_*` | Gửi email OTP qua Resend, Google OAuth 2.0 và lưu trữ media S3 |
| **Runtime & Docs** | `RUN_MIGRATIONS`, `LOG_TO_FILE`, `ENABLE_SWAGGER`, `TRUST_PROXY` | Tự động migrate khi khởi động, ghi log file, bật/tắt Swagger `/api/api/` |
| **CRUD Profile** | `CRUD_PORT`, `CRUD_ACCESS_TOKEN_SECRET`, `CRUD_REFRESH_TOKEN_SECRET`, `CRUD_API_KEY` | Cấu hình riêng cho container `crud` khi dùng `--profile crud` |

</details>

### Lệnh kiểm tra & phát triển phổ biến

```bash
# Frontend (trong thư mục client/)
npm run dev       # Chạy Vite dev server tại cổng 3300
npm run build     # Kiểm tra TypeScript (tsc -b) & build production
npm run lint      # Kiểm tra ESLint

# Backend (trong thư mục ecom/)
npm run test      # Chạy unit tests với Jest
npm run test:e2e  # Chạy end-to-end tests
npm run lint      # Kiểm tra & tự sửa lỗi ESLint
npm run email:dev # Xem trước giao diện React Email templates
```

---

## 🌐 Triển khai Production (VPS)

Dự án đã tích hợp sẵn quy trình triển khai 1 lệnh lên VPS với **Caddy tự động cấp & gia hạn chứng chỉ SSL/HTTPS**, cấu hình healthcheck, nén `zstd`/`gzip`, quản lý volume dữ liệu và hướng dẫn sao lưu `pg_dump`.

👉 Xem hướng dẫn từng bước chi tiết tại: **[`DEPLOY.md`](./DEPLOY.md)**

---

<div align="center">

<sub>Xây dựng bằng NestJS, React, Prisma, PostgreSQL, Redis & Caddy • **Nopiko Ecom**</sub>

</div>
