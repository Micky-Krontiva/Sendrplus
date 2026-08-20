"use client";

/**
 * Paystack's client-side inline checkout (sendrplus-web-CLAUDE.md §8: "use Paystack's
 * client-side SDK/redirect flow ... not reimplement payment logic"). This only collects
 * payment in the browser — the resulting `reference` is sent to sendrplus-api
 * (`lib/wallet.ts#verifyTopup`) which is assumed to verify the transaction with Paystack's
 * secret key server-side before crediting the wallet. Never trust a client-reported amount.
 */

interface PaystackTransaction {
  reference: string;
  status: string;
}

interface PaystackPopupInstance {
  newTransaction(options: {
    key: string;
    email: string;
    amount: number;
    ref: string;
    onSuccess: (transaction: PaystackTransaction) => void;
    onCancel: () => void;
  }): void;
}

declare global {
  interface Window {
    PaystackPop?: new () => PaystackPopupInstance;
  }
}

const SCRIPT_SRC = "https://js.paystack.co/v2/inline.js";
let scriptPromise: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.PaystackPop) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_SRC;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to load Paystack checkout. Check your connection and try again."));
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

export function isPaystackConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY);
}

interface OpenCheckoutOptions {
  email: string;
  amountMinor: number;
  onSuccess: (reference: string) => void;
  onCancel: () => void;
}

export async function openPaystackCheckout({
  email,
  amountMinor,
  onSuccess,
  onCancel,
}: OpenCheckoutOptions): Promise<void> {
  const key = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;
  if (!key) {
    throw new Error("NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY is not configured.");
  }
  await loadScript();
  if (!window.PaystackPop) {
    throw new Error("Paystack checkout failed to load.");
  }
  const popup = new window.PaystackPop();
  popup.newTransaction({
    key,
    email,
    amount: amountMinor,
    ref: `sendrplus_${crypto.randomUUID()}`,
    onSuccess: (transaction) => onSuccess(transaction.reference),
    onCancel,
  });
}
