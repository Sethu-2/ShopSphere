import { useState } from "react";

const API_BASE_URL = "http://localhost:5000/api";
const RAZORPAY_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

// Pass the ShopSphere order ID and the logged-in customer's JWT token as props.
// Example: <RazorpayPaymentButton orderId={order._id} token={token} />
export default function RazorpayPaymentButton({ orderId, token, onPaymentSuccess }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const loadRazorpayScript = () => new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve(true);
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(true), { once: true });
      existing.addEventListener("error", () => reject(new Error("Could not load Razorpay Checkout")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => reject(new Error("Could not load Razorpay Checkout"));
    document.body.appendChild(script);
  });

  const handlePayment = async () => {
    if (!orderId || !token) {
      setMessage("Order ID or login token is missing.");
      return;
    }

    setLoading(true);
    setMessage("Preparing secure payment...");

    try {
      await loadRazorpayScript();

      // Ask our backend to create/retrieve the Razorpay order.
      const createResponse = await fetch(`${API_BASE_URL}/payments/create-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ orderId }),
      });
      const paymentOrder = await createResponse.json();
      if (!createResponse.ok) throw new Error(paymentOrder.message || "Could not create payment order");

      const options = {
        key: paymentOrder.keyId,
        amount: paymentOrder.amount,
        currency: paymentOrder.currency,
        name: "ShopSphere",
        description: `Payment for order ${paymentOrder.shopSphereOrderId}`,
        order_id: paymentOrder.razorpayOrderId,
        handler: async (checkoutResponse) => {
          // Razorpay returns all three fields after successful checkout.
          setMessage("Payment received. Verifying with ShopSphere...");
          try {
            const verifyResponse = await fetch(`${API_BASE_URL}/payments/verify-payment`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                razorpay_order_id: checkoutResponse.razorpay_order_id,
                razorpay_payment_id: checkoutResponse.razorpay_payment_id,
                razorpay_signature: checkoutResponse.razorpay_signature,
              }),
            });
            const verification = await verifyResponse.json();
            if (!verifyResponse.ok) throw new Error(verification.message || "Payment verification failed");
            setMessage("Payment successful. Your order is paid and inventory is committed.");
            onPaymentSuccess?.(verification);
          } catch (verificationError) {
            // Payment may have been captured even if this browser request failed.
            // Do not ask the customer to pay again; webhook/reconciliation can confirm it.
            setMessage(`Payment was submitted, but confirmation needs checking: ${verificationError.message}`);
          }
        },
        modal: {
          ondismiss: () => setMessage("Checkout closed. If you completed payment, check your order status before retrying."),
        },
        theme: { color: "#2563eb" },
      };

      const checkout = new window.Razorpay(options);
      checkout.on("payment.failed", async (event) => {
        const razorpayOrderId = event.error?.metadata?.order_id || paymentOrder.razorpayOrderId;
        try {
          await fetch(`${API_BASE_URL}/payments/failure`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ razorpay_order_id: razorpayOrderId }),
          });
        } catch (failureError) {
          console.error("Could not report payment failure:", failureError);
        }
        setMessage(event.error?.description || "Payment failed. You may retry while your reservation remains active.");
      });

      checkout.open();
      setMessage("");
    } catch (error) {
      setMessage(error.message || "Unable to start payment");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handlePayment}
        disabled={loading}
        className="rounded-md bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Preparing payment..." : "Pay securely with Razorpay"}
      </button>
      {message && <p role="status" className="text-sm text-gray-700">{message}</p>}
    </div>
  );
}
