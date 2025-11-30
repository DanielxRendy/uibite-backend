import mongoose from "mongoose";
import App from "../src/models/app";
import Component from "../src/models/component";
import GlobalComponent from "../src/models/globalComponent";
import Screen from "../src/models/screen";
import sharp from "sharp";
import path from "path";
import fs from "fs";
import { promisify } from "util";
import sanitizedConfig from "../src/config";

const unlinkAsync = promisify(fs.unlink);
const existsAsync = promisify(fs.exists);

interface ConversionStats {
  total: number;
  converted: number;
  failed: number;
  skipped: number;
}

/**
 * Convert image to WebP format
 */
async function convertToWebP(
  inputPath: string,
  outputPath: string
): Promise<void> {
  try {
    await sharp(inputPath)
      .webp({ quality: 85 }) // Adjust quality as needed (1-100)
      .toFile(outputPath);
  } catch (error) {
    console.error(`Error converting image:`, error);
    throw error;
  }
}

/**
 * Process a single image file
 */
async function processImage(
  imagePath: string,
  baseName: string
): Promise<string | null> {
  // Skip if already WebP
  if (imagePath.toLowerCase().endsWith(".webp")) {
    console.log(`Skipping already WebP: ${baseName}`);
    return null;
  }

  // Skip if not an image file
  if (!imagePath.match(/\.(jpg|jpeg|png)$/i)) {
    console.log(`Skipping non-image file: ${imagePath}`);
    return null;
  }

  const fullPath = path.join(process.cwd(), imagePath);

  // Check if file exists
  if (!fs.existsSync(fullPath)) {
    console.log(`File not found: ${fullPath}`);
    return null;
  }

  try {
    // Generate WebP path
    const webpPath = fullPath.replace(/\.(jpg|jpeg|png)$/i, ".webp");
    const webpRelativePath = imagePath.replace(/\.(jpg|jpeg|png)$/i, ".webp");

    // Check if WebP already exists
    if (fs.existsSync(webpPath)) {
      console.log(`WebP already exists: ${webpRelativePath}`);
      return webpRelativePath;
    }

    // Convert to WebP
    console.log(`Converting to WebP: ${baseName}`);
    await convertToWebP(fullPath, webpPath);

    console.log(`✓ Converted: ${baseName}`);
    return webpRelativePath;
  } catch (error) {
    console.error(`✗ Failed to process ${baseName}:`, error);
    return null;
  }
}

/**
 * Convert App images
 */
async function convertAppImages(): Promise<ConversionStats> {
  console.log("\n=== Converting App Images ===");
  const stats: ConversionStats = {
    total: 0,
    converted: 0,
    failed: 0,
    skipped: 0,
  };

  const apps = await App.find({ deletedAt: null });
  console.log(`Found ${apps.length} apps to process`);

  for (const app of apps) {
    let updated = false;

    // Convert iconFile
    if (app.iconFile) {
      stats.total++;
      console.log(`\nProcessing App: ${app.name} - iconFile`);
      const newPath = await processImage(app.iconFile, `app_${app._id}_icon`);
      if (newPath && newPath !== app.iconFile) {
        app.iconFile = newPath;
        updated = true;
        stats.converted++;
      } else if (app.iconFile.includes(".webp")) {
        stats.skipped++;
      } else if (newPath === null) {
        stats.failed++;
      } else {
        stats.skipped++; // Already exists
      }
    }

    // Convert screenshots
    if (app.screenshots && app.screenshots.length > 0) {
      const newScreenshots: string[] = [];
      for (let i = 0; i < app.screenshots.length; i++) {
        stats.total++;
        const screenshot = app.screenshots[i];
        console.log(
          `\nProcessing App: ${app.name} - screenshot ${i + 1}/${
            app.screenshots.length
          }`
        );
        const newPath = await processImage(
          screenshot,
          `app_${app._id}_screenshot_${i}`
        );
        if (newPath && newPath !== screenshot) {
          newScreenshots.push(newPath);
          stats.converted++;
          updated = true;
        } else if (screenshot.includes(".webp")) {
          newScreenshots.push(screenshot);
          stats.skipped++;
        } else if (newPath === null) {
          newScreenshots.push(screenshot);
          stats.failed++;
        } else {
          newScreenshots.push(newPath); // Already exists
          stats.skipped++;
        }
      }
      if (newScreenshots.length > 0 && updated) {
        app.screenshots = newScreenshots;
      }
    }

    if (updated) {
      await app.save();
      console.log(`✓ Updated App: ${app.name}`);
    }
  }

  return stats;
}

