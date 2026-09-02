const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const {
  accessSecret,
  refreshSecret,
  accessExpiresIn,
  refreshExpiresIn,
} = require("../config/env");

const signAccessToken = (user) => {
  return jwt.sign(
    {
      sub: user._id.toString(),
      type: "access",
    },
    accessSecret,
    {
      expiresIn: accessExpiresIn,
    },
  );
};

const signRefreshToken = (user, tokenId) => {
  return jwt.sign(
    {
      sub: user._id.toString(),
      jti: tokenId,
      type: "refresh",
    },
    refreshSecret,
    {
      expiresIn: refreshExpiresIn,
    },
  );
};

const hashToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

const verifyAccessToken = (token) => {
  return jwt.verify(token, accessSecret);
};

const verifyRefreshToken = (token) => {
  return jwt.verify(token, refreshSecret);
};

module.exports = {
  signAccessToken,
  signRefreshToken,
  hashToken,
  verifyAccessToken,
  verifyRefreshToken,
};
