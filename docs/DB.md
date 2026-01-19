# Photo Booth Platform Database Schema

PostgreSQL 데이터베이스 스키마 명세서

---

## Overview

### ERD Summary

```
tenants (1) ──< users (N)
tenants (1) ──< stores (N)
stores (1) ──< kiosks (N)
stores (1) ──< frames (N)
stores (1) ──< pricing_policies (1)
kiosks (1) ──< sessions (N)
kiosks (1) ──< device_logs (N)
sessions (1) ── payments (1)
sessions (1) ──< photos (N)
sessions (1) ── renders (1)
sessions (1) ── downloads (1)
```

---

## Tables

### 1. tenants (테넌트/가맹점)

멀티테넌트 지원을 위한 최상위 조직 단위

```sql
CREATE TABLE tenants (
    id VARCHAR(26) PRIMARY KEY,           -- ULID
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_tenants_created_at ON tenants(created_at);
```

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | VARCHAR(26) | N | - | Primary Key (ULID) |
| name | VARCHAR(100) | N | - | 테넌트명 |
| created_at | TIMESTAMPTZ | N | NOW() | 생성일시 |
| updated_at | TIMESTAMPTZ | N | NOW() | 수정일시 |

---

### 2. users (사용자)

관리자 계정 정보

```sql
CREATE TABLE users (
    id VARCHAR(26) PRIMARY KEY,
    tenant_id VARCHAR(26) NOT NULL REFERENCES tenants(id),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'MERCHANT_ADMIN',
    name VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    last_login_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT chk_user_role CHECK (role IN ('SUPER_ADMIN', 'MERCHANT_ADMIN'))
);

-- Indexes
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_users_email ON users(email);
```

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | VARCHAR(26) | N | - | Primary Key (ULID) |
| tenant_id | VARCHAR(26) | N | - | FK → tenants.id |
| email | VARCHAR(255) | N | - | 이메일 (Unique) |
| password_hash | VARCHAR(255) | N | - | 비밀번호 해시 (bcrypt) |
| role | VARCHAR(20) | N | MERCHANT_ADMIN | 권한 |
| name | VARCHAR(100) | Y | - | 사용자명 |
| is_active | BOOLEAN | N | TRUE | 활성화 여부 |
| last_login_at | TIMESTAMPTZ | Y | - | 마지막 로그인 |
| created_at | TIMESTAMPTZ | N | NOW() | 생성일시 |
| updated_at | TIMESTAMPTZ | N | NOW() | 수정일시 |

**Role Types**
- `SUPER_ADMIN`: 전체 플랫폼 관리자
- `MERCHANT_ADMIN`: 테넌트 관리자

---

### 3. stores (매장)

실제 운영 매장 정보

```sql
CREATE TABLE stores (
    id VARCHAR(26) PRIMARY KEY,
    tenant_id VARCHAR(26) NOT NULL REFERENCES tenants(id),
    name VARCHAR(100) NOT NULL,
    address VARCHAR(500),
    timezone VARCHAR(50) DEFAULT 'Asia/Seoul',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_stores_tenant_id ON stores(tenant_id);
CREATE INDEX idx_stores_is_active ON stores(is_active);
```

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | VARCHAR(26) | N | - | Primary Key (ULID) |
| tenant_id | VARCHAR(26) | N | - | FK → tenants.id |
| name | VARCHAR(100) | N | - | 매장명 |
| address | VARCHAR(500) | Y | - | 주소 |
| timezone | VARCHAR(50) | N | Asia/Seoul | 타임존 |
| is_active | BOOLEAN | N | TRUE | 활성화 여부 |
| created_at | TIMESTAMPTZ | N | NOW() | 생성일시 |
| updated_at | TIMESTAMPTZ | N | NOW() | 수정일시 |

---

### 4. kiosks (키오스크)

현장 키오스크 기기 정보

