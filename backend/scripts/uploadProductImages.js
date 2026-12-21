
require("dotenv").config();

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const cloudinary = require("../config/cloudinary");
const Product = require("../models/Product");
const imageSources = require("./productImageSources.json");

const CLOUDINARY_FOLDER = "shopsphere/products";
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const SEARCH_DELAY_MS = 2500;
const MAX_RETRIES = 4;

const CANDIDATES_FILE = path.join(
  __dirname,
  "productImageCandidates.json"
);

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Wikimedia request with retry handling
const fetchWithRetry = async (url) => {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "ShopSpherePortfolio/1.0",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(30000),
    });

    if (response.ok) return response;

    if (![429, 500, 502, 503, 504].includes(response.status)) {
      throw new Error(`Wikimedia HTTP ${response.status}`);
    }

    if (attempt === MAX_RETRIES) {
      throw new Error(`Wikimedia HTTP ${response.status} after retries`);
    }

    const retryAfter = Number(response.headers.get("retry-after"));

    const waitMs = retryAfter > 0
      ? retryAfter * 1000
      : Math.min(5000 * (2 ** attempt), 60000);

    console.log(
      `Rate limited. Retrying in ${Math.ceil(waitMs / 1000)} seconds...`
    );

    await sleep(waitMs);
  }
};

// Search multiple image candidates for one product
const searchCommonsImages = async (searchQuery) => {
  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: searchQuery,
    gsrnamespace: "6",
    gsrlimit: "5",
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    iiurlwidth: "1000",
    format: "json",
    formatversion: "2",
    maxlag: "5",
  });

  const response = await fetchWithRetry(
    `https://commons.wikimedia.org/w/api.php?${params}`
  );

  const data = await response.json();
  const pages = data.query?.pages || [];

  return pages
    .map((page) => {
      const info = page.imageinfo?.[0];

      if (!info || !info.mime?.startsWith("image/")) {
        return null;
      }

      if (info.width < 300 || info.height < 300) {
        return null;
      }

      const metadata = info.extmetadata || {};

      return {
        fileTitle: page.title,
        imageUrl: info.thumburl || info.url,
        sourceUrl: info.descriptionurl,
        license:
          metadata.LicenseShortName?.value || "Not identified",
        artist:
          metadata.Artist?.value || "Not specified",
        width: info.width,
        height: info.height,
      };
    })
    .filter(Boolean);
};

// SEARCH MODE
// Saves candidates locally. Does not upload anything.
const runSearch = async () => {
  const candidates = [];

  console.log(`Searching ${imageSources.length} products...`);
  console.log("Search mode: no database changes.\n");

  for (let i = 0; i < imageSources.length; i++) {
    const product = imageSources[i];

    console.log(
      `[${i + 1}/${imageSources.length}] ${product.name}`
    );

    try {
      const matches = await searchCommonsImages(
        product.searchQuery
      );

      candidates.push({
        name: product.name,
        searchQuery: product.searchQuery,
        candidates: matches,
        status: matches.length ? "candidates_found" : "no_match",
      });

      console.log(`Found ${matches.length} candidates.`);
    } catch (error) {
      candidates.push({
        name: product.name,
        searchQuery: product.searchQuery,
        candidates: [],
        status: "search_failed",
        error: error.message,
      });

      console.log(`Search failed: ${error.message}`);
    }

    if (i < imageSources.length - 1) {
      await sleep(SEARCH_DELAY_MS);
    }
  }

  fs.writeFileSync(
    CANDIDATES_FILE,
    JSON.stringify(candidates, null, 2)
  );

  const found = candidates.filter(
    (item) => item.candidates.length > 0
  ).length;

  console.log("\n========== SEARCH SUMMARY ==========");
  console.log(`Products searched: ${candidates.length}`);
  console.log(`Products with candidates: ${found}`);
  console.log(
    `Products without candidates: ${candidates.length - found}`
  );
  console.log(`Saved to: ${CANDIDATES_FILE}`);
};

