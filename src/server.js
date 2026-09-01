const http = require("http");

const fs = require("fs");

const path = require("path");

const { Server } = require("socket.io");

const app = require("./app");

const connectDB = require("./config/db");

const { port, clientUrl, uploadDir } = require("./config/env");

const configureSocket = require("./socket");

const startServer = async () => {
  /*
   * Create uploads directory
   */

  fs.mkdirSync(path.resolve(uploadDir), {
    recursive: true,
  });

  /*
   * Connect database
   */

  await connectDB();

  /*
   * Create HTTP server
   */

  const server = http.createServer(app);

  /*
   * Socket.IO
   */

  const io = new Server(server, {
    cors: {
      origin: clientUrl,
      credentials: true,
    },
  });

  configureSocket(io);

  /*
   * Make Socket.IO
   * available to controllers
   */

  app.set("io", io);

  /*
   * Start server
   */

  server.listen(port, () => {
    console.log(`TaskFlow API running at http://localhost:${port}`);
  });
};

startServer().catch((error) => {
  console.error("Server startup failed:", error);

  process.exit(1);
});
