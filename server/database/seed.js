// Runs every seeder in database/seeders, in filename (timestamp) order.
// Seeders are idempotent upserts, so this is safe to run any number of times.
//   npm run seed
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const SEEDERS_DIR = path.join(__dirname, "seeders");

async function run() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set");

  await mongoose.connect(process.env.MONGODB_URI);
  console.log(`Connected to ${mongoose.connection.name}`);

  const files = fs.readdirSync(SEEDERS_DIR).filter((f) => f.endsWith(".js")).sort();

  for (const file of files) {
    const seeder = require(path.join(SEEDERS_DIR, file));
    if (typeof seeder !== "function") {
      throw new Error(`${file} must export a function (module.exports = fn)`);
    }
    console.log(`> ${file}`);
    await seeder();
  }
}

run()
  .then(() => {
    console.log("Seeding complete");
    process.exitCode = 0;
  })
  .catch((err) => {
    console.error("Seeding failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
