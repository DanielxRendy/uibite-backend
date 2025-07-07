import randomstring from "randomstring";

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
