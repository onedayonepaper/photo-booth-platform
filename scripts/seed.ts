/**
 * Database Seed Script
 *
 * Run: npx ts-node scripts/seed.ts
 * (from backend directory)
 */

import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create default tenant
  const tenant = await prisma.tenant.upsert({
    where: { id: 'default-tenant' },
    update: {},
    create: {
      id: 'default-tenant',
      name: 'Default Tenant',
    },
  });
  console.log('✅ Tenant created:', tenant.name);

  // Create admin user
  const passwordHash = await bcrypt.hash('admin123!', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      tenantId: tenant.id,
      email: 'admin@example.com',
      passwordHash,
      role: 'SUPER_ADMIN',
      name: 'System Admin',
    },
  });
  console.log('✅ Admin user created:', admin.email);

  // Create demo store
  const store = await prisma.store.upsert({
    where: { id: 'demo-store' },
    update: {},
    create: {
      id: 'demo-store',
      tenantId: tenant.id,
      name: '데모 매장',
      address: '서울시 강남구 테헤란로 123',
      timezone: 'Asia/Seoul',
    },
  });
  console.log('✅ Store created:', store.name);

  // Create pricing policy
  await prisma.pricingPolicy.upsert({
    where: { storeId: store.id },
    update: {},
    create: {
      storeId: store.id,
      basePrice: 4000,
      retakeLimit: 1,
      downloadExpireHours: 24,
      sessionTimeoutSec: 180,
    },
  });
  console.log('✅ Pricing policy created');

  // Create demo kiosk
  const kioskTokenHash = await bcrypt.hash('demo-kiosk-token', 10);
  const kiosk = await prisma.kiosk.upsert({
    where: { id: 'demo-kiosk' },
    update: {},
    create: {
      id: 'demo-kiosk',
      storeId: store.id,
      name: '1번 부스',
      locationNote: '입구 왼쪽',
      kioskTokenHash,
      isActive: true,
    },
  });
  console.log('✅ Kiosk created:', kiosk.name);
  console.log('   Token: demo-kiosk-token (use this for testing)');

  // Create demo frames
  const frames = [
    {
      id: 'frame-spring',
      name: '봄 벚꽃',
      overlayUrl: '/frames/spring/overlay.png',
      thumbnailUrl: '/frames/spring/thumbnail.jpg',
    },
    {
      id: 'frame-summer',
      name: '여름 바다',
      overlayUrl: '/frames/summer/overlay.png',
      thumbnailUrl: '/frames/summer/thumbnail.jpg',
    },
    {
      id: 'frame-classic',
      name: '클래식',
      overlayUrl: '/frames/classic/overlay.png',
      thumbnailUrl: '/frames/classic/thumbnail.jpg',
    },
  ];

  const metaJson = {
    printSize: { width: 1200, height: 1800, dpi: 300 },
    slots: [
      { x: 50, y: 50, width: 500, height: 375 },
      { x: 650, y: 50, width: 500, height: 375 },
      { x: 50, y: 475, width: 500, height: 375 },
      { x: 650, y: 475, width: 500, height: 375 },
    ],
    logoPosition: { x: 600, y: 1700 },
    datePosition: { x: 100, y: 1750 },
  };

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    await prisma.frame.upsert({
      where: { id: frame.id },
      update: {},
      create: {
        id: frame.id,
        storeId: store.id,
        name: frame.name,
        overlayUrl: frame.overlayUrl,
        thumbnailUrl: frame.thumbnailUrl,
        metaJson,
        sortOrder: i,
        isActive: true,
      },
    });
    console.log('✅ Frame created:', frame.name);
  }

  console.log('\n🎉 Seeding completed!');
  console.log('\nTest credentials:');
  console.log('  Email: admin@example.com');
  console.log('  Password: admin123!');
  console.log('\nKiosk token: demo-kiosk-token');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