```sql
CREATE TABLE kiosks (
    id VARCHAR(26) PRIMARY KEY,
    store_id VARCHAR(26) NOT NULL REFERENCES stores(id),
    name VARCHAR(100) NOT NULL,
    location_note VARCHAR(200),
    kiosk_token_hash VARCHAR(255) NOT NULL UNIQUE,
    is_active BOOLEAN DEFAULT TRUE,
    last_seen_at TIMESTAMP WITH TIME ZONE,
    last_status VARCHAR(20),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT chk_kiosk_status CHECK (
        last_status IS NULL OR
        last_status IN ('IDLE', 'PAYING', 'CAPTURING', 'RENDERING', 'PRINTING', 'ERROR')
    )
);

-- Indexes
CREATE INDEX idx_kiosks_store_id ON kiosks(store_id);
CREATE INDEX idx_kiosks_token_hash ON kiosks(kiosk_token_hash);
CREATE INDEX idx_kiosks_last_seen_at ON kiosks(last_seen_at);
```

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | VARCHAR(26) | N | - | Primary Key (ULID) |
| store_id | VARCHAR(26) | N | - | FK → stores.id |
| name | VARCHAR(100) | N | - | 키오스크명 |
| location_note | VARCHAR(200) | Y | - | 위치 메모 |
| kiosk_token_hash | VARCHAR(255) | N | - | 인증 토큰 해시 (Unique) |
| is_active | BOOLEAN | N | TRUE | 활성화 여부 |
| last_seen_at | TIMESTAMPTZ | Y | - | 마지막 통신 시각 |
| last_status | VARCHAR(20) | Y | - | 마지막 상태 |
| created_at | TIMESTAMPTZ | N | NOW() | 생성일시 |
| updated_at | TIMESTAMPTZ | N | NOW() | 수정일시 |

**Status Types**
- `IDLE`: 대기 중
- `PAYING`: 결제 진행 중
- `CAPTURING`: 촬영 중
- `RENDERING`: 합성 중
- `PRINTING`: 출력 중
- `ERROR`: 오류 상태

---

### 5. frames (프레임 템플릿)

사진 프레임 템플릿 정보

```sql
CREATE TABLE frames (
    id VARCHAR(26) PRIMARY KEY,
    store_id VARCHAR(26) NOT NULL REFERENCES stores(id),
    name VARCHAR(100) NOT NULL,
    version INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT TRUE,
    price_override INTEGER,               -- NULL이면 정책 가격 사용
    overlay_url VARCHAR(500) NOT NULL,
    thumbnail_url VARCHAR(500) NOT NULL,
    meta_json JSONB NOT NULL,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_frames_store_id ON frames(store_id);
CREATE INDEX idx_frames_is_active ON frames(is_active);
CREATE INDEX idx_frames_sort_order ON frames(sort_order);
```

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | VARCHAR(26) | N | - | Primary Key (ULID) |
| store_id | VARCHAR(26) | N | - | FK → stores.id |
| name | VARCHAR(100) | N | - | 프레임명 |
| version | INTEGER | N | 1 | 버전 |
| is_active | BOOLEAN | N | TRUE | 활성화 여부 |
| price_override | INTEGER | Y | - | 가격 오버라이드 (원) |
| overlay_url | VARCHAR(500) | N | - | 오버레이 이미지 URL |
| thumbnail_url | VARCHAR(500) | N | - | 썸네일 URL |
| meta_json | JSONB | N | - | 메타 정보 (좌표 등) |
| sort_order | INTEGER | N | 0 | 정렬 순서 |
| created_at | TIMESTAMPTZ | N | NOW() | 생성일시 |
| updated_at | TIMESTAMPTZ | N | NOW() | 수정일시 |

**meta_json Structure**
```json
{
  "printSize": {
    "width": 1200,
    "height": 1800,
    "dpi": 300
  },
  "slots": [
    { "x": 50, "y": 50, "width": 500, "height": 375 },
    { "x": 650, "y": 50, "width": 500, "height": 375 },
    { "x": 50, "y": 475, "width": 500, "height": 375 },
    { "x": 650, "y": 475, "width": 500, "height": 375 }
  ],
  "logoPosition": { "x": 600, "y": 1700 },
  "datePosition": { "x": 100, "y": 1750 }
}
```

---

### 6. pricing_policies (가격 정책)

매장별 가격 및 정책 설정

