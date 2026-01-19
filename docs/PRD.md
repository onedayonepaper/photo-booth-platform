# Photo Booth Platform PRD (Product Requirements Document)

네컷 무인사진관(포토부스) SaaS + 키오스크 플랫폼

---

## 0) 제품 정의 (MVP → 상용 확장)

### 목표

- **키오스크에서 4컷 촬영 → 프레임 합성 → QR 다운로드 제공**
- 운영자는 **관리자 웹에서 프레임/가격/키오스크 설정/로그**를 관리
- 장치(프린터/DSLR/지폐기/카드결제)는 **Device Agent 어댑터**로 분리

### MVP 범위 (2~3주 내 가능)

- 촬영: 웹캠(브라우저) 기반
- 결제: 모의결제(상태만 PAID로 전환)
- 출력: "PDF 다운로드"로 대체
- QR: 다운로드 링크 발급(만료 포함)
- 관리자: 프레임 업로드/가격 설정/키오스크 등록/로그 조회

### V1(납품/현장 확장)

- DSLR/프린터(DNP)/지폐기/카드결제기 연동
- 원격 업데이트/원격 상태 모니터링
- 프랜차이즈(여러 매장/다수 키오스크) 지원

---

## 1) 사용자/권한 모델

- **SUPER_ADMIN**: 플랫폼 운영자(전체 테넌트/매장 관리)
- **MERCHANT_ADMIN**: 매장/프랜차이즈 운영자(키오스크/프레임/가격/로그)
- **KIOSK**: 현장 기기(주문 생성/촬영 업로드/상태 송수신)

> DB 설계는 "테넌트(가맹점) + 매장 + 키오스크" 3단으로 잡아두면 확장 편함.

---

## 2) 핵심 유저 플로우

### 키오스크(고객)

1. 시작 화면(언어/공지)
2. 프레임 선택(썸네일)
3. 옵션 선택(인화 타입/컷 수 고정 4, 배경색, 로고 노출 등)
4. 결제(모의/실결제)
5. 촬영 안내(카운트다운) → 4장 촬영
6. 결과 확인(재촬영 1회 제한 옵션)
7. 합성/렌더(PNG+PDF)
8. 출력(프린터 or PDF 저장) + QR 제공(휴대폰 다운로드)
9. 완료/초기화

### 관리자(운영자)

- 매장/키오스크 등록
- 프레임 템플릿 업로드/버전관리/활성화
- 가격/세션 제한/재촬영 제한/만료시간 설정
- 주문/결제/다운로드 로그 조회
- 키오스크 상태(온라인/오프라인, 마지막 핑) 모니터링

### Device Agent(현장 프로그램)

- 장치 드라이버 연결(카메라/프린터/지폐기/결제기)
- 서버와 WebSocket(MQTT 대체 가능)로 상태 보고/명령 수신
- 오프라인 큐(네트워크 끊겨도 주문/출력 보전)

---

## 3) 기능 명세(PRD)

### 3.1 키오스크 앱 기능

#### K-01. 키오스크 인증/등록

- 키오스크 설치 시 발급된 `kiosk_token`으로 서버에 등록/인증
- 서버는 키오스크에 설정(가격/프레임 목록/제한)을 내려줌

#### K-02. 프레임 선택 UI

- 프레임은 "활성화된 것만" 노출
- 프레임은 썸네일/미리보기/가격 표시 가능

#### K-03. 세션 생성 및 결제 흐름

- 세션(주문) 생성 → 결제 상태 `PENDING`
- MVP: `/payments/mock`로 `PAID` 전환
- V1: PG 연동(카드), 지폐기/현금이면 Device Agent가 `PAID` 이벤트 전송

#### K-04. 촬영(웹캠/DSLR 추상화)

- 촬영 4장, 촬영 간 인터벌(예: 2초)
- 촬영 중간 프리뷰/가이드 오버레이
- 결과 미리보기(4장)

#### K-05. 합성/렌더링

- 입력: 원본 4장 + 프레임 PNG(투명) + 로고/텍스트(날짜/매장명)
- 출력: `final_image.png` + `final_print.pdf`
- 렌더는 서버에서(표준화) 또는 로컬에서(속도) 옵션
  - MVP 추천: **서버 렌더(일관성/배포 쉬움)**

#### K-06. QR 다운로드/만료

- QR은 `download_url`을 담음(만료 기본 24시간)
- 다운로드는 1회/무제한 옵션 제공

#### K-07. 상태 전송(모니터링)

- 온라인 핑: 30초마다
- 현재 화면/세션 상태/에러코드 보고

---

### 3.2 관리자 웹 기능

#### A-01. 로그인/권한

- 이메일/비번(또는 SSO는 후순위)
- MERCHANT_ADMIN은 자기 테넌트만 접근

#### A-02. 매장/키오스크 관리

- 매장 생성/수정
- 키오스크 생성: 이름, 위치, 토큰 발급, 활성/비활성

