const Team = require("../models/Team");
const User = require("../models/User");
const Project = require("../models/Project");

const ApiError = require("../utils/ApiError");

const isMember = (team, userId) => {
  return team.members.some(
    (member) => member.user.toString() === userId.toString(),
  );
};

const getRole = (team, userId) => {
  const member = team.members.find(
    (member) => member.user.toString() === userId.toString(),
  );

  return member?.role;
};

const createTeam = async (req, res) => {
  const team = await Team.create({
    name: req.body.name,
    description: req.body.description,

    members: [
      {
        user: req.user._id,
        role: "owner",
      },
    ],
  });

  res.status(201).json({
    success: true,
    data: { team },
  });
};

const getMyTeams = async (req, res) => {
  const teams = await Team.find({
    "members.user": req.user._id,
  })
    .populate("members.user", "name email jobTitle")
    .sort("-createdAt");

  res.json({
    success: true,
    data: { teams },
  });
};

const getTeam = async (req, res) => {
  const team = await Team.findById(req.params.teamId).populate(
    "members.user",
    "name email jobTitle",
  );

  if (!team) {
    throw new ApiError(404, "Team not found");
  }

  if (!isMember(team, req.user._id)) {
    throw new ApiError(403, "You are not a team member");
  }

  res.json({
    success: true,
    data: { team },
  });
};

const addMember = async (req, res) => {
  const team = await Team.findById(req.params.teamId);

  if (!team) {
    throw new ApiError(404, "Team not found");
  }

  const currentRole = getRole(team, req.user._id);

  if (!["owner", "admin"].includes(currentRole)) {
    throw new ApiError(403, "Admin permission required");
  }

  const user = await User.findOne({
    email: req.body.email?.toLowerCase(),
  });

  if (!user) {
    throw new ApiError(404, "User does not exist");
  }

  if (isMember(team, user._id)) {
    throw new ApiError(409, "User is already a team member");
  }

  team.members.push({
    user: user._id,
    role: req.body.role || "member",
  });

  await team.save();

  res.status(201).json({
    success: true,
    data: { team },
  });
};

const createProject = async (req, res) => {
  const team = await Team.findById(req.body.teamId);

  if (!team) {
    throw new ApiError(404, "Team not found");
  }

  if (!isMember(team, req.user._id)) {
    throw new ApiError(403, "You are not a team member");
  }

  const project = await Project.create({
    name: req.body.name,
    description: req.body.description,
    team: team._id,
    createdBy: req.user._id,
  });

  res.status(201).json({
    success: true,
    data: { project },
  });
};

const getProjects = async (req, res) => {
  const team = await Team.findById(req.params.teamId);

  if (!team) {
    throw new ApiError(404, "Team not found");
  }

  if (!isMember(team, req.user._id)) {
    throw new ApiError(403, "You are not a team member");
  }

  const projects = await Project.find({
    team: team._id,
  }).sort("-createdAt");

  res.json({
    success: true,
    data: { projects },
  });
};

module.exports = {
  createTeam,
  getMyTeams,
  getTeam,
  addMember,
  createProject,
  getProjects,
  isMember,
  getRole,
};