/**
 * Convert Component images
 */
async function convertComponentImages(): Promise<ConversionStats> {
  console.log("\n=== Converting Component Images ===");
  const stats: ConversionStats = {
    total: 0,
    converted: 0,
    failed: 0,
    skipped: 0,
  };

  const components = await Component.find({ deletedAt: null });
  console.log(`Found ${components.length} components to process`);

  for (const component of components) {
    let updated = false;

    // Convert screens
    if (component.screens && component.screens.length > 0) {
      const newScreens: string[] = [];
      for (let i = 0; i < component.screens.length; i++) {
        stats.total++;
        const screen = component.screens[i];
        console.log(
          `\nProcessing Component: ${component.name} - screen ${i + 1}/${
            component.screens.length
          }`
        );
        const newPath = await processImage(
          screen,
          `component_${component._id}_screen_${i}`
        );
        if (newPath && newPath !== screen) {
          newScreens.push(newPath);
          stats.converted++;
          updated = true;
        } else if (screen.includes(".webp")) {
          newScreens.push(screen);
          stats.skipped++;
        } else if (newPath === null) {
          newScreens.push(screen);
          stats.failed++;
        } else {
          newScreens.push(newPath); // Already exists
          stats.skipped++;
        }
      }
      if (newScreens.length > 0 && updated) {
        component.screens = newScreens;
      }
    }

    if (updated) {
      await component.save();
      console.log(`✓ Updated Component: ${component.name}`);
    }
  }

  return stats;
}

/**
 * Convert GlobalComponent images
 */
async function convertGlobalComponentImages(): Promise<ConversionStats> {
  console.log("\n=== Converting GlobalComponent Images ===");
  const stats: ConversionStats = {
    total: 0,
    converted: 0,
    failed: 0,
    skipped: 0,
  };

  const globalComponents = await GlobalComponent.find({ deletedAt: null });
  console.log(`Found ${globalComponents.length} global components to process`);

  for (const gc of globalComponents) {
    let updated = false;

    // Convert screenshots
    if (gc.screenshots && gc.screenshots.length > 0) {
      const newScreenshots: string[] = [];
      for (let i = 0; i < gc.screenshots.length; i++) {
        stats.total++;
        const screenshot = gc.screenshots[i];
        console.log(
          `\nProcessing GlobalComponent: ${gc.name} - screenshot ${i + 1}/${
            gc.screenshots.length
          }`
        );
        const newPath = await processImage(
          screenshot,
          `global_component_${gc._id}_screenshot_${i}`
        );
        if (newPath && newPath !== screenshot) {
          newScreenshots.push(newPath);
          stats.converted++;
          updated = true;
        } else if (screenshot.includes(".webp")) {
          newScreenshots.push(screenshot);
          stats.skipped++;
        } else if (newPath === null) {
          newScreenshots.push(screenshot);
          stats.failed++;
        } else {
          newScreenshots.push(newPath); // Already exists
          stats.skipped++;
        }
      }
      if (newScreenshots.length > 0 && updated) {
        gc.screenshots = newScreenshots;
      }
    }

    if (updated) {
      await gc.save();
      console.log(`✓ Updated GlobalComponent: ${gc.name}`);
    }
  }

  return stats;
}

/**
 * Convert Screen images
 */
async function convertScreenImages(): Promise<ConversionStats> {
  console.log("\n=== Converting Screen Images ===");
  const stats: ConversionStats = {
    total: 0,
    converted: 0,
    failed: 0,
    skipped: 0,
  };

  const screens = await Screen.find({ deletedAt: null });
  console.log(`Found ${screens.length} screens to process`);

  for (const screen of screens) {
    let updated = false;

    // Convert image
    if (screen.image) {
      stats.total++;
      console.log(`\nProcessing Screen: ${screen.name || screen._id} - image`);
      const newPath = await processImage(screen.image, `screen_${screen._id}`);
      if (newPath && newPath !== screen.image) {
        screen.image = newPath;
        updated = true;
        stats.converted++;
      } else if (screen.image.includes(".webp")) {
        stats.skipped++;
      } else if (newPath === null) {
        stats.failed++;
      } else {
        stats.skipped++; // Already exists
      }
    }

    if (updated) {
      await screen.save();
      console.log(`✓ Updated Screen: ${screen.name || screen._id}`);
    }
  }

  return stats;
}

