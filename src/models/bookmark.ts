import { model, Model, Schema, Types } from "mongoose";
import { IBookmark } from "../interface/IBookmark";

export type BookmarkDocument = Document & IBookmark;

interface IBookmarkModel extends Model<BookmarkDocument> {}

const BookmarkSchema: Schema<BookmarkDocument> = new Schema({
  user: {
    type: Types.ObjectId,
    ref: "User",
    required: true,
  },
  screenId: {
    type: String,
    required: true,
  },
  image: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  appId: {
    type: String,
    required: true,
  },
  appName: {
    type: String,
    required: true,
  },
  moduleId: {
    type: String,
    default: null,
  },
  moduleName: {
    type: String,
    default: null,
  },
  folder: {
    type: String,
    default: "Saved",
  },
  note: {
    type: String,
    default: "",
  },
  tags: [
    {
      type: String,
    },
  ],
  savedAt: {
    type: Date,
    default: new Date(),
  },
  createdAt: {
    type: Date,
    default: new Date(),
  },
  deletedAt: {
    type: Date,
    default: null,
  },
  updatedAt: {
    type: Date,
    default: null,
  },
  createdBy: { type: Types.ObjectId, ref: "User", default: null },
  deletedBy: { type: Types.ObjectId, ref: "User", default: null },
  updatedBy: { type: Types.ObjectId, ref: "User", default: null },
});

BookmarkSchema.index({ user: 1, screenId: 1, deletedAt: 1 }, { unique: true });

const Bookmark = model<BookmarkDocument, IBookmarkModel>(
  "Bookmark",
  BookmarkSchema
);
export default Bookmark;
