import { FilmJobStage, OrderStatus, UserRole } from '@filmlab/contracts';
import {
  signInternalActorHeaders,
  signInternalServiceToken,
  verifyInternalActorHeaders,
  verifyInternalServiceToken,
} from '@filmlab/auth';
import { redactSensitiveData } from '@filmlab/observability';
import {
  canTransitionOrderStatus,
  computeOrderTotalVnd,
} from '../../apps/order/src/domain/order.domain';
import { canTransitionJobStage } from '../../apps/workflow/src/domain/workflow.domain';

describe('Phase 1 Core Domain Rules & Security Primitives', () => {
  describe('Order pricing & state machine', () => {
    it('computes exact integer VND totals', () => {
      expect(computeOrderTotalVnd([{ unitPriceVnd: 75000 }, { unitPriceVnd: 110000 }])).toBe(
        185000,
      );
    });

    it('rejects non-integer or non-positive monetary amounts', () => {
      expect(() => computeOrderTotalVnd([{ unitPriceVnd: 75.5 }])).toThrow();
      expect(() => computeOrderTotalVnd([{ unitPriceVnd: 0 }])).toThrow();
      expect(() => computeOrderTotalVnd([{ unitPriceVnd: -5000 }])).toThrow();
    });

    it('enforces valid OrderStatus transitions', () => {
      expect(canTransitionOrderStatus(OrderStatus.PENDING, OrderStatus.CONFIRMED)).toBe(true);
      expect(canTransitionOrderStatus(OrderStatus.PENDING, OrderStatus.REJECTED)).toBe(true);
      expect(canTransitionOrderStatus(OrderStatus.PENDING, OrderStatus.CANCELLED)).toBe(true);
      expect(canTransitionOrderStatus(OrderStatus.PENDING, OrderStatus.COMPLETED)).toBe(false);
      expect(canTransitionOrderStatus(OrderStatus.CONFIRMED, OrderStatus.COMPLETED)).toBe(true);
      expect(canTransitionOrderStatus(OrderStatus.CONFIRMED, OrderStatus.CONFIRMED)).toBe(false);
      expect(canTransitionOrderStatus(OrderStatus.COMPLETED, OrderStatus.CANCELLED)).toBe(false);
    });
  });

  describe('FilmJob 8-stage workflow state machine', () => {
    it('allows sequential stage transitions only', () => {
      expect(canTransitionJobStage(FilmJobStage.WAITING_FOR_FILM, FilmJobStage.RECEIVED)).toBe(true);
      expect(canTransitionJobStage(FilmJobStage.RECEIVED, FilmJobStage.DEVELOPING)).toBe(true);
      expect(canTransitionJobStage(FilmJobStage.QC, FilmJobStage.COMPLETED)).toBe(true);
    });

    it('rejects stage skipping and backward jumps', () => {
      expect(canTransitionJobStage(FilmJobStage.WAITING_FOR_FILM, FilmJobStage.SCANNING)).toBe(
        false,
      );
      expect(canTransitionJobStage(FilmJobStage.DEVELOPING, FilmJobStage.RECEIVED)).toBe(false);
      expect(canTransitionJobStage(FilmJobStage.COMPLETED, FilmJobStage.QC)).toBe(false);
    });
  });

  describe('Internal service trust & log redaction', () => {
    const secret = 'test-internal-hmac-secret-32-chars!!';

    it('signs and verifies internal actor headers and rejects tampering', () => {
      const headers = signInternalActorHeaders(
        { userId: 'u-1', email: 'a@b.com', role: UserRole.CUSTOMER },
        secret,
      );
      const verified = verifyInternalActorHeaders(headers, secret);
      expect(verified?.userId).toBe('u-1');
      expect(verified?.role).toBe(UserRole.CUSTOMER);

      const tampered = { ...headers, 'x-internal-sig': '0'.repeat(64) };
      expect(verifyInternalActorHeaders(tampered, secret)).toBeNull();
    });

    it('signs and verifies internal service tokens', () => {
      const token = signInternalServiceToken('order-service', secret);
      expect(verifyInternalServiceToken(token, secret)).toBe('order-service');
      expect(verifyInternalServiceToken(token, 'wrong-secret')).toBeNull();
    });

    it('redacts sensitive fields from logs', () => {
      const cleaned = redactSensitiveData({
        authorization: 'Bearer secret-jwt',
        pickupAddress: '123 Nguyen Hue, Q1',
        scanUrl: 'https://signed.example/private.jpg',
        orderCode: 'FL-261126-ABCD',
      }) as Record<string, unknown>;

      expect(cleaned.authorization).toBe('[REDACTED]');
      expect(cleaned.pickupAddress).toBe('[REDACTED]');
      expect(cleaned.scanUrl).toBe('[REDACTED]');
      expect(cleaned.orderCode).toBe('FL-261126-ABCD');
    });
  });
});
