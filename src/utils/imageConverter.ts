import path from "path";
import sharp from "sharp";

export const convertToWebp = async (
  originalFilePath: string
): Promise<string> => {
  const ext = path.extname(originalFilePath);
  const baseName = path.basename(originalFilePath, ext);
  const dirName = path.dirname(originalFilePath);

  const webpFilePath = path.join(dirName, `${baseName}.webp`);

  await sharp(originalFilePath).webp({ quality: 80 }).toFile(webpFilePath);

  return webpFilePath;
};