#### A-03. 프레임 관리(중요)

- 프레임 업로드:
  - `overlay.png` (투명 PNG)
  - `thumbnail.jpg/png`
  - `meta.json`(컷 위치 좌표, 출력 사이즈, DPI)
- 버전/활성화/우선순위

#### A-04. 가격/정책 설정

- 기본 가격
- 재촬영 횟수
- 다운로드 만료 시간
- 세션 타임아웃(대기 화면 복귀)

#### A-05. 주문/결제/다운로드 로그

- 날짜 필터, 키오스크 필터
- 주문 상태, 결제 상태, 다운로드 횟수
- 에러 로그(프린터 오류 등)

---

### 3.3 Device Agent 기능(현장 연동)

#### D-01. 서버 연결

- WebSocket 연결(인증: kiosk_token)
- 명령 수신: PRINT, CAPTURE, RESTART_APP, UPDATE_CONFIG

#### D-02. 프린터 출력

- 서버에서 내려준 PDF를 받아 출력
- 출력 상태/오류를 서버에 보고

#### D-03. 결제/현금 장치(옵션)

- 결제 완료 이벤트를 서버에 전달: `PAYMENT_CONFIRMED`

---

## 4) API 목록 (REST + WebSocket)

### 4.1 인증/테넌트

#### POST /api/auth/login

- req: `{ email, password }`
- res: `{ accessToken, refreshToken, user }`

#### GET /api/me

- res: `{ user, tenant, roles }`

---

### 4.2 매장/키오스크(관리자)

#### POST /api/stores

#### GET /api/stores

#### PATCH /api/stores/:storeId

#### POST /api/kiosks

- res: `{ kioskId, kioskToken }` (토큰 1회 노출 옵션)

#### GET /api/kiosks?storeId=

#### PATCH /api/kiosks/:kioskId

---

### 4.3 프레임(관리자)

#### POST /api/frames

- multipart 업로드: overlay, thumbnail, meta
- res: `{ frameId }`

#### GET /api/frames?storeId=

#### PATCH /api/frames/:frameId (활성/가격/우선순위/버전)

---

### 4.4 키오스크 런타임

#### POST /api/kiosk/bootstrap

- header: `X-KIOSK-TOKEN`
- res: `{ kiosk, store, activeFrames, pricingPolicy }`

#### POST /api/sessions

- header: `X-KIOSK-TOKEN`
- req: `{ frameId }`
- res: `{ sessionId, payment: { status, amount } }`

#### POST /api/payments/mock

- header: `X-KIOSK-TOKEN`
- req: `{ sessionId }`
- res: `{ paymentStatus: "PAID" }`

#### POST /api/sessions/:sessionId/photos

- header: `X-KIOSK-TOKEN`
- multipart: photo1..photo4
- res: `{ uploaded: true }`

#### POST /api/sessions/:sessionId/render

- header: `X-KIOSK-TOKEN`
- res: `{ finalImageUrl, finalPdfUrl, downloadQrUrl, expiresAt }`

#### GET /d/:downloadToken

- 다운로드 페이지(모바일 최적)

#### GET /api/downloads/:downloadToken/file

- 실제 파일 스트림(권한/만료 체크)

---

### 4.5 로그/모니터링

#### POST /api/kiosk/heartbeat

- header: `X-KIOSK-TOKEN`
- req: `{ status: "IDLE|PAYING|CAPTURING|RENDERING|PRINTING|ERROR", errorCode?, meta? }`

#### GET /api/admin/orders?from&to&storeId&kioskId

#### GET /api/admin/kiosks/health

---

### 4.6 WebSocket (Device Agent 및 Kiosk 실시간)

- ws endpoint: `/ws`
- auth: kiosk_token

#### events (client → server)

- `heartbeat`
- `paymentConfirmed` (현금/장치 결제)
- `printStatus`

#### events (server → client)

- `print` `{ sessionId, pdfUrl }`
- `configUpdated`
- `restart`

---

## 5) DB 스키마 (PostgreSQL 기준)

### tenants

- id (pk)
- name
- created_at

### users

- id (pk)
- tenant_id (fk)
- email (unique)
- password_hash
- role (SUPER_ADMIN|MERCHANT_ADMIN)
- created_at

### stores

- id (pk)
- tenant_id (fk)
- name
- address (nullable)
- timezone (default Asia/Seoul)
- created_at

### kiosks

- id (pk)
- store_id (fk)
- name
- location_note (nullable)
- kiosk_token_hash (unique)
- is_active (bool)
- last_seen_at (nullable)
- last_status (nullable)
- created_at

### frames

- id (pk)
- store_id (fk)
- name
- version (int default 1)
- is_active (bool)
- price_override (int nullable) // 없으면 store policy 가격
- overlay_url
- thumbnail_url
- meta_json (jsonb) // 컷 좌표, 출력 크기, DPI
- sort_order (int default 0)
- created_at

### pricing_policies

