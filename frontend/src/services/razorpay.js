let scriptPromise = null;

export function loadRazorpayScript() {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  if (!scriptPromise) {
    scriptPromise = new Promise((resolve) => {
      const existing = document.querySelector(
        'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
      );
      if (existing) {
        existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
        existing.addEventListener("error", () => resolve(false), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(Boolean(window.Razorpay));
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }
  return scriptPromise;
}

export async function openRazorpayCheckout({
  keyId,
  amountPaise,
  currency,
  orderId,
  orderNumber,
  customerName,
  customerEmail,
  customerPhone,
  onSuccess,
  onFailure,
  onDismiss,
}) {
  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    throw new Error("Could not load Razorpay Checkout SDK. Please check your network connection.");
  }

  let settled = false;
  const rzp = new window.Razorpay({
    key: keyId,
    amount: amountPaise,
    currency,
    name: "ShopSphere",
    description: `Order ${orderNumber}`,
    order_id: orderId,
    prefill: {
      name: customerName,
      email: customerEmail,
      contact: customerPhone,
    },
    theme: { color: "#1D4ED8" },
    handler: (response) => {
      settled = true;
      onSuccess(response);
    },
    modal: {
      ondismiss: () => {
        if (!settled) onDismiss();
      },
    },
  });

  rzp.on("payment.failed", (failure) => {
    settled = true;
    onFailure(
      failure?.error?.description || failure?.error?.reason || "Payment was declined by the gateway."
    );
  });

  rzp.open();
}
