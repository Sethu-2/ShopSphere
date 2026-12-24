import { useState } from "react";

const PaymentTest = () => {
  const [loading, setLoading] = useState(false);

  const handlePayment = async () => {
    try {
      setLoading(true);

      // 1. Create Razorpay order through backend
      const token = localStorage.getItem("token");

      const response = await fetch(
        "http://localhost:5000/api/payments/create-order",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            orderId: "6b2bd09f8762187908e2bad8",
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message);
      }

      // 2. Open Razorpay Checkout
      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: "ShopSphere",
        description: "Order Payment",
        order_id: data.razorpayOrderId,

        handler: async function (paymentResponse) {
          // 3. Send all three values to backend
          const verifyResponse = await fetch(
            "http://localhost:5000/api/payments/verify-payment",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify(paymentResponse),
            }
          );

          const verifyData = await verifyResponse.json();

          alert(JSON.stringify(verifyData, null, 2));
        },

        theme: {
          color: "#2563eb",
        },
      };

      // Load Razorpay checkout script
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";

      script.onload = () => {
        const razorpay = new window.Razorpay(options);
        razorpay.open();
        setLoading(false);
      };

      script.onerror = () => {
        alert("Unable to load Razorpay Checkout");
        setLoading(false);
      };

      document.body.appendChild(script);

    } catch (error) {
      alert(error.message);
      setLoading(false);
    }
  };

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">
        ShopSphere Payment Test
      </h1>

      <button
        onClick={handlePayment}
        disabled={loading}
        className="mt-5 rounded bg-blue-600 px-6 py-3 text-white"
      >
        {loading ? "Processing..." : "Pay with Razorpay"}
      </button>
    </div>
  );
};

export default PaymentTest;