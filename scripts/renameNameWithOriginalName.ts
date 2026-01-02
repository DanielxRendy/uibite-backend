import mongoose from "mongoose";
import Screen from "../src/models/screen"; // sesuaikan path-nya
import sanitizedConfig from "../src/config";

async function main() {
  try {
    // Connect to MongoDB
    const mongoUri = sanitizedConfig.MONGO_URI || "";
    if (!mongoUri) {
      throw new Error(
        "MONGODB_URI or MONGO_URI environment variable is not set"
      );
    }

    console.log("Connecting to MongoDB...");
    await mongoose.connect(mongoUri);
    console.log("✓ Connected to MongoDB");

    // Ambil semua screens
    const screens = await Screen.find({}).lean();
    console.log(`📦 Ditemukan ${screens.length} documents`);

    // Buat bulk operations
    const bulkOps: any[] = screens.map((screen) => ({
      updateOne: {
        filter: { _id: screen._id },
        update: {
          $set: {
            name: screen.originalName,
            updatedAt: new Date(),
          },
        },
      },
    }));

    // Execute bulk write
    if (bulkOps.length > 0) {
      const result = await Screen.bulkWrite(bulkOps as any);
      console.log(`✅ Update berhasil!`);
      console.log(`📝 Total documents yang diupdate: ${result.modifiedCount}`);
    }
  } catch (error) {
    console.error("❌ Error:", error);
  } finally {
    await mongoose.connection.close();
  }
}

// Run the script
if (require.main === module) {
  // Load environment variables
  require("dotenv").config();

  main()
    .then(() => {
      console.log("\n✓ Script finished successfully");
      process.exit(0);
    })
    .catch((error) => {
      console.error("\n✗ Script failed:", error);
      process.exit(1);
    });
}

export default main;
