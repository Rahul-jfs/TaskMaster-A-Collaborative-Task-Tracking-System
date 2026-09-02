const router = require("express").Router();

const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

const asyncHandler = require("../utils/asyncHandler");

const { requireAuth } = require("../middleware/auth");

const { uploadDir, maxFileSizeMb } = require("../config/env");

const controller = require("../controllers/taskController");

const storage = multer.diskStorage({
  destination: uploadDir,

  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname);

    const filename = `${Date.now()}-${crypto.randomUUID()}${extension}`;

    callback(null, filename);
  },
});

const upload = multer({
  storage,

  limits: {
    fileSize: maxFileSizeMb * 1024 * 1024,
  },
});

router.use(requireAuth);

router.post("/", asyncHandler(controller.createTask));

router.get("/", asyncHandler(controller.getTasks));

router.get("/:taskId", asyncHandler(controller.getTask));

router.patch("/:taskId", asyncHandler(controller.updateTask));

router.delete("/:taskId", asyncHandler(controller.deleteTask));

router.post("/:taskId/comments", asyncHandler(controller.addComment));

router.post(
  "/:taskId/attachments",
  upload.single("file"),
  asyncHandler(controller.uploadAttachment),
);

module.exports = router;
