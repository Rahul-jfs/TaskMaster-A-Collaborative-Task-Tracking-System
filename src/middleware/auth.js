const ApiError = require("../utils/ApiError");

const { verifyAccessToken } = require("../utils/tokens");

const User = require("../models/User");

const requireAuth = async (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return next(new ApiError(401, "Authentication required"));
  }

  const token = authorization.substring(7);

  try {
    const payload = verifyAccessToken(token);

    if (payload.type !== "access") {
      throw new Error("Invalid token type");
    }

    const user = await User.findById(payload.sub).select("-passwordHash");

    if (!user || !user.isActive) {
      throw new Error("User not found");
    }

    req.user = user;

    next();
  } catch (error) {
    next(new ApiError(401, "Invalid or expired access token"));
  }
};

module.exports = {
  requireAuth,
};