```sql
CREATE TABLE pricing_policies (
    id VARCHAR(26) PRIMARY KEY,
    store_id VARCHAR(26) NOT NULL UNIQUE REFERENCES stores(id),
    base_price INTEGER NOT NULL DEFAULT 4000,
    retake_limit INTEGER NOT NULL DEFAULT 1,
    download_expire_hours INTEGER NOT NULL DEFAULT 24,
    session_timeout_sec INTEGER NOT NULL DEFAULT 180,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT chk_base_price_positive CHECK (base_price >= 0),
    CONSTRAINT chk_retake_limit_range CHECK (retake_limit >= 0 AND retake_limit <= 5),
    CONSTRAINT chk_expire_hours_range CHECK (download_expire_hours >= 1 AND download_expire_hours <= 168),
    CONSTRAINT chk_timeout_range CHECK (session_timeout_sec >= 60 AND session_timeout_sec <= 600)
);

-- Indexes
CREATE UNIQUE INDEX idx_pricing_policies_store_id ON pricing_policies(store_id);
```

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | VARCHAR(26) | N | - | Primary Key (ULID) |
| store_id | VARCHAR(26) | N | - | FK → stores.id (Unique) |
| base_price | INTEGER | N | 4000 | 기본 가격 (원) |
| retake_limit | INTEGER | N | 1 | 재촬영 횟수 제한 |
| download_expire_hours | INTEGER | N | 24 | 다운로드 만료 시간 |
| session_timeout_sec | INTEGER | N | 180 | 세션 타임아웃 (초) |
| created_at | TIMESTAMPTZ | N | NOW() | 생성일시 |
| updated_at | TIMESTAMPTZ | N | NOW() | 수정일시 |

---

### 7. sessions (세션/주문)

촬영 세션 (주문) 정보

```sql
CREATE TABLE sessions (
    id VARCHAR(26) PRIMARY KEY,
    kiosk_id VARCHAR(26) NOT NULL REFERENCES kiosks(id),
    store_id VARCHAR(26) NOT NULL REFERENCES stores(id),
    frame_id VARCHAR(26) NOT NULL REFERENCES frames(id),
    status VARCHAR(20) NOT NULL DEFAULT 'CREATED',
    amount INTEGER NOT NULL,
    retake_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT chk_session_status CHECK (
        status IN ('CREATED', 'PAID', 'CAPTURING', 'RENDERED', 'PRINTED', 'COMPLETED', 'CANCELED', 'ERROR')
    )
);

-- Indexes
CREATE INDEX idx_sessions_kiosk_id ON sessions(kiosk_id);
CREATE INDEX idx_sessions_store_id ON sessions(store_id);
CREATE INDEX idx_sessions_status ON sessions(status);
CREATE INDEX idx_sessions_created_at ON sessions(created_at DESC);
CREATE INDEX idx_sessions_kiosk_created ON sessions(kiosk_id, created_at DESC);
```

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | VARCHAR(26) | N | - | Primary Key (ULID) |
| kiosk_id | VARCHAR(26) | N | - | FK → kiosks.id |
| store_id | VARCHAR(26) | N | - | FK → stores.id |
| frame_id | VARCHAR(26) | N | - | FK → frames.id |
| status | VARCHAR(20) | N | CREATED | 세션 상태 |
| amount | INTEGER | N | - | 결제 금액 (원) |
| retake_count | INTEGER | N | 0 | 재촬영 횟수 |
| created_at | TIMESTAMPTZ | N | NOW() | 생성일시 |
| updated_at | TIMESTAMPTZ | N | NOW() | 수정일시 |

**Session Status Flow**
```
CREATED → PAID → CAPTURING → RENDERED → PRINTED → COMPLETED
    ↓        ↓        ↓           ↓          ↓
 CANCELED  ERROR    ERROR      ERROR      ERROR
```

---

### 8. payments (결제)

결제 정보

```sql
CREATE TABLE payments (
    id VARCHAR(26) PRIMARY KEY,
    session_id VARCHAR(26) NOT NULL UNIQUE REFERENCES sessions(id),
    method VARCHAR(20),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    amount INTEGER NOT NULL,
    provider_tx_id VARCHAR(100),
    paid_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT chk_payment_method CHECK (
        method IS NULL OR method IN ('MOCK', 'CARD', 'CASH', 'DEVICE')
    ),
    CONSTRAINT chk_payment_status CHECK (
        status IN ('PENDING', 'PAID', 'FAILED', 'CANCELED', 'REFUNDED')
    )
);

-- Indexes
CREATE UNIQUE INDEX idx_payments_session_id ON payments(session_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_paid_at ON payments(paid_at);
```

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | VARCHAR(26) | N | - | Primary Key (ULID) |
| session_id | VARCHAR(26) | N | - | FK → sessions.id (Unique) |
| method | VARCHAR(20) | Y | - | 결제 수단 |
| status | VARCHAR(20) | N | PENDING | 결제 상태 |
| amount | INTEGER | N | - | 결제 금액 (원) |
| provider_tx_id | VARCHAR(100) | Y | - | PG 거래 ID |
| paid_at | TIMESTAMPTZ | Y | - | 결제 완료 시각 |
| created_at | TIMESTAMPTZ | N | NOW() | 생성일시 |
| updated_at | TIMESTAMPTZ | N | NOW() | 수정일시 |

