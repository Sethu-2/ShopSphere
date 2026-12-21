require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Category = require("../models/Category");

// Initial ShopSphere marketplace categories.
// Images are temporary remote URLs; we can replace them with managed assets later.
const categories = [
  {
    name: "Electronics",
    description: "Smartphones, laptops, tablets, cameras and electronic accessories.",
    image: "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=900&auto=format&fit=crop&q=85",
  },
  {
    name: "Fashion",
    description: "Clothing, footwear and everyday fashion for men and women.",
    image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=900&auto=format&fit=crop&q=85",
  },
  {
    name: "Home & Kitchen",
    description: "Kitchen essentials, home appliances, furniture and decor.",
    image: "https://images.unsplash.com/photo-1556911220-bff31c812dba?w=900&auto=format&fit=crop&q=85",
  },
  {
    name: "Beauty & Personal Care",
    description: "Skincare, haircare, grooming and personal care essentials.",
    image: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=900&auto=format&fit=crop&q=85",
  },
  {
    name: "Sports & Fitness",
    description: "Fitness equipment, sports gear and active-lifestyle accessories.",
    image: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=900&auto=format&fit=crop&q=85",
  },
  {
    name: "Books & Stationery",
    description: "Books, notebooks, writing supplies and office essentials.",
    image: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?w=900&auto=format&fit=crop&q=85",
  },
  {
    name: "Toys & Baby",
    description: "Toys, games, learning products and baby essentials.",
    image: "https://images.unsplash.com/photo-1558060370-d644479cb6f7?w=900&auto=format&fit=crop&q=85",
  },
  {
    name: "Accessories",
    description: "Watches, bags, wallets, sunglasses and everyday accessories.",
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900&auto=format&fit=crop&q=85",
  },
];

const seedCategories = async () => {
  try {
    await connectDB();

    const operations = categories.map((category) => ({
      updateOne: {
        filter: { name: category.name },
        update: {
          $set: {
            description: category.description,
            image: category.image,
            isActive: true,
          },
          $setOnInsert: {
            name: category.name,
          },
        },
        upsert: true,
      },
    }));

    const result = await Category.bulkWrite(operations);

    console.log("ShopSphere category seeding completed.");
    console.log(`Categories in seed list: ${categories.length}`);
    console.log(`Inserted: ${result.upsertedCount}`);
    console.log(`Updated: ${result.modifiedCount}`);
  } catch (error) {
    console.error("Category seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedCategories();
