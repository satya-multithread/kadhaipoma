import type { PaidReport } from '@/types/domain';
import { delay } from './config';

/**
 * Payments: NOT BUILT YET. This is a test stub so the paid reports can be tried end to end.
 * No money moves and no payment details are asked. It always "succeeds" with a `test_` receipt, which the
 * dev gateway accepts only outside production.
 *
 * Later: a real provider (e.g. Razorpay) opens its checkout here, and the server verifies the payment before
 * the report is made. The engine checks the plan as well, so a free plan can never get a paid report.
 */
export interface PaymentReceipt {
  ref: string;
  product: PaidReport;
  mode: 'test';
}

export const PAYMENTS_ARE_STUBBED = true;

export async function payForReport(product: PaidReport): Promise<PaymentReceipt> {
  await delay(600);
  return { ref: `test_${product}_${Date.now().toString(36)}`, product, mode: 'test' };
}
