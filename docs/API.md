# Photo Booth Platform API Reference

REST API + WebSocket 명세서

---

## Base URL

```
Production: https://api.photobooth.example.com
Development: http://localhost:3000
```

## Authentication

### Admin API
- Bearer Token (JWT)
- Header: `Authorization: Bearer <accessToken>`

### Kiosk API
- Kiosk Token
- Header: `X-KIOSK-TOKEN: <kioskToken>`

---

## 1. 인증 API (Auth)

### POST /api/auth/login

관리자 로그인

**Request**
```json
{
  "email": "admin@example.com",
  "password": "securePassword123"
}
```

**Response 200**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "expiresIn": 3600,
  "user": {
    "id": "usr_abc123",
    "email": "admin@example.com",
    "role": "MERCHANT_ADMIN",
    "tenantId": "ten_xyz789"
  }
}
```

**Error 401**
```json
{
  "error": "INVALID_CREDENTIALS",
  "message": "이메일 또는 비밀번호가 올바르지 않습니다."
}
```

---

### POST /api/auth/refresh

토큰 갱신

**Request**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response 200**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "expiresIn": 3600
}
```

---

### GET /api/me

현재 로그인 사용자 정보

**Headers**
```
Authorization: Bearer <accessToken>
```

**Response 200**
```json
{
  "user": {
    "id": "usr_abc123",
    "email": "admin@example.com",
    "role": "MERCHANT_ADMIN"
  },
  "tenant": {
    "id": "ten_xyz789",
    "name": "포토스튜디오A"
  }
}
```

---

## 2. 매장 API (Stores)

### POST /api/stores

매장 생성

**Headers**
```
Authorization: Bearer <accessToken>
```

**Request**
```json
{
  "name": "강남점",
  "address": "서울시 강남구 테헤란로 123",
  "timezone": "Asia/Seoul"
}
```

**Response 201**
```json
{
  "id": "sto_def456",
  "tenantId": "ten_xyz789",
  "name": "강남점",
  "address": "서울시 강남구 테헤란로 123",
  "timezone": "Asia/Seoul",
  "createdAt": "2025-01-19T10:00:00Z"
}
```

---

### GET /api/stores

매장 목록 조회

**Headers**
```
Authorization: Bearer <accessToken>
```

**Query Parameters**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| page | number | N | 페이지 번호 (default: 1) |
| limit | number | N | 페이지당 항목 수 (default: 20) |

**Response 200**
```json
{
  "data": [
    {
      "id": "sto_def456",
      "name": "강남점",
      "address": "서울시 강남구 테헤란로 123",
      "timezone": "Asia/Seoul",
      "kioskCount": 3,
      "createdAt": "2025-01-19T10:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 5,
    "totalPages": 1
  }
}
```

---

### PATCH /api/stores/:storeId

매장 정보 수정

**Request**
```json
{
  "name": "강남역점",
  "address": "서울시 강남구 강남대로 456"
}
```

**Response 200**
```json
{
  "id": "sto_def456",
  "name": "강남역점",
  "address": "서울시 강남구 강남대로 456",
  "timezone": "Asia/Seoul",
  "updatedAt": "2025-01-19T11:00:00Z"
}
```

---

## 3. 키오스크 API (Kiosks)

### POST /api/kiosks

키오스크 등록

**Headers**
```
Authorization: Bearer <accessToken>
```

**Request**
```json
{
  "storeId": "sto_def456",
  "name": "1번 부스",
  "locationNote": "입구 왼쪽"
}
```

**Response 201**
```json
{
  "id": "kio_ghi789",
  "storeId": "sto_def456",
  "name": "1번 부스",
  "locationNote": "입구 왼쪽",
  "kioskToken": "kt_a1b2c3d4e5f6...",
  "isActive": true,
  "createdAt": "2025-01-19T10:00:00Z"
}
```

> **주의**: `kioskToken`은 생성 시 1회만 노출됩니다. 안전하게 보관하세요.

---

### GET /api/kiosks

키오스크 목록 조회

