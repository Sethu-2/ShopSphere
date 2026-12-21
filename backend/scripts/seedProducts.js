require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Category = require("../models/Category");
const Product = require("../models/Product");

// Each product is assigned to an existing subcategory by its exact name.
// Images are intentionally left empty; we'll add verified product images in a separate step.
const products = [
  // Electronics (9)
  ["Samsung Galaxy S25", "Samsung", 79999, 18, "Smartphones", "Flagship Android smartphone with a vivid display and versatile camera system.", true, 4.6, 128],
  ["Apple iPhone 16", "Apple", 69900, 15, "Smartphones", "Apple smartphone with a powerful processor and advanced camera features.", true, 4.7, 214],
  ["Lenovo IdeaPad Slim 5", "Lenovo", 64990, 12, "Laptops", "Slim everyday laptop designed for productivity, study and entertainment.", true, 4.4, 76],
  ["Apple iPad Air", "Apple", 59900, 10, "Tablets", "Lightweight tablet for creative work, reading and everyday productivity.", false, 4.6, 89],
  ["Sony WH-CH720N Headphones", "Sony", 8990, 24, "Audio", "Wireless over-ear headphones with active noise cancellation.", true, 4.5, 143],
  ["JBL Flip 6 Speaker", "JBL", 9999, 20, "Audio", "Portable Bluetooth speaker with room-filling sound and water resistance.", false, 4.5, 98],
  ["Canon EOS R50 Camera", "Canon", 67990, 7, "Cameras", "Compact mirrorless camera for photography and high-quality video.", false, 4.6, 41],
  ["Apple Watch SE", "Apple", 24900, 16, "Wearables", "Smartwatch for activity tracking, notifications and everyday use.", true, 4.5, 112],
  ["Logitech Pebble Keys 2", "Logitech", 3295, 30, "Audio", "Compact wireless keyboard with a minimalist design.", false, 4.3, 57],

  // Fashion (9)
  ["Men's Classic Oxford Shirt", "Allen Solly", 1799, 35, "Men's Clothing", "Versatile cotton-blend shirt suitable for work and casual occasions.", false, 4.2, 63],
  ["Women's Floral Midi Dress", "AND", 2499, 22, "Women's Clothing", "Lightweight floral midi dress for everyday and occasion wear.", true, 4.4, 48],
  ["Men's Slim Fit Jeans", "Levi's", 2999, 28, "Men's Clothing", "Everyday denim jeans with a modern slim fit.", false, 4.3, 91],
  ["Women's Everyday Sneakers", "Puma", 3499, 18, "Footwear", "Comfortable sneakers designed for daily walking and casual outfits.", true, 4.4, 72],
  ["Classic Leatherette Handbag", "Lavie", 2199, 20, "Bags", "Structured everyday handbag with practical storage compartments.", false, 4.1, 39],
  ["Men's Casual Hoodie", "Roadster", 1499, 26, "Men's Clothing", "Soft casual hoodie for comfortable everyday layering.", false, 4.2, 54],
  ["Women's Ethnic Kurta", "Biba", 1899, 24, "Women's Clothing", "Printed kurta with a comfortable fit for everyday ethnic styling.", true, 4.3, 67],
  ["Unisex Running Shoes", "Adidas", 4299, 17, "Footwear", "Lightweight running shoes with cushioned support.", false, 4.5, 103],
  ["Minimal Dial Wrist Watch", "Fossil", 5999, 11, "Watches", "Minimal analog wristwatch suitable for formal and casual wear.", false, 4.4, 46],

  // Home & Kitchen (9)
  ["Digital Air Fryer 4.2L", "Philips", 7999, 14, "Kitchen Appliances", "Air fryer for preparing everyday meals with little or no added oil.", true, 4.5, 87],
  ["Mixer Grinder 750W", "Preethi", 4299, 19, "Kitchen Appliances", "Multi-purpose mixer grinder for daily kitchen preparation.", false, 4.3, 74],
  ["Drip Coffee Maker", "Havells", 2499, 13, "Kitchen Appliances", "Simple drip coffee maker for convenient home brewing.", false, 4.1, 32],
  ["Non-Stick Cookware Set", "Prestige", 3499, 16, "Cookware", "Everyday cookware set designed for convenient home cooking.", true, 4.2, 59],
  ["Cotton Bedsheet Set", "Wakefit", 1599, 25, "Home Decor", "Soft printed bedsheet set for a comfortable bedroom setup.", false, 4.3, 81],
  ["Modern Table Lamp", "Home Centre", 1299, 21, "Home Decor", "Contemporary table lamp for bedside or desk lighting.", false, 4.2, 44],
  ["Modular Storage Organizer", "Cello", 899, 32, "Furniture", "Practical organizer to keep household essentials neatly arranged.", false, 4.0, 28],
  ["Kitchen Storage Container Set", "Borosil", 1199, 27, "Kitchen Appliances", "Reusable containers for organizing pantry ingredients.", false, 4.4, 66],
  ["Ergonomic Study Chair", "Green Soul", 6999, 8, "Furniture", "Supportive chair designed for home study and desk work.", true, 4.3, 52],

  // Beauty & Personal Care (9)
  ["Gentle Foaming Face Wash", "Cetaphil", 399, 40, "Skincare", "Gentle daily cleanser for removing dirt and excess oil.", false, 4.4, 121],
  ["Daily Hydration Moisturizer", "Neutrogena", 599, 34, "Skincare", "Lightweight moisturizer for everyday skin hydration.", true, 4.3, 96],
  ["Ultra Light Sunscreen SPF 50", "Minimalist", 499, 31, "Skincare", "Lightweight broad-spectrum sunscreen for daily outdoor use.", true, 4.5, 138],
  ["Vitamin C Face Serum", "Plum", 599, 29, "Skincare", "Face serum formulated for a simple daily skincare routine.", false, 4.2, 73],
  ["Nourishing Shampoo", "Dove", 349, 36, "Haircare", "Everyday shampoo for cleansing and softening hair.", false, 4.1, 62],
  ["Smoothening Conditioner", "L'Oreal Paris", 399, 30, "Haircare", "Conditioner for smoother and easier-to-manage hair.", false, 4.2, 58],
  ["Everyday Nude Lipstick", "Maybelline", 499, 25, "Makeup", "Wearable nude lipstick shade for everyday makeup looks.", true, 4.3, 91],
  ["Rechargeable Grooming Trimmer", "Philips", 1799, 18, "Grooming", "Rechargeable trimmer for convenient personal grooming.", false, 4.4, 84],
  ["Nourishing Body Lotion", "Nivea", 299, 42, "Skincare", "Daily body lotion for soft and moisturized skin.", false, 4.2, 77],

  // Sports & Fitness (9)
  ["Adjustable Dumbbell Pair", "Kore", 2499, 15, "Fitness Equipment", "Adjustable dumbbell pair for strength training at home.", true, 4.3, 68],
  ["Anti-Slip Yoga Mat", "Boldfit", 899, 30, "Fitness Equipment", "Textured yoga mat for stretching, yoga and floor workouts.", false, 4.4, 93],
  ["Resistance Bands Set", "Strauss", 599, 35, "Fitness Equipment", "Resistance bands for mobility and strength exercises.", false, 4.2, 57],
  ["Speed Skipping Rope", "Cockatoo", 399, 28, "Fitness Equipment", "Adjustable skipping rope for cardio workouts.", false, 4.1, 46],
  ["English Willow Cricket Bat", "SG", 4999, 9, "Outdoor Gear", "Cricket bat designed for practice and recreational matches.", true, 4.5, 39],
  ["Training Football Size 5", "Nivia", 799, 24, "Outdoor Gear", "Durable size-five football for training and recreational play.", false, 4.3, 72],
  ["Lightweight Gym Duffel Bag", "Decathlon", 1299, 18, "Sportswear", "Compact duffel bag for carrying workout essentials.", false, 4.2, 41],
  ["Men's Training T-Shirt", "HRX", 799, 26, "Sportswear", "Breathable training T-shirt for gym and everyday workouts.", false, 4.1, 64],
  ["Digital Fitness Band", "boAt", 1999, 20, "Sportswear", "Fitness band for tracking daily activity and basic workout metrics.", true, 4.0, 88],

  // Books & Stationery (9)
  ["The Alchemist", "HarperCollins", 299, 25, "Fiction", "Popular inspirational fiction novel by Paulo Coelho.", true, 4.6, 310],
  ["Atomic Habits", "Penguin", 499, 32, "Fiction", "Practical book about building habits and improving routines.", true, 4.7, 425],
  ["JavaScript: The Definitive Guide", "O'Reilly", 899, 12, "Education", "Technical reference covering the JavaScript language and web development.", false, 4.5, 83],
  ["Data Structures and Algorithms in Java", "Pearson", 749, 14, "Education", "Learning resource covering core data structures and algorithms using Java.", false, 4.3, 57],
  ["A5 Ruled Notebook Set", "Classmate", 249, 40, "Notebooks", "Set of ruled notebooks for class notes and everyday writing.", false, 4.2, 91],
  ["Undated Weekly Planner", "Factor Notes", 399, 22, "Notebooks", "Weekly planner for organizing tasks, schedules and priorities.", true, 4.4, 48],
  ["Gel Pen Pack of 10", "Pilot", 299, 35, "Office Supplies", "Smooth-writing gel pens for study and office use.", false, 4.3, 76],
  ["Watercolour Art Set", "Camel", 549, 17, "Office Supplies", "Watercolour set for sketching, painting and creative projects.", false, 4.2, 43],
  ["Mesh Desk Organizer", "Kangaro", 349, 20, "Office Supplies", "Compact desk organizer for stationery and small office essentials.", false, 4.1, 37],

  // Toys & Baby (9)
  ["Creative Building Blocks 300 pcs", "LEGO", 1999, 14, "Educational Toys", "Building block set that encourages creativity and construction play.", true, 4.7, 109],
  ["Wooden Shape Sorter", "Shumee", 699, 18, "Educational Toys", "Wooden shape sorter for early learning and hand-eye coordination.", false, 4.4, 51],
  ["Family Board Game", "Hasbro", 999, 16, "Games", "Family-friendly board game for group play and entertainment.", true, 4.3, 73],
  ["Remote Control Racing Car", "Webby", 1299, 12, "Games", "Remote-control car for indoor and outdoor play.", false, 4.1, 44],
  ["Interactive Learning Tablet Toy", "VTech", 1599, 10, "Educational Toys", "Interactive learning toy with age-appropriate activities.", false, 4.2, 38],
  ["Soft Plush Teddy Bear", "Dimpy", 599, 23, "Baby Toys", "Soft plush toy for playtime and gifting.", false, 4.5, 67],
  ["Cotton Baby Blanket", "Babyhug", 499, 26, "Baby Care", "Soft cotton blanket for a baby's everyday comfort.", false, 4.3, 59],
  ["Baby Feeding Starter Set", "Mee Mee", 799, 19, "Baby Care", "Feeding essentials set for everyday baby care routines.", true, 4.2, 46],
  ["Stacking Rings Toy", "Fisher-Price", 549, 21, "Baby Toys", "Colourful stacking toy for early sensory and motor-skill play.", false, 4.4, 82],

  // Accessories (9)
  ["Polarized Wayfarer Sunglasses", "Fastrack", 1299, 20, "Sunglasses", "Classic wayfarer-style sunglasses for everyday outdoor use.", true, 4.3, 74],
  ["Classic Bifold Wallet", "WildHorn", 799, 24, "Wallets", "Compact bifold wallet with organized card and cash slots.", false, 4.2, 61],
  ["Reversible Casual Belt", "Woodland", 999, 18, "Belts", "Reversible belt designed to pair with casual and formal outfits.", false, 4.1, 43],
  ["Minimal Analog Watch", "Titan", 2499, 15, "Watches", "Minimal analog watch for everyday styling.", true, 4.4, 87],
  ["Everyday Laptop Backpack", "American Tourister", 1899, 22, "Travel Accessories", "Padded backpack with compartments for a laptop and daily essentials.", false, 4.3, 92],
  ["Travel Organizer Pouch Set", "uppercase", 699, 27, "Travel Accessories", "Set of lightweight pouches for organizing travel essentials.", false, 4.2, 36],
  ["Protective Laptop Sleeve 15.6-inch", "DailyObjects", 1199, 16, "Travel Accessories", "Padded sleeve designed to protect a 15.6-inch laptop.", false, 4.4, 55],
  ["Premium Card Holder", "Hidesign", 1499, 13, "Wallets", "Slim card holder for carrying essential cards.", false, 4.3, 31],
  ["Compact Travel Toiletry Kit", "Safari", 899, 19, "Travel Accessories", "Compact organizer for toiletries and personal travel items.", false, 4.1, 28],
];

