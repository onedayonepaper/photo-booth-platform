import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '@/common/prisma/prisma.service';

@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService) {}

  async mockPayment(sessionId: string, kioskId: string) {
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, kioskId },
      include: { payment: true },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (!session.payment) {
      throw new NotFoundException('Payment not found');
    }

    if (session.payment.status === 'PAID') {
      throw new BadRequestException('Payment already completed');
    }

    // Update payment and session in transaction
    await this.prisma.$transaction([
      this.prisma.payment.update({
        where: { id: session.payment.id },
        data: {
          status: 'PAID',
          method: 'MOCK',
          paidAt: new Date(),
        },
      }),
      this.prisma.session.update({
        where: { id: sessionId },
        data: { status: 'PAID' },
      }),
    ]);

    return {
      sessionId,
      paymentStatus: 'PAID',
      paidAt: new Date().toISOString(),
    };
  }

  async confirmPayment(
    sessionId: string,
    method: 'CARD' | 'CASH' | 'DEVICE',
    providerTxId?: string,
  ) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: { payment: true },
    });

    if (!session || !session.payment) {
      throw new NotFoundException('Session or payment not found');
    }

    await this.prisma.$transaction([
      this.prisma.payment.update({
        where: { id: session.payment.id },
        data: {
          status: 'PAID',
          method,
          providerTxId,
          paidAt: new Date(),
        },
      }),
      this.prisma.session.update({
        where: { id: sessionId },
        data: { status: 'PAID' },
      }),
    ]);

    return {
      sessionId,
      paymentStatus: 'PAID',
      method,
      paidAt: new Date().toISOString(),
    };
  }

  async getPaymentBySession(sessionId: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { sessionId },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    return payment;
  }
}