**Payment Methods**
- `MOCK`: 모의 결제 (개발용)
- `CARD`: 카드 결제
- `CASH`: 현금 결제
- `DEVICE`: 장치 연동 결제

---

### 9. photos (촬영 사진)

촬영된 개별 사진 정보

```sql
CREATE TABLE photos (
    id VARCHAR(26) PRIMARY KEY,
    session_id VARCHAR(26) NOT NULL REFERENCES sessions(id),
    idx INTEGER NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT chk_photo_idx CHECK (idx >= 1 AND idx <= 4),
    CONSTRAINT uq_session_photo_idx UNIQUE (session_id, idx)
);

-- Indexes
CREATE INDEX idx_photos_session_id ON photos(session_id);
```

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | VARCHAR(26) | N | - | Primary Key (ULID) |
| session_id | VARCHAR(26) | N | - | FK → sessions.id |
| idx | INTEGER | N | - | 사진 순서 (1~4) |
| image_url | VARCHAR(500) | N | - | 이미지 URL |
| created_at | TIMESTAMPTZ | N | NOW() | 생성일시 |

---

### 10. renders (렌더링 결과)

합성된 최종 이미지 정보

```sql
CREATE TABLE renders (
    id VARCHAR(26) PRIMARY KEY,
    session_id VARCHAR(26) NOT NULL UNIQUE REFERENCES sessions(id),
    final_image_url VARCHAR(500) NOT NULL,
    final_pdf_url VARCHAR(500) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE UNIQUE INDEX idx_renders_session_id ON renders(session_id);
```

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | VARCHAR(26) | N | - | Primary Key (ULID) |
| session_id | VARCHAR(26) | N | - | FK → sessions.id (Unique) |
| final_image_url | VARCHAR(500) | N | - | 최종 이미지 URL |
| final_pdf_url | VARCHAR(500) | N | - | 최종 PDF URL |
| created_at | TIMESTAMPTZ | N | NOW() | 생성일시 |

---

### 11. downloads (다운로드 링크)

QR 다운로드 토큰 및 만료 정보

```sql
CREATE TABLE downloads (
    id VARCHAR(26) PRIMARY KEY,
    session_id VARCHAR(26) NOT NULL UNIQUE REFERENCES sessions(id),
    token VARCHAR(50) NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    download_count INTEGER DEFAULT 0,
    max_downloads INTEGER,                -- NULL이면 무제한
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE UNIQUE INDEX idx_downloads_session_id ON downloads(session_id);
CREATE UNIQUE INDEX idx_downloads_token ON downloads(token);
CREATE INDEX idx_downloads_expires_at ON downloads(expires_at);
```

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | VARCHAR(26) | N | - | Primary Key (ULID) |
| session_id | VARCHAR(26) | N | - | FK → sessions.id (Unique) |
| token | VARCHAR(50) | N | - | 다운로드 토큰 (Unique) |
| expires_at | TIMESTAMPTZ | N | - | 만료 시각 |
| download_count | INTEGER | N | 0 | 다운로드 횟수 |
| max_downloads | INTEGER | Y | - | 최대 다운로드 횟수 |
| created_at | TIMESTAMPTZ | N | NOW() | 생성일시 |

---

### 12. device_logs (장치 로그)

키오스크 장치 로그

```sql
CREATE TABLE device_logs (
    id VARCHAR(26) PRIMARY KEY,
    kiosk_id VARCHAR(26) NOT NULL REFERENCES kiosks(id),
    level VARCHAR(10) NOT NULL DEFAULT 'INFO',
    code VARCHAR(50),
    message TEXT NOT NULL,
    meta_json JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT chk_log_level CHECK (level IN ('DEBUG', 'INFO', 'WARN', 'ERROR'))
);

-- Indexes
CREATE INDEX idx_device_logs_kiosk_id ON device_logs(kiosk_id);
CREATE INDEX idx_device_logs_level ON device_logs(level);
CREATE INDEX idx_device_logs_created_at ON device_logs(created_at DESC);
CREATE INDEX idx_device_logs_kiosk_created ON device_logs(kiosk_id, created_at DESC);

-- Partitioning (optional, for high-volume)
-- CREATE TABLE device_logs (...) PARTITION BY RANGE (created_at);
```

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | VARCHAR(26) | N | - | Primary Key (ULID) |
| kiosk_id | VARCHAR(26) | N | - | FK → kiosks.id |
| level | VARCHAR(10) | N | INFO | 로그 레벨 |
| code | VARCHAR(50) | Y | - | 에러/이벤트 코드 |
| message | TEXT | N | - | 로그 메시지 |
| meta_json | JSONB | Y | - | 추가 메타데이터 |
| created_at | TIMESTAMPTZ | N | NOW() | 생성일시 |

