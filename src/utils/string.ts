import randomstring from "randomstring";
import path from "path";

export const generateSerialKey = (): string => {
  const segment = () =>
    randomstring.generate({ length: 4, charset: "alphanumeric" }).toUpperCase();
  return `SB-${segment()}-${segment()}-${segment()}-${segment()}`;
};

export const randomString = (length?: number) =>
  randomstring.generate({
    length: length || 8,
    charset: "alphanumeric",
  });

export const getUrlSlug = (title: string) => {
  // const title = "This is an Example Artikel!";
  // const slug = createSlug(title);

  return title
    .toLowerCase() // Convert to lowercase
    .trim() // Remove leading and trailing spaces
    .replace(/[^a-z0-9\s-]/g, "") // Remove special characters
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-"); // Replace multiple hyphens with a single one
};

// fungsi untuk membersihkan nama file
export function sanitizeFilename(filename: string): string {
  if (!filename) return "";

  // Ambil hanya nama file tanpa extension
  let name = path.parse(filename).name;

  // Hapus karakter berbahaya tapi biarkan spasi
  name = name.replace(/[^a-zA-Z0-9\s_-]/g, "");

  // Rapikan spasi berlebihan (lebih dari 1 jadi 1 spasi)
  name = name.replace(/\s+/g, " ");

  // Trim spasi di awal/akhir
  name = name.trim();

  return name;
}
