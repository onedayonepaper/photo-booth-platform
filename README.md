# Photo Booth Platform

네컷 무인사진관(포토부스) SaaS + 키오스크 플랫폼

## Overview

키오스크에서 4컷 촬영 → 프레임 합성 → QR 다운로드를 제공하는 무인 포토부스 솔루션입니다.

### Features

- **키오스크 앱**: 프레임 선택 → 결제 → 촬영 → 합성 → QR 다운로드
- **관리자 웹**: 매장/키오스크/프레임/가격 관리, 주문 로그 조회
- **Device Agent**: 프린터/카메라/결제기 연동

## Tech Stack

| Component | Technology |
|-----------|------------|
| Backend | NestJS, PostgreSQL, Prisma |
| Frontend (Kiosk) | Next.js, React, Tailwind CSS |
| Admin | Next.js, React, Tailwind CSS |
| Device Agent | Node.js, WebSocket |
| Image Processing | Sharp, PDFKit |

## Project Structure

```
capture_house/
├── backend/          # NestJS API 서버
├── frontend/         # 키오스크 UI (Next.js)
├── admin/            # 관리자 대시보드 (Next.js)
├── device-agent/     # 장치 연동 에이전트
├── docs/             # 문서
│   ├── PRD.md
│   ├── API.md
│   ├── DB.md
│   └── DEVICE_ADAPTER_GUIDE.md
└── scripts/          # 유틸리티 스크립트
```

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 15+
- pnpm (recommended) or npm

### 1. Database Setup

```bash
# PostgreSQL 실행 (Docker)
docker run -d \
  --name photobooth-db \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=photobooth \
  -p 5432:5432 \
  postgres:15-alpine
```

### 2. Backend Setup

```bash
cd backend

# 의존성 설치
npm install

# 환경변수 설정
cp .env.example .env

# Prisma 마이그레이션
npx prisma migrate dev

# Prisma Client 생성
npx prisma generate

# 개발 서버 실행
npm run start:dev
```

### 3. Frontend (Kiosk) Setup

```bash
cd frontend

# 의존성 설치
npm install

# 환경변수 설정
cp .env.example .env.local

# 개발 서버 실행 (port 3001)
npm run dev
```

### 4. Admin Setup

```bash
cd admin

# 의존성 설치
npm install

# 환경변수 설정
cp .env.example .env.local

# 개발 서버 실행 (port 3002)
npm run dev
```

### 5. Device Agent Setup (Optional)

```bash
cd device-agent

# 의존성 설치
npm install

# 환경변수 설정
cp .env.example .env

# 개발 서버 실행
npm run dev
```

## Docker Compose

모든 서비스를 한 번에 실행:

```bash
docker-compose up -d
```

## Ports

| Service | Port |
|---------|------|
| Backend API | 3000 |
| Kiosk Frontend | 3001 |
| Admin Dashboard | 3002 |
| PostgreSQL | 5432 |

## Documentation

- [PRD (Product Requirements Document)](./docs/PRD.md)
- [API Reference](./docs/API.md)
- [Database Schema](./docs/DB.md)
- [Device Adapter Guide](./docs/DEVICE_ADAPTER_GUIDE.md)

## Development

### Database Migration

```bash
cd backend

# 새 마이그레이션 생성
npx prisma migrate dev --name <migration-name>

# 프로덕션 마이그레이션 적용
npx prisma migrate deploy

# Prisma Studio (GUI)
npx prisma studio
```

### API Testing

```bash
# 서버 실행 후
curl http://localhost:3000/api/health
```

## License

MIT
