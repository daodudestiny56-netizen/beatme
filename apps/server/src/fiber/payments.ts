import type { FiberApi, Payment } from "./client.js";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Polls a payment until it succeeds or fails. Fiber has no webhooks; the spike measured
 * payments finishing in about 0.3 s. Returns the last status seen if `timeoutMs` passes.
 */
export async function waitForPayment(
  payer: FiberApi,
  paymentHash: string,
  { timeoutMs = 30_000, intervalMs = 250 } = {},
): Promise<Payment> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const payment = await payer.getPayment(paymentHash);
    if (payment.status === "Success" || payment.status === "Failed") return payment;
    if (Date.now() >= deadline) return payment;
    await sleep(intervalMs);
  }
}
