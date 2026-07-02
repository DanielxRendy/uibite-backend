import sanitizedConfig from "../config";

export const APP_POST = sanitizedConfig.PORT || "8080";
export const APP_ENV = sanitizedConfig.NODE_ENV;
export const APP_BACKEND_URL = sanitizedConfig.BACKEND_URL;
export const MAX_FILE_UPLOAD = 50000000; // 50mb
export const MAX_SIZE_REQ_BODY = "500mb";
export const MAX_CHARACTHER_ARTIKEL_NAME = 100;
export const MAX_FIELD_UPLOAD = 20000000; // 20mb

export const MODULE_NAME = {
  SCREEN: "Screen",
  APP: "App",
  USER: "User",
  MODUL: "Modul",
  CATEGORY: "Category",
  SUBCATEGORY: "Subcategory",
  SCREENCATEGORY: "Screen Category",
  COMPONENT: "Component",
  GLOBALCOMPONENT: "Global Component",
  CATEGORYGLOBALCOMPONENT: "Category Global Component",
  BOOKMARK: "Bookmark",
  SEARCH: "Search",
  TOP10CONFIG: "Top 10 Config",
};