**Query Parameters**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| storeId | string | N | 매장 ID 필터 |

**Response 200**
```json
{
  "data": [
    {
      "id": "kio_ghi789",
      "storeId": "sto_def456",
      "storeName": "강남점",
      "name": "1번 부스",
      "locationNote": "입구 왼쪽",
      "isActive": true,
      "lastSeenAt": "2025-01-19T10:30:00Z",
      "lastStatus": "IDLE"
    }
  ]
}
```

---

### PATCH /api/kiosks/:kioskId

키오스크 정보 수정

**Request**
```json
{
  "name": "1번 부스 (프리미엄)",
  "isActive": false
}
```

**Response 200**
```json
{
  "id": "kio_ghi789",
  "name": "1번 부스 (프리미엄)",
  "isActive": false,
  "updatedAt": "2025-01-19T11:00:00Z"
}
```

---

### POST /api/kiosks/:kioskId/regenerate-token

키오스크 토큰 재발급

**Response 200**
```json
{
  "kioskToken": "kt_new_token_xyz..."
}
```

---

## 4. 프레임 API (Frames)

### POST /api/frames

프레임 업로드

**Headers**
```
Authorization: Bearer <accessToken>
Content-Type: multipart/form-data
```

**Form Data**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| storeId | string | Y | 매장 ID |
| name | string | Y | 프레임 이름 |
| overlay | file | Y | 투명 PNG 오버레이 |
| thumbnail | file | Y | 썸네일 이미지 |
| meta | file | Y | meta.json 파일 |
| priceOverride | number | N | 가격 오버라이드 (원) |

**Response 201**
```json
{
  "id": "frm_jkl012",
  "storeId": "sto_def456",
  "name": "봄 벚꽃 프레임",
  "version": 1,
  "isActive": true,
  "priceOverride": null,
  "overlayUrl": "https://storage.example.com/frames/frm_jkl012/overlay.png",
  "thumbnailUrl": "https://storage.example.com/frames/frm_jkl012/thumbnail.jpg",
  "metaJson": {
    "printSize": { "width": 1200, "height": 1800, "dpi": 300 },
    "slots": [
      { "x": 50, "y": 50, "width": 500, "height": 375 },
      { "x": 650, "y": 50, "width": 500, "height": 375 },
      { "x": 50, "y": 475, "width": 500, "height": 375 },
      { "x": 650, "y": 475, "width": 500, "height": 375 }
    ]
  },
  "sortOrder": 0,
  "createdAt": "2025-01-19T10:00:00Z"
}
```

---

### GET /api/frames

프레임 목록 조회

**Query Parameters**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| storeId | string | N | 매장 ID 필터 |
| isActive | boolean | N | 활성화 상태 필터 |

**Response 200**
```json
{
  "data": [
    {
      "id": "frm_jkl012",
      "name": "봄 벚꽃 프레임",
      "thumbnailUrl": "https://storage.example.com/...",
      "isActive": true,
      "priceOverride": null,
      "sortOrder": 0,
      "version": 1
    }
  ]
}
```

---

### PATCH /api/frames/:frameId

프레임 수정

**Request**
```json
{
  "name": "봄 벚꽃 프레임 v2",
  "isActive": true,
  "priceOverride": 5000,
  "sortOrder": 1
}
```

---

### DELETE /api/frames/:frameId

프레임 삭제 (soft delete)

**Response 204** No Content

---

## 5. 가격 정책 API (Pricing Policies)

### GET /api/stores/:storeId/pricing

매장 가격 정책 조회

**Response 200**
```json
{
  "id": "pol_mno345",
  "storeId": "sto_def456",
  "basePrice": 4000,
  "retakeLimit": 1,
  "downloadExpireHours": 24,
  "sessionTimeoutSec": 180,
  "updatedAt": "2025-01-19T10:00:00Z"
}
```

---

### PUT /api/stores/:storeId/pricing

매장 가격 정책 설정

