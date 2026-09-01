const router = require("express").Router();

const asyncHandler = require("../utils/asyncHandler");

const { requireAuth } = require("../middleware/auth");

const controller = require("../controllers/teamController");

router.use(requireAuth);

router.post("/", asyncHandler(controller.createTeam));

router.get("/", asyncHandler(controller.getMyTeams));

router.get("/:teamId", asyncHandler(controller.getTeam));

router.post("/:teamId/members", asyncHandler(controller.addMember));

router.post("/projects", asyncHandler(controller.createProject));

router.get("/:teamId/projects", asyncHandler(controller.getProjects));

module.exports = router;
