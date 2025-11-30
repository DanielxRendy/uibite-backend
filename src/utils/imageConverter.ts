import path from "path";
import sharp from "sharp";
import fs from "fs";
import { promisify } from "util";

const unlinkAsync = promisify(fs.unlink);

export const convertToWebp = async (
  originalFilePath: string,
  deleteOriginal: boolean = true
): Promise<string> => {
  const ext = path.extname(originalFilePath);
  const baseName = path.basename(originalFilePath, ext);
  const dirName = path.dirname(originalFilePath);

  const webpFilePath = path.join(dirName, `${baseName}.webp`);

  await sharp(originalFilePath).webp({ quality: 85 }).toFile(webpFilePath);

  // Delete original file if requested
  if (deleteOriginal) {
    try {
      await unlinkAsync(originalFilePath);
    } catch (error) {
      console.error(`Failed to delete original file: ${originalFilePath}`, error);
    }
  }

  return webpFilePath;
};
