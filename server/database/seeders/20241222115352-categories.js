
const Category = require("../models/categories");

const seedCategories = async () => {
  try {
    const categories = [
      {
        _id: "6747391e0667ff4f30be9dbb",
        category: "Technology",
      },
      {
        _id: "674739360667ff4f30be9dbc",
        category: "Health & Wellness",
      },
      {
        _id: "6747394f0667ff4f30be9dbd",
        category: "Lifestyle",
      },
      {
        _id: "6747396b0667ff4f30be9dbe",
        category: "Business & Finance",
      },
      {
        _id: "6747397f0667ff4f30be9dbf",
        category: "Education",
      },
      {
        _id: "6758508b02b62a1ec2a56802",
        category: "Food & Drink",
      },
      {
        _id: "6758508b02b62a1ec2a56803",
        category: "Entertainment",
      },
      {
        _id: "6758508b02b62a1ec2a56804",
        category: "Environment & Sustainability",
      },
      {
        _id: "6758508b02b62a1ec2a56805",
        category: "Sports",
      },
      {
        _id: "6758508b02b62a1ec2a56806",
        category: "Art & Culture",
      },
      {
        _id: "6758508b02b62a1ec2a56807",
        category: "Parenting & Family",
      },
      {
        _id: "6758508b02b62a1ec2a56808",
        category: "Science",
      },
      {
        _id: "6758508b02b62a1ec2a56809",
        category: "Politics & Current Affairs",
      },
      {
        _id: "6758508b02b62a1ec2a5680a",
        category: "Travel",
      },
      {
        _id: "6758508b02b62a1ec2a5680b",
        category: "DIY & Hobbies",
      },
      {
        _id: "6758508b02b62a1ec2a5680c",
        category: "Personal Blogs",
      },
    ];

    const operations = categories.map((category) => ({
      updateOne: {
        filter: { _id: category._id },
        update: { $set: { category: category.category } },
        upsert: true,
      },
    }));

    const result = await Category.bulkWrite(operations);

    console.log(
      `Categories seeded successfully: ${result.upsertedCount} inserted, ${result.modifiedCount} updated`
    );
  } catch (error) {
    console.error("Category seeding failed:", error);
    throw error;
  }
};

module.exports = seedCategories;