// Download approved image
const downloadImage = async (imageUrl) => {
  const parsedUrl = new URL(imageUrl);

  if (parsedUrl.protocol !== "https:") {
    throw new Error("Image URL must use HTTPS");
  }

  const response = await fetch(parsedUrl, {
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new Error(`Download failed: HTTP ${response.status}`);
  }

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.toLowerCase().startsWith("image/")) {
    throw new Error("URL did not return an image");
  }

  const buffer = Buffer.from(await response.arrayBuffer());

  if (!buffer.length || buffer.length > MAX_IMAGE_SIZE) {
    throw new Error("Invalid image size");
  }

  return buffer;
};

// Upload to Cloudinary
const uploadToCloudinary = (buffer, productId) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: CLOUDINARY_FOLDER,
        public_id: `product-${productId}`,
        resource_type: "image",
        overwrite: true,
        invalidate: true,
      },
      (error, result) => {
        if (error) return reject(error);

        if (!result?.secure_url) {
          return reject(
            new Error("Cloudinary did not return a secure URL")
          );
        }

        resolve(result.secure_url);
      }
    );

    stream.end(buffer);
  });
};

// UPLOAD MODE
// Only uploads entries with an approved imageUrl.
const runUpload = async () => {
  const approved = imageSources.filter(
    (item) => item.imageUrl
  );

  if (!approved.length) {
    throw new Error(
      "No approved imageUrl values found in productImageSources.json."
    );
  }

  console.log(`Approved images: ${approved.length}`);
  console.log(
    `Waiting for approval: ${imageSources.length - approved.length}`
  );

  await connectDB();

  const summary = {
    uploaded: 0,
    skipped: 0,
    failed: 0,
    notFound: 0,
  };

  for (const entry of approved) {
    try {
      const product = await Product.findOne({
        name: entry.name,
      });

      if (!product) {
        console.log(`[NOT FOUND] ${entry.name}`);
        summary.notFound++;
        continue;
      }

      if (product.images?.length > 0) {
        console.log(`[SKIPPED - IMAGE EXISTS] ${entry.name}`);
        summary.skipped++;
        continue;
      }

      const buffer = await downloadImage(entry.imageUrl);

      const cloudinaryUrl = await uploadToCloudinary(
        buffer,
        product._id.toString()
      );

      const updated = await Product.updateOne(
        {
          _id: product._id,
          images: { $size: 0 },
        },
        {
          $push: { images: cloudinaryUrl },
        }
      );

      if (!updated.modifiedCount) {
        console.log(`[SKIPPED - PRODUCT CHANGED] ${entry.name}`);
        summary.skipped++;
        continue;
      }

      console.log(`[UPLOADED] ${entry.name}`);
      summary.uploaded++;
    } catch (error) {
      console.error(`[FAILED] ${entry.name}: ${error.message}`);
      summary.failed++;
    }
  }

  console.log("\n========== UPLOAD SUMMARY ==========");

  Object.entries(summary).forEach(([key, value]) => {
    console.log(`${key}: ${value}`);
  });
};

// MAIN
const run = async () => {
  try {
    if (!Array.isArray(imageSources) || imageSources.length !== 72) {
      throw new Error(
        `Expected 72 mappings; found ${imageSources.length}`
      );
    }

    const names = imageSources.map((item) => item.name);

    if (new Set(names).size !== names.length) {
      throw new Error("Duplicate product names found");
    }

    if (process.argv.includes("--search")) {
      await runSearch();
    } else if (process.argv.includes("--upload")) {
      await runUpload();
    } else {
      console.log("Available commands:");
      console.log("node scripts/uploadProductImages.js --search");
      console.log("node scripts/uploadProductImages.js --upload");
      console.log("No action performed.");
    }
  } catch (error) {
    console.error("Image setup stopped:", error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }
};

run();
