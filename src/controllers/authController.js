const crypto = require("crypto");
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const RefreshToken = require("../models/RefreshToken");

const ApiError = require("../utils/ApiError");

const {
  signAccessToken,
  signRefreshToken,
  hashToken,
  verifyRefreshToken,
} = require("../utils/tokens");

const { refreshExpiresIn } = require("../config/env");

const refreshCookieOptions = () => {
  return {
    httpOnly: true,

    secure: process.env.NODE_ENV === "production",

    sameSite: "lax",

    path: "/api/auth",
  };
};

const refreshExpiryDate = () => {
  const match = /^(\d+)([smhd])$/.exec(refreshExpiresIn);

  if (!match) {
    return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  }

  const units = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return new Date(Date.now() + Number(match[1]) * units[match[2]]);
};

const issueTokens = async (user, res) => {
  const tokenId = crypto.randomUUID();

  const refreshToken = signRefreshToken(user, tokenId);

  await RefreshToken.create({
    user: user._id,

    tokenHash: hashToken(refreshToken),

    tokenId,

    expiresAt: refreshExpiryDate(),
  });

  res.cookie("refreshToken", refreshToken, refreshCookieOptions());

  return signAccessToken(user);
};

const register = async (req, res) => {
  const { name, email, password, jobTitle } = req.body;

  if (!name || !email || !password) {
    throw new ApiError(400, "name, email and password are required");
  }

  if (password.length < 8) {
    throw new ApiError(400, "Password must be at least 8 characters");
  }

  const normalizedEmail = email.toLowerCase();

  const existingUser = await User.findOne({
    email: normalizedEmail,
  });

  if (existingUser) {
    throw new ApiError(409, "Email is already registered");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await User.create({
    name,
    email: normalizedEmail,
    passwordHash,
    jobTitle,
  });

  const accessToken = await issueTokens(user, res);

  res.status(201).json({
    success: true,

    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        jobTitle: user.jobTitle,
      },

      accessToken,
    },
  });
};

const login = async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({
    email: email?.toLowerCase(),
  }).select("+passwordHash");

  if (
    !user ||
    !user.isActive ||
    !(await bcrypt.compare(password || "", user.passwordHash))
  ) {
    throw new ApiError(401, "Invalid email or password");
  }

  const accessToken = await issueTokens(user, res);

  res.json({
    success: true,

    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        jobTitle: user.jobTitle,
      },

      accessToken,
    },
  });
};

const refresh = async (req, res) => {
  const token = req.cookies.refreshToken;

  if (!token) {
    throw new ApiError(401, "Refresh token missing");
  }

  try {
    const payload = verifyRefreshToken(token);

    const storedToken = await RefreshToken.findOne({
      tokenId: payload.jti,

      tokenHash: hashToken(token),

      revokedAt: null,
    });

    if (!storedToken || storedToken.expiresAt < new Date()) {
      throw new Error("Invalid refresh token");
    }

    storedToken.revokedAt = new Date();

    await storedToken.save();

    const user = await User.findById(payload.sub);

    if (!user || !user.isActive) {
      throw new Error("User unavailable");
    }

    const accessToken = await issueTokens(user, res);

    res.json({
      success: true,

      data: {
        accessToken,
      },
    });
  } catch (error) {
    res.clearCookie("refreshToken", refreshCookieOptions());

    throw new ApiError(401, "Invalid or expired refresh token");
  }
};

const logout = async (req, res) => {
  const token = req.cookies.refreshToken;

  if (token) {
    try {
      const payload = verifyRefreshToken(token);

      await RefreshToken.updateOne(
        {
          tokenId: payload.jti,
          tokenHash: hashToken(token),
        },
        {
          $set: {
            revokedAt: new Date(),
          },
        },
      );
    } catch (error) {
      // Token is already invalid/revoked.
    }
  }

  res.clearCookie("refreshToken", refreshCookieOptions());

  res.json({
    success: true,
    message: "Logged out successfully",
  });
};

const getProfile = async (req, res) => {
  res.json({
    success: true,

    data: {
      user: req.user,
    },
  });
};

const updateProfile = async (req, res) => {
  const allowedFields = ["name", "jobTitle", "avatarUrl"];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      req.user[field] = req.body[field];
    }
  }

  await req.user.save();

  res.json({
    success: true,

    data: {
      user: req.user,
    },
  });
};

module.exports = {
  register,
  login,
  refresh,
  logout,
  getProfile,
  updateProfile,
};
