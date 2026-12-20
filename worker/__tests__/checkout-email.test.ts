// The buyer's purchase email is stored on the license a Stripe checkout creates.
import { describe, expect, it } from 'vitest';
import { handleStripeEvent } from '../licensing/stripe';
import { MemoryLicenseStore } from './memory-store';

const checkout = (id: string, extra: Record<string, unknown> = {}) => ({
  id: `evt_${id}`,
  type: 'checkout.session.completed',
  data: { object: { id: `cs_${id}`, payment_status: 'paid', metadata: { plan: 'monthly' }, customer: 'cus_1', subscription: `sub_${id}`, ...extra } },
});

async function run(event: ReturnType<typeof checkout>) {
  const store = new MemoryLicenseStore();
  const outcome = await handleStripeEvent(event, { store, keySecret: 'key-secret-for-tests', now: 1 });
  return { outcome, licenses: [...store.licenses.values()] };
}

describe('Stripe checkout purchase email', () => {
  it('stores customer_details.email on the created license', async () => {
    const { outcome, licenses } = await run(checkout('a', { customer_details: { email: 'buyer@example.com' } }));
    expect(outcome.note).toBe('created monthly license');
    expect(licenses).toHaveLength(1);
    expect(licenses[0].email).toBe('buyer@example.com');
  });

  it('prefers customer_details.email over customer_email', async () => {
    const { licenses } = await run(checkout('b', { customer_details: { email: 'entered@example.com' }, customer_email: 'prefilled@example.com' }));
    expect(licenses[0].email).toBe('entered@example.com');
  });

  it('falls back to customer_email when customer_details has no email', async () => {
    const { licenses } = await run(checkout('c', { customer_details: { email: null }, customer_email: 'prefilled@example.com' }));
    expect(licenses[0].email).toBe('prefilled@example.com');
  });

  it('stores null and still creates the license when the session has no email', async () => {
    for (const extra of [{}, { customer_details: null, customer_email: null }, { customer_details: { email: '' } }]) {
      const { outcome, licenses } = await run(checkout('d', extra));
      expect(outcome).toEqual({ handled: true, note: 'created monthly license' });
      expect(licenses).toHaveLength(1);
      expect(licenses[0].email).toBeNull();
    }
  });
});

describe('Stripe checkout client_reference_id', () => {
  it('stores the session client_reference_id (the device that clicked Buy) on the created license', async () => {
    const { outcome, licenses } = await run(checkout('e', { client_reference_id: 'device-123' }));
    expect(outcome).toEqual({ handled: true, note: 'created monthly license' });
    expect(licenses[0].client_reference_id).toBe('device-123');
  });

  it('stores null when the session has no client_reference_id', async () => {
    for (const extra of [{}, { client_reference_id: null }, { client_reference_id: '' }]) {
      const { outcome, licenses } = await run(checkout('f', extra));
      expect(outcome).toEqual({ handled: true, note: 'created monthly license' });
      expect(licenses[0].client_reference_id).toBeNull();
    }
  });
});
