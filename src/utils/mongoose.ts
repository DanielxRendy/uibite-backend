import { Types } from "mongoose";

function ObjectId(id: string) {
  return new Types.ObjectId(id);
}

export { ObjectId };