**Request**
```json
{
  "basePrice": 5000,
  "retakeLimit": 2,
  "downloadExpireHours": 48,
  "sessionTimeoutSec": 300
}
```

**Response 200**
```json
{
  "id": "pol_mno345",
  "storeId": "sto_def456",
  "basePrice": 5000,
  "retakeLimit": 2,
  "downloadExpireHours": 48,
  "sessionTimeoutSec": 300,
  "updatedAt": "2025-01-19T11:00:00Z"
}
```

---

## 6. 키오스크 런타임 API (Kiosk Runtime)

### POST /api/kiosk/bootstrap

키오스크 부팅 시 설정 조회

**Headers**
```
X-KIOSK-TOKEN: kt_a1b2c3d4e5f6...
```

**Response 200**
```json
{
  "kiosk": {
    "id": "kio_ghi789",
    "name": "1번 부스",
    "storeId": "sto_def456"
  },
  "store": {
    "id": "sto_def456",
    "name": "강남점",
    "timezone": "Asia/Seoul"
  },
  "activeFrames": [
    {
      "id": "frm_jkl012",
      "name": "봄 벚꽃 프레임",
      "thumbnailUrl": "https://...",
      "overlayUrl": "https://...",
      "metaJson": { ... },
      "price": 4000
    }
  ],
  "pricingPolicy": {
    "basePrice": 4000,
    "retakeLimit": 1,
    "downloadExpireHours": 24,
    "sessionTimeoutSec": 180
  },
  "serverTime": "2025-01-19T10:00:00Z"
}
```

---

### POST /api/sessions

세션(주문) 생성

**Headers**
```
X-KIOSK-TOKEN: kt_a1b2c3d4e5f6...
```

**Request**
```json
{
  "frameId": "frm_jkl012"
}
```

**Response 201**
```json
{
  "id": "ses_pqr678",
  "kioskId": "kio_ghi789",
  "storeId": "sto_def456",
  "frameId": "frm_jkl012",
  "status": "CREATED",
  "payment": {
    "id": "pay_stu901",
    "status": "PENDING",
    "amount": 4000,
    "method": null
  },
  "createdAt": "2025-01-19T10:00:00Z"
}
```

---

### POST /api/payments/mock

모의 결제 완료 (MVP용)

**Headers**
```
X-KIOSK-TOKEN: kt_a1b2c3d4e5f6...
```

**Request**
```json
{
  "sessionId": "ses_pqr678"
}
```

**Response 200**
```json
{
  "sessionId": "ses_pqr678",
  "paymentStatus": "PAID",
  "paidAt": "2025-01-19T10:01:00Z"
}
```

---

### POST /api/sessions/:sessionId/photos

사진 업로드 (4장)

**Headers**
```
X-KIOSK-TOKEN: kt_a1b2c3d4e5f6...
Content-Type: multipart/form-data
```

**Form Data**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| photo1 | file | Y | 첫 번째 사진 |
| photo2 | file | Y | 두 번째 사진 |
| photo3 | file | Y | 세 번째 사진 |
| photo4 | file | Y | 네 번째 사진 |

**Response 200**
```json
{
  "sessionId": "ses_pqr678",
  "uploaded": true,
  "photos": [
    { "idx": 1, "url": "https://storage.example.com/photos/..." },
    { "idx": 2, "url": "https://storage.example.com/photos/..." },
    { "idx": 3, "url": "https://storage.example.com/photos/..." },
    { "idx": 4, "url": "https://storage.example.com/photos/..." }
  ]
}
```

---

### POST /api/sessions/:sessionId/render

합성/렌더링 요청

**Headers**
```
X-KIOSK-TOKEN: kt_a1b2c3d4e5f6...
```

**Request** (옵션)
```json
{
  "addLogo": true,
  "addDate": true,
  "dateFormat": "YYYY.MM.DD"
}
```

