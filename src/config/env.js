const dotenv = require("dotenv");

dotenv.config();

const requiredVariables = [
  "MONGO_URI",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
];

for (const variable of requiredVariables) {
  if (!process.env[variable]) {
    throw new Error(`Missing required environment variable: ${variable}`);
  }
}

module.exports = {
  port: Number(process.env.PORT || 5000),

  nodeEnv: process.env.NODE_ENV || "development",

  mongoUri: process.env.MONGO_URI,

  accessSecret: process.env.JWT_ACCESS_SECRET,

  refreshSecret: process.env.JWT_REFRESH_SECRET,

  accessExpiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || "15m",

  refreshExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || "7d",

  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",

  uploadDir: process.env.UPLOAD_DIR || "uploads",

  maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB || 10),
};