**Log Levels**
- `DEBUG`: 디버그 정보
- `INFO`: 일반 정보
- `WARN`: 경고
- `ERROR`: 오류

**Common Error Codes**
- `PRINTER_PAPER_JAM`: 프린터 용지 걸림
- `PRINTER_OUT_OF_PAPER`: 용지 부족
- `PRINTER_OFFLINE`: 프린터 오프라인
- `CAMERA_NOT_FOUND`: 카메라 미감지
- `PAYMENT_TIMEOUT`: 결제 타임아웃
- `NETWORK_ERROR`: 네트워크 오류

---

## Prisma Schema

```prisma
// schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Tenant {
  id        String   @id @default(cuid())
  name      String   @db.VarChar(100)
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  users  User[]
  stores Store[]

  @@map("tenants")
}

model User {
  id           String    @id @default(cuid())
  tenantId     String    @map("tenant_id")
  email        String    @unique @db.VarChar(255)
  passwordHash String    @map("password_hash") @db.VarChar(255)
  role         String    @default("MERCHANT_ADMIN") @db.VarChar(20)
  name         String?   @db.VarChar(100)
  isActive     Boolean   @default(true) @map("is_active")
  lastLoginAt  DateTime? @map("last_login_at")
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")

  tenant Tenant @relation(fields: [tenantId], references: [id])

  @@index([tenantId])
  @@map("users")
}

model Store {
  id        String   @id @default(cuid())
  tenantId  String   @map("tenant_id")
  name      String   @db.VarChar(100)
  address   String?  @db.VarChar(500)
  timezone  String   @default("Asia/Seoul") @db.VarChar(50)
  isActive  Boolean  @default(true) @map("is_active")
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  tenant        Tenant          @relation(fields: [tenantId], references: [id])
  kiosks        Kiosk[]
  frames        Frame[]
  pricingPolicy PricingPolicy?
  sessions      Session[]

  @@index([tenantId])
  @@map("stores")
}

model Kiosk {
  id             String    @id @default(cuid())
  storeId        String    @map("store_id")
  name           String    @db.VarChar(100)
  locationNote   String?   @map("location_note") @db.VarChar(200)
  kioskTokenHash String    @unique @map("kiosk_token_hash") @db.VarChar(255)
  isActive       Boolean   @default(true) @map("is_active")
  lastSeenAt     DateTime? @map("last_seen_at")
  lastStatus     String?   @map("last_status") @db.VarChar(20)
  createdAt      DateTime  @default(now()) @map("created_at")
  updatedAt      DateTime  @updatedAt @map("updated_at")

  store      Store       @relation(fields: [storeId], references: [id])
  sessions   Session[]
  deviceLogs DeviceLog[]

  @@index([storeId])
  @@map("kiosks")
}

model Frame {
  id            String   @id @default(cuid())
  storeId       String   @map("store_id")
  name          String   @db.VarChar(100)
  version       Int      @default(1)
  isActive      Boolean  @default(true) @map("is_active")
  priceOverride Int?     @map("price_override")
  overlayUrl    String   @map("overlay_url") @db.VarChar(500)
  thumbnailUrl  String   @map("thumbnail_url") @db.VarChar(500)
  metaJson      Json     @map("meta_json")
  sortOrder     Int      @default(0) @map("sort_order")
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  store    Store     @relation(fields: [storeId], references: [id])
  sessions Session[]

  @@index([storeId])
  @@map("frames")
}

model PricingPolicy {
  id                  String   @id @default(cuid())
  storeId             String   @unique @map("store_id")
  basePrice           Int      @default(4000) @map("base_price")
  retakeLimit         Int      @default(1) @map("retake_limit")
  downloadExpireHours Int      @default(24) @map("download_expire_hours")
  sessionTimeoutSec   Int      @default(180) @map("session_timeout_sec")
  createdAt           DateTime @default(now()) @map("created_at")
  updatedAt           DateTime @updatedAt @map("updated_at")

  store Store @relation(fields: [storeId], references: [id])

  @@map("pricing_policies")
}

model Session {
  id          String   @id @default(cuid())
  kioskId     String   @map("kiosk_id")
  storeId     String   @map("store_id")
  frameId     String   @map("frame_id")
  status      String   @default("CREATED") @db.VarChar(20)
  amount      Int
  retakeCount Int      @default(0) @map("retake_count")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  kiosk    Kiosk     @relation(fields: [kioskId], references: [id])
  store    Store     @relation(fields: [storeId], references: [id])
  frame    Frame     @relation(fields: [frameId], references: [id])
  payment  Payment?
  photos   Photo[]
  render   Render?
  download Download?

  @@index([kioskId])
  @@index([storeId])
  @@index([createdAt(sort: Desc)])
  @@map("sessions")
}

model Payment {
  id           String    @id @default(cuid())
  sessionId    String    @unique @map("session_id")
  method       String?   @db.VarChar(20)
  status       String    @default("PENDING") @db.VarChar(20)
  amount       Int
  providerTxId String?   @map("provider_tx_id") @db.VarChar(100)
  paidAt       DateTime? @map("paid_at")
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")

  session Session @relation(fields: [sessionId], references: [id])

  @@map("payments")
}

model Photo {
  id        String   @id @default(cuid())
  sessionId String   @map("session_id")
  idx       Int
  imageUrl  String   @map("image_url") @db.VarChar(500)
  createdAt DateTime @default(now()) @map("created_at")

  session Session @relation(fields: [sessionId], references: [id])

  @@unique([sessionId, idx])
  @@index([sessionId])
  @@map("photos")
}

model Render {
  id            String   @id @default(cuid())
  sessionId     String   @unique @map("session_id")
  finalImageUrl String   @map("final_image_url") @db.VarChar(500)
  finalPdfUrl   String   @map("final_pdf_url") @db.VarChar(500)
  createdAt     DateTime @default(now()) @map("created_at")

  session Session @relation(fields: [sessionId], references: [id])

  @@map("renders")
}

model Download {
  id            String   @id @default(cuid())
  sessionId     String   @unique @map("session_id")
  token         String   @unique @db.VarChar(50)
  expiresAt     DateTime @map("expires_at")
  downloadCount Int      @default(0) @map("download_count")
  maxDownloads  Int?     @map("max_downloads")
  createdAt     DateTime @default(now()) @map("created_at")

  session Session @relation(fields: [sessionId], references: [id])

  @@index([expiresAt])
  @@map("downloads")
}

model DeviceLog {
  id        String   @id @default(cuid())
  kioskId   String   @map("kiosk_id")
  level     String   @default("INFO") @db.VarChar(10)
  code      String?  @db.VarChar(50)
  message   String
  metaJson  Json?    @map("meta_json")
  createdAt DateTime @default(now()) @map("created_at")

  kiosk Kiosk @relation(fields: [kioskId], references: [id])

  @@index([kioskId])
  @@index([createdAt(sort: Desc)])
  @@map("device_logs")
}
```

---

## Migration Commands

```bash
# Prisma 마이그레이션 생성
npx prisma migrate dev --name init

# 프로덕션 마이그레이션 적용
npx prisma migrate deploy

# 스키마 동기화 (개발용)
npx prisma db push

# Prisma Client 생성
npx prisma generate
```

---

## Seed Data

```typescript
// prisma/seed.ts
import { PrismaClient } from '@prisma/client';
import { hash } from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  // Create default tenant
  const tenant = await prisma.tenant.create({
    data: {
      name: 'Default Tenant',
    },
  });

  // Create admin user
  const passwordHash = await hash('admin123!', 10);
  await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email: 'admin@example.com',
      passwordHash,
      role: 'SUPER_ADMIN',
      name: 'System Admin',
    },
  });

  // Create demo store
  const store = await prisma.store.create({
    data: {
      tenantId: tenant.id,
      name: 'Demo Store',
      address: '서울시 강남구',
    },
  });

  // Create pricing policy
  await prisma.pricingPolicy.create({
    data: {
      storeId: store.id,
      basePrice: 4000,
      retakeLimit: 1,
      downloadExpireHours: 24,
      sessionTimeoutSec: 180,
    },
  });

  console.log('Seed completed');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```
