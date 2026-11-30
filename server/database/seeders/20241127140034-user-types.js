
const UserType = require("../models/user_types");

const seedUserTypes = async () => {
  try {
    const userTypes = [
      {
        _id: "67472a0c659bfab478d1ef7c",
        user_type: "user",
      },
      {
        _id: "67472a35659bfab478d1ef7e",
        user_type: "admin",
      },
    ];

    for (const type of userTypes) {
      await UserType.updateOne(
        { _id: type._id },
        { $set: { user_type: type.user_type } },
        { upsert: true }
      );
    }

    console.log("User types seeded successfully");
  } catch (error) {
    console.error("User type seeding failed:", error);
    throw error;
  }
};

module.exports = seedUserTypes;
