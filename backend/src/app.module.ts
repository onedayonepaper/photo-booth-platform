import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './modules/auth/auth.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { StoresModule } from './modules/stores/stores.module';
import { KiosksModule } from './modules/kiosks/kiosks.module';
import { FramesModule } from './modules/frames/frames.module';
import { SessionsModule } from './modules/sessions/sessions.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { RenderingModule } from './modules/rendering/rendering.module';
import { DownloadsModule } from './modules/downloads/downloads.module';
import { MonitoringModule } from './modules/monitoring/monitoring.module';
import { PrismaModule } from './common/prisma/prisma.module';
import { StorageModule } from './common/storage/storage.module';
import { WsModule } from './ws/ws.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    PrismaModule,
    StorageModule,
    AuthModule,
    TenantsModule,
    StoresModule,
    KiosksModule,
    FramesModule,
    SessionsModule,
    PaymentsModule,
    RenderingModule,
    DownloadsModule,
    MonitoringModule,
    WsModule,
  ],
})
export class AppModule {}