/**
 * Delete old PNG/JPG files (optional cleanup)
 */
async function cleanupOldImages(deleteOriginals: boolean = false) {
  if (!deleteOriginals) {
    console.log(
      "\nSkipping cleanup of original files (use --delete-originals flag to enable)"
    );
    return;
  }

  console.log("\n=== Cleaning Up Original Images ===");
  let deletedCount = 0;

  const uploadsDir = path.join(process.cwd(), "uploads");
  const folders = ["screen", "screenshot", "component", "global-component"];

  for (const folder of folders) {
    const folderPath = path.join(uploadsDir, folder);
    if (!fs.existsSync(folderPath)) continue;

    const files = fs.readdirSync(folderPath);
    for (const file of files) {
      if (file.match(/\.(jpg|jpeg|png)$/i)) {
        const filePath = path.join(folderPath, file);
        const webpPath = filePath.replace(/\.(jpg|jpeg|png)$/i, ".webp");

        // Only delete if WebP version exists
        if (fs.existsSync(webpPath)) {
          try {
            await unlinkAsync(filePath);
            console.log(`Deleted: ${folder}/${file}`);
            deletedCount++;
          } catch (error) {
            console.error(`Failed to delete ${filePath}:`, error);
          }
        }
      }
    }
  }

  console.log(`✓ Deleted ${deletedCount} original files`);
}

/**
 * Main conversion function
 */
async function main() {
  try {
    // Check for delete flag
    const deleteOriginals = process.argv.includes("--delete-originals");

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

    const totalStats: ConversionStats = {
      total: 0,
      converted: 0,
      failed: 0,
      skipped: 0,
    };

    // Convert all images
    const appStats = await convertAppImages();
    const componentStats = await convertComponentImages();
    const globalComponentStats = await convertGlobalComponentImages();
    const screenStats = await convertScreenImages();

    // Aggregate stats
    totalStats.total =
      appStats.total +
      componentStats.total +
      globalComponentStats.total +
      screenStats.total;
    totalStats.converted =
      appStats.converted +
      componentStats.converted +
      globalComponentStats.converted +
      screenStats.converted;
    totalStats.failed =
      appStats.failed +
      componentStats.failed +
      globalComponentStats.failed +
      screenStats.failed;
    totalStats.skipped =
      appStats.skipped +
      componentStats.skipped +
      globalComponentStats.skipped +
      screenStats.skipped;

    // Print summary
    console.log("\n\n=== CONVERSION SUMMARY ===");
    console.log(`Total images processed: ${totalStats.total}`);
    console.log(`✓ Successfully converted: ${totalStats.converted}`);
    console.log(`⊘ Skipped (already WebP): ${totalStats.skipped}`);
    console.log(`✗ Failed: ${totalStats.failed}`);

    console.log("\nBreakdown by model:");
    console.log(
      `  App: ${appStats.converted}/${appStats.total} converted, ${appStats.skipped} skipped, ${appStats.failed} failed`
    );
    console.log(
      `  Component: ${componentStats.converted}/${componentStats.total} converted, ${componentStats.skipped} skipped, ${componentStats.failed} failed`
    );
    console.log(
      `  GlobalComponent: ${globalComponentStats.converted}/${globalComponentStats.total} converted, ${globalComponentStats.skipped} skipped, ${globalComponentStats.failed} failed`
    );
    console.log(
      `  Screen: ${screenStats.converted}/${screenStats.total} converted, ${screenStats.skipped} skipped, ${screenStats.failed} failed`
    );

    // Optional cleanup
    await cleanupOldImages(deleteOriginals);

    console.log("\n✓ Conversion completed!");
  } catch (error) {
    console.error("\n✗ Error during conversion:", error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log("✓ MongoDB connection closed");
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