**Response 200**
```json
{
  "sessionId": "ses_pqr678",
  "status": "RENDERED",
  "finalImageUrl": "https://storage.example.com/renders/ses_pqr678/final.png",
  "finalPdfUrl": "https://storage.example.com/renders/ses_pqr678/final.pdf",
  "download": {
    "token": "dl_vwx234",
    "url": "https://photobooth.example.com/d/dl_vwx234",
    "qrDataUrl": "data:image/png;base64,...",
    "expiresAt": "2025-01-20T10:00:00Z"
  }
}
```

---

### GET /api/sessions/:sessionId

세션 상태 조회

**Response 200**
```json
{
  "id": "ses_pqr678",
  "status": "RENDERED",
  "frameId": "frm_jkl012",
  "payment": {
    "status": "PAID",
    "amount": 4000
  },
  "photos": [
    { "idx": 1, "url": "..." }
  ],
  "render": {
    "finalImageUrl": "...",
    "finalPdfUrl": "..."
  },
  "download": {
    "token": "dl_vwx234",
    "expiresAt": "2025-01-20T10:00:00Z",
    "downloadCount": 0
  }
}
```

---

## 7. 다운로드 API (Downloads)

### GET /d/:downloadToken

다운로드 페이지 (모바일 최적화 HTML)

**Response 200** HTML Page

---

### GET /api/downloads/:downloadToken/file

파일 다운로드 (이미지)

**Query Parameters**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| type | string | N | `image` or `pdf` (default: image) |

**Response 200** Binary File Stream

**Response 410** (만료됨)
```json
{
  "error": "DOWNLOAD_EXPIRED",
  "message": "다운로드 링크가 만료되었습니다."
}
```

---

## 8. 모니터링 API (Monitoring)

### POST /api/kiosk/heartbeat

키오스크 상태 보고

**Headers**
```
X-KIOSK-TOKEN: kt_a1b2c3d4e5f6...
```

**Request**
```json
{
  "status": "IDLE",
  "currentSessionId": null,
  "errorCode": null,
  "meta": {
    "cpuUsage": 25,
    "memoryUsage": 60,
    "diskUsage": 45
  }
}
```

**Status Values**
| Status | Description |
|--------|-------------|
| IDLE | 대기 중 |
| PAYING | 결제 진행 중 |
| CAPTURING | 촬영 중 |
| RENDERING | 합성 중 |
| PRINTING | 출력 중 |
| ERROR | 오류 발생 |

**Response 200**
```json
{
  "ack": true,
  "serverTime": "2025-01-19T10:00:00Z",
  "commands": []
}
```

---

### GET /api/admin/orders

주문/세션 로그 조회

**Headers**
```
Authorization: Bearer <accessToken>
```

**Query Parameters**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| from | string | N | 시작 날짜 (ISO 8601) |
| to | string | N | 종료 날짜 (ISO 8601) |
| storeId | string | N | 매장 ID |
| kioskId | string | N | 키오스크 ID |
| status | string | N | 세션 상태 필터 |
| page | number | N | 페이지 번호 |
| limit | number | N | 페이지당 항목 수 |

**Response 200**
```json
{
  "data": [
    {
      "id": "ses_pqr678",
      "kioskId": "kio_ghi789",
      "kioskName": "1번 부스",
      "storeName": "강남점",
      "frameName": "봄 벚꽃 프레임",
      "status": "COMPLETED",
      "amount": 4000,
      "paymentStatus": "PAID",
      "downloadCount": 2,
      "createdAt": "2025-01-19T10:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150
  },
  "summary": {
    "totalOrders": 150,
    "totalRevenue": 600000,
    "avgOrdersPerDay": 21
  }
}
```

---

### GET /api/admin/kiosks/health

키오스크 상태 모니터링

**Response 200**
```json
{
  "data": [
    {
      "id": "kio_ghi789",
      "name": "1번 부스",
      "storeName": "강남점",
      "isActive": true,
      "isOnline": true,
      "lastSeenAt": "2025-01-19T10:30:00Z",
      "lastStatus": "IDLE",
      "todayOrders": 15,
      "todayRevenue": 60000
    }
  ],
  "summary": {
    "totalKiosks": 10,
    "onlineKiosks": 8,
    "offlineKiosks": 2
  }
}
```

