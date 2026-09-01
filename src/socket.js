const jwt = require("jsonwebtoken");

const { accessSecret } = require("./config/env");

const Team = require("./models/Team");

const configureSocket = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentication required"));
      }

      const payload = jwt.verify(token, accessSecret);

      if (payload.type !== "access") {
        return next(new Error("Invalid token"));
      }

      socket.userId = payload.sub;

      next();
    } catch (error) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", async (socket) => {
    const teams = await Team.find({
      "members.user": socket.userId,
    }).select("_id");

    for (const team of teams) {
      socket.join(`team:${team._id}`);
    }

    socket.emit("connected", {
      userId: socket.userId,
    });
  });
};

module.exports = configureSocket;
