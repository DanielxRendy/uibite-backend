import { IUser } from "../../interface/IUser";
import User from "../../models/user";
import { hashingPassword } from "../../utils/password";

export const createUserSeeds = async () => {
  try {
    // const userPayload: IUser | any = {
    //   username: "rendy",
    //   email: "rendy@gmail.com",
    //   password: "Password123@",
    //   userType: "administrator",
    // };
    // const userPayload: IUser | any = {
    //   username: "rendycs",
    //   email: "rendycs@gmail.com",
    //   password: "Password123@",
    //   userType: "customerService",
    // };
    const userPayload: IUser | any = {
      username: "rendyfs",
      email: "rendyfs@gmail.com",
      password: "Password123@",
      userType: "fieldSales",
    };
    const hashPass: any = await hashingPassword(userPayload.password);
    userPayload.password = hashPass;
    await User.create(userPayload);
    console.log("success create user");
  } catch (err) {
    console.log("err", err);
  }
};
