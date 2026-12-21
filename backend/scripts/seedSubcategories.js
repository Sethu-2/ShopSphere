require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Category = require("../models/Category");

const subcategories = {
  Electronics: [
    "Smartphones", "Laptops", "Tablets", "Audio", "Cameras", "Wearables",
  ],
  Fashion: [
    "Men's Clothing", "Women's Clothing", "Footwear", "Bags", "Watches",
  ],
  "Home & Kitchen": [
    "Kitchen Appliances", "Furniture", "Home Decor", "Cookware",
  ],
  "Beauty & Personal Care": [
    "Skincare", "Haircare", "Makeup", "Grooming",
  ],
  "Sports & Fitness": [
    "Fitness Equipment", "Sportswear", "Outdoor Gear",
  ],
  "Books & Stationery": [
    "Fiction", "Education", "Notebooks", "Office Supplies",
  ],
  "Toys & Baby": [
    "Educational Toys", "Games", "Baby Care", "Baby Toys",
  ],
  Accessories: [
    "Sunglasses", "Wallets", "Belts", "Travel Accessories",
  ],
};

const seedSubcategories = async () => {
  try {
    await connectDB();

    let inserted = 0;
    let existing = 0;

    for (const [parentName, childNames] of Object.entries(subcategories)) {
      const parent = await Category.findOne({ name: parentName });

      if (!parent) {
        throw new Error(`Main category not found: ${parentName}. Seed main categories first.`);
      }

      if (parent.parentCategory) {
        throw new Error(`${parentName} is not a main category.`);
      }

      for (const childName of childNames) {
        const result = await Category.updateOne(
          { name: childName },
          {
            $setOnInsert: {
              name: childName,
              description: `${childName} products.`,
              image: "",
              parentCategory: parent._id,
              isActive: true,
            },
          },
          { upsert: true }
        );

        if (result.upsertedCount === 1) {
          inserted += 1;
        } else {
          existing += 1;
          const child = await Category.findOne({ name: childName });
          if (String(child.parentCategory || "") !== String(parent._id)) {
            throw new Error(
              `"${childName}" already exists but is not assigned to "${parentName}". No existing category was changed.`
            );
          }
        }
      }
    }

    console.log("ShopSphere subcategory seeding completed.");
    console.log(`Inserted: ${inserted}`);
    console.log(`Already present and correctly mapped: ${existing}`);
  } catch (error) {
    console.error("Subcategory seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

seedSubcategories();