const run = async () => {
  try {
    await connectDB();

    const categories = await Category.find({ isActive: true }).select("_id name parentCategory");
    const subcategories = categories.filter((category) => category.parentCategory);
    const categoryByName = new Map(subcategories.map((category) => [category.name, category]));

    const missing = [...new Set(products.map((product) => product[4]))]
      .filter((name) => !categoryByName.has(name));

    if (missing.length) {
      throw new Error(`Missing active subcategories: ${missing.join(", ")}. Seed categories first.`);
    }

    let inserted = 0;
    let updated = 0;

    for (const [name, brand, price, stock, subcategoryName, description, isFeatured, ratings, numReviews] of products) {
      const category = categoryByName.get(subcategoryName);
      const existing = await Product.findOne({ name, category: category._id });

      const productData = {
        name,
        description,
        price,
        category: category._id,
        brand: brand.trim(),
        stock,
        ratings,
        numReviews,
        isFeatured,
      };

      if (existing) {
        // Keep any images already uploaded manually; update only catalogue fields.
        await Product.updateOne({ _id: existing._id }, { $set: productData });
        updated += 1;
      } else {
        await Product.create(productData);
        inserted += 1;
      }
    }

    console.log("ShopSphere product catalogue seeding completed.");
    console.log(`Products in seed list: ${products.length}`);
    console.log(`Inserted: ${inserted}`);
    console.log(`Updated: ${updated}`);
    console.log("Product images have been left empty for the image setup task.");
  } catch (error) {
    console.error("Product catalogue seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

run();