---

### GET /api/admin/device-logs

장치 로그 조회

**Query Parameters**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| kioskId | string | N | 키오스크 ID |
| level | string | N | INFO, WARN, ERROR |
| from | string | N | 시작 날짜 |
| to | string | N | 종료 날짜 |

**Response 200**
```json
{
  "data": [
    {
      "id": "log_abc123",
      "kioskId": "kio_ghi789",
      "kioskName": "1번 부스",
      "level": "ERROR",
      "code": "PRINTER_PAPER_JAM",
      "message": "프린터 용지 걸림 발생",
      "meta": {
        "printerModel": "DNP DS620"
      },
      "createdAt": "2025-01-19T10:00:00Z"
    }
  ]
}
```

---

## 9. WebSocket API

### Connection

```
Endpoint: wss://api.photobooth.example.com/ws
```

**Connection with Auth**
```javascript
const ws = new WebSocket('wss://api.photobooth.example.com/ws', {
  headers: {
    'X-KIOSK-TOKEN': 'kt_a1b2c3d4e5f6...'
  }
});
```

---

### Client → Server Events

#### heartbeat
```json
{
  "event": "heartbeat",
  "data": {
    "status": "IDLE",
    "timestamp": "2025-01-19T10:00:00Z"
  }
}
```

#### paymentConfirmed
```json
{
  "event": "paymentConfirmed",
  "data": {
    "sessionId": "ses_pqr678",
    "method": "CASH",
    "amount": 4000
  }
}
```

#### printStatus
```json
{
  "event": "printStatus",
  "data": {
    "sessionId": "ses_pqr678",
    "status": "COMPLETED",
    "error": null
  }
}
```

---

### Server → Client Events

#### print
```json
{
  "event": "print",
  "data": {
    "sessionId": "ses_pqr678",
    "pdfUrl": "https://storage.example.com/renders/..."
  }
}
```

#### configUpdated
```json
{
  "event": "configUpdated",
  "data": {
    "type": "FRAMES",
    "message": "프레임 목록이 업데이트되었습니다."
  }
}
```

#### restart
```json
{
  "event": "restart",
  "data": {
    "reason": "MANUAL",
    "delay": 5000
  }
}
```

---

## Error Codes

### HTTP Status Codes

| Code | Description |
|------|-------------|
| 200 | 성공 |
| 201 | 생성됨 |
| 204 | 내용 없음 (삭제 성공) |
| 400 | 잘못된 요청 |
| 401 | 인증 필요 |
| 403 | 권한 없음 |
| 404 | 리소스 없음 |
| 409 | 충돌 (중복) |
| 410 | 만료됨 |
| 422 | 유효성 검사 실패 |
| 500 | 서버 오류 |

### Application Error Codes

| Code | Description |
|------|-------------|
| INVALID_CREDENTIALS | 잘못된 인증 정보 |
| TOKEN_EXPIRED | 토큰 만료 |
| KIOSK_NOT_FOUND | 키오스크 없음 |
| KIOSK_INACTIVE | 비활성화된 키오스크 |
| SESSION_NOT_FOUND | 세션 없음 |
| SESSION_EXPIRED | 세션 타임아웃 |
| PAYMENT_REQUIRED | 결제 필요 |
| PAYMENT_FAILED | 결제 실패 |
| DOWNLOAD_EXPIRED | 다운로드 만료 |
| RENDER_FAILED | 렌더링 실패 |
| PRINTER_ERROR | 프린터 오류 |
| PRINTER_PAPER_JAM | 용지 걸림 |
| PRINTER_OUT_OF_PAPER | 용지 부족 |

---

## Rate Limiting

| Endpoint | Limit |
|----------|-------|
| /api/auth/* | 10 req/min |
| /api/kiosk/* | 60 req/min |
| /api/admin/* | 100 req/min |
| WebSocket | 1 connection per kiosk |

**Rate Limit Headers**
```
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 45
X-RateLimit-Reset: 1705662000
```
