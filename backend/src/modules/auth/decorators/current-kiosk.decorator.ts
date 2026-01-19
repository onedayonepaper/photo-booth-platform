import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { KioskPayload } from '../strategies/kiosk.strategy';

export const CurrentKiosk = createParamDecorator(
  (data: keyof KioskPayload | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const kiosk = request.user as KioskPayload;

    return data ? kiosk?.[data] : kiosk;
  },
);
