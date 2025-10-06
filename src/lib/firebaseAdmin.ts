import admin from "firebase-admin";

const serviceAccountPath =
  "../config/screenboard-b5324-firebase-adminsdk-fbsvc-2722c43438.json";

if (!admin.apps.length) {
  // use path to JSON file
  const key = require(serviceAccountPath);
  admin.initializeApp({
    credential: admin.credential.cert(key),
  });
}

export default admin;
