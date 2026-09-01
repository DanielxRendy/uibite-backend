import multer from "multer";
import { MAX_FIELD_UPLOAD, MAX_FILE_UPLOAD } from "../../constant/app";

// Helper function to generate a multer storage configuration based on the directory
const createStorage = (directory: string) => {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, `uploads/${directory}`);
    },
    filename: (req, file, cb) => {
      const timestamp = new Date().getTime().toString();
      const newFileName = `${timestamp}-${file.originalname
        .split(" ")
        .join("_")
        .split("/")
        .join("_")
        .split("//")
        .join("_")}`;
      cb(null, newFileName);
    },
  });
};

// Helper function to create a multer instance with common configuration
const createUpload = (directory: string, type?: "svg") => {
  let fileType = ["image/png", "image/jpg", "image/jpeg"];
  if (type === "svg") {
    fileType = ["image/svg+xml"];
  }
  return multer({
    storage: createStorage(directory),
    limits: {
      fileSize: MAX_FILE_UPLOAD,
      fieldSize: MAX_FIELD_UPLOAD,
    },
    fileFilter: (req: any, file, cb) => {
      const bodySize = Buffer.byteLength(JSON.stringify(req.body));
      const fileSize = parseInt(req.headers["content-length"]);

      if (fileType.includes(file.mimetype) && fileSize <= MAX_FILE_UPLOAD) {
        return cb(null, true);
      }

      return cb(
        new Error(
          fileSize > MAX_FILE_UPLOAD
            ? "Ukuran file tidak boleh lebih dari 50mb"
            : type === "svg"
            ? "File harus berformat .svg"
            : "File harus berformat .jpg, .png, .jpeg"
        )
      );
    },
  });
};

// Create reusable upload instances for each directory
// const uploadModule = createUpload("folder-name");
const uploadScreenshot = createUpload("screenshot");
const uplodScreen = createUpload("screen");
const uploadComponent = createUpload("component");
const uploadGlobalComponent = createUpload("global-component");

// Dedicated multer for Appium import: PNG-only, no total content-length cap
// (import batches can contain hundreds of screens)
const uploadAppiumImport = multer({
  storage: createStorage("screen"),
  limits: { fieldSize: MAX_FIELD_UPLOAD },
  fileFilter: (req: any, file, cb) => {
    if (file.mimetype === "image/png") {
      return cb(null, true);
    }
    return cb(new Error("File harus berformat .png"));
  },
});

export {
  uploadScreenshot,
  uplodScreen,
  uploadComponent,
  uploadGlobalComponent,
  uploadAppiumImport,
};