- id (pk)
- store_id (fk, unique)
- base_price (int)
- retake_limit (int default 1)
- download_expire_hours (int default 24)
- session_timeout_sec (int default 180)
- created_at
- updated_at

### sessions

- id (pk)
- kiosk_id (fk)
- store_id (fk)
- frame_id (fk)
- status (CREATED|PAID|CAPTURING|RENDERED|PRINTED|COMPLETED|CANCELED|ERROR)
- amount (int)
- created_at
- updated_at

### payments

- id (pk)
- session_id (fk, unique)
- method (MOCK|CARD|CASH|DEVICE)
- status (PENDING|PAID|FAILED|CANCELED)
- provider_tx_id (nullable)
- paid_at (nullable)
- created_at

### photos

- id (pk)
- session_id (fk)
- idx (1..4)
- image_url
- created_at

### renders

- id (pk)
- session_id (fk, unique)
- final_image_url
- final_pdf_url
- created_at

### downloads

- id (pk)
- session_id (fk, unique)
- token (unique)
- expires_at
- download_count (int default 0)
- created_at

### device_logs

- id (pk)
- kiosk_id (fk)
- level (INFO|WARN|ERROR)
- code (nullable)
- message
- meta_json (jsonb)
- created_at

### 인덱스 추천

- kiosks(store_id), sessions(kiosk_id, created_at), downloads(expires_at), payments(status)

---

## 6) 폴더 구조 (backend / frontend / device-agent / admin)

```
photo-booth-platform/
  backend/
    src/
      modules/
        auth/
        tenants/
        stores/
        kiosks/
        frames/
        sessions/
        payments/
        rendering/
        downloads/
        monitoring/
      common/
        middleware/
        utils/
        storage/
        validation/
      ws/
        index.ts
        events.ts
      prisma/ (or typeorm/)
        schema.prisma
        migrations/
      main.ts
    test/
    Dockerfile
    .env.example

  frontend/            # Kiosk UI (웹 or Electron)
    src/
      app/
      pages/
      components/
      features/
        kiosk-bootstrap/
        session/
        capture/
        render/
        qr/
      adapters/
        camera/
        printer/
        payment/
      lib/
        api.ts
        ws.ts
      styles/
    public/
    .env.example

  device-agent/        # 현장 Windows/미니PC에서 돌릴 Node 앱
    src/
      core/
        ws-client.ts
        job-queue.ts
        logger.ts
      adapters/
        printer/
          mock.ts
          windows-dnp.ts
        camera/
          mock.ts
          gphoto2.ts
        cash/
          mock.ts
      handlers/
        print.ts
        payment.ts
        heartbeat.ts
      main.ts
    package.json
    .env.example

  admin/               # 운영자 웹
    src/
      app/
      pages/
      components/
      features/
        login/
        dashboard/
        stores/
        kiosks/
        frames/
        orders/
      lib/
        api.ts
    public/
    .env.example

  docs/
    PRD.md
    API.md
    DB.md
    DEVICE_ADAPTER_GUIDE.md

  scripts/
    seed.ts
    create-admin.ts

  docker-compose.yml
  README.md
```

---

## 7) 기술 스택 추천 (바로 착수용)

- **backend**: Node.js (NestJS 또는 Fastify) + PostgreSQL + Prisma
- **storage**: S3 호환(Object Storage) 또는 로컬(개발용)
- **rendering**: node-canvas / sharp (이미지 합성) + PDFKit(출력 PDF)
- **frontend/admin**: Next.js(웹)
- **device-agent**: Node + ws + 로컬 큐(SQLite/파일)

---

## 8) 메타(json) 포맷(프레임 좌표) 예시

`meta.json`에 컷 위치/크기만 표준화해두면, 프레임이 늘어나도 "코드 수정 없이" 운영자가 교체 가능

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
  "logoPosition": {
    "x": 600,
    "y": 1700
  },
  "datePosition": {
    "x": 100,
    "y": 1750
  }
}
```

---

## 9) 다음 단계

### MVP 1주차 체크리스트

- [ ] 프로젝트 초기 설정 (모노레포 or 멀티레포)
- [ ] DB 스키마 생성 및 마이그레이션
- [ ] 인증 모듈 (JWT 기반)
- [ ] 관리자: 매장/키오스크 CRUD
- [ ] 관리자: 프레임 업로드/관리
- [ ] 키오스크: 부트스트랩 API
- [ ] 키오스크: 세션 생성/결제 모의
- [ ] 키오스크: 사진 업로드
- [ ] 서버 렌더링 (4컷 합성)
- [ ] QR 다운로드 링크 생성

### V1 확장

- [ ] 실결제 연동 (PG/카드)
- [ ] Device Agent 프린터 연동
- [ ] DSLR 캡처 연동
- [ ] 지폐기/현금 연동
- [ ] 원격 모니터링 대시보드
- [ ] 프랜차이즈 멀티테넌트 지원
