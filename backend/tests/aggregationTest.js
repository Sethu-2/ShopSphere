
const {
  aggregateOrderItems,
} = require("../utils/inventoryUtils");

const testAggregation = () => {
  try {
    const orderItems = [
      {
        product: "PRODUCT_A",
        quantity: 2,
      },
      {
        product: "PRODUCT_B",
        quantity: 1,
      },
      {
        product: "PRODUCT_A",
        quantity: 3,
      },
    ];

    const result = aggregateOrderItems(orderItems);

    console.log("Aggregated items:", result);

    const productA = result.find(
      (item) => item.productId === "PRODUCT_A"
    );

    const productB = result.find(
      (item) => item.productId === "PRODUCT_B"
    );

    if (
      result.length === 2 &&
      productA.quantity === 5 &&
      productB.quantity === 1
    ) {
      console.log("PASS: Duplicate products aggregated correctly");
    } else {
      throw new Error("Aggregation test failed");
    }

  } catch (error) {
    console.error("Test failed:", error.message);
  }
};

testAggregation();
