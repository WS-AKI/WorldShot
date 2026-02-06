/**
 * 返金型・ヘルパーのテスト
 */

import {
  isRefundSuccess,
  isRefundFailure,
  type RefundRequest,
  type RefundResult,
  type RefundFailure,
  type RefundSuccess,
} from '../../lib/refund-types';

describe('refund-types', () => {
  describe('RefundRequest shape', () => {
    it('accepts valid request', () => {
      const r: RefundRequest = {
        battleId: 'b-1',
        amountLamports: 1_000_000,
        recipientAddress: 'So11111111111111111111111111111111111111112',
      };
      expect(r.battleId).toBe('b-1');
      expect(r.amountLamports).toBe(1_000_000);
    });
  });

  describe('isRefundSuccess / isRefundFailure', () => {
    it('isRefundSuccess true for success', () => {
      const result: RefundSuccess = { success: true, signature: 'sig123' };
      expect(isRefundSuccess(result)).toBe(true);
      expect(isRefundFailure(result)).toBe(false);
    });

    it('isRefundFailure true for failure', () => {
      const result: RefundFailure = {
        success: false,
        error: { code: 'USER_CANCELLED', message: 'Cancelled' },
      };
      expect(isRefundFailure(result)).toBe(true);
      expect(isRefundSuccess(result)).toBe(false);
    });

    it('narrows type for success', () => {
      const result: RefundResult = { success: true, signature: 's' };
      if (isRefundSuccess(result)) {
        expect(result.signature).toBe('s');
      }
    });

    it('narrows type for failure', () => {
      const result: RefundResult = {
        success: false,
        error: { code: 'INSUFFICIENT_BALANCE', message: 'Low balance' },
      };
      if (isRefundFailure(result)) {
        expect(result.error.code).toBe('INSUFFICIENT_BALANCE');
        expect(result.error.message).toBe('Low balance');
      }
    });
  });
});
