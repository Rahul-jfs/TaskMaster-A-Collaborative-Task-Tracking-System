const Task = require("../models/Task");
const Project = require("../models/Project");
const Team = require("../models/Team");
const User = require("../models/User");
const Comment = require("../models/Comment");
const Attachment = require("../models/Attachment");

const ApiError = require("../utils/ApiError");

const { isMember } = require("./teamController");

const getTaskForUser = async (taskId, userId) => {
  const task = await Task.findById(taskId)
    .populate("assignedTo", "name email")
    .populate("createdBy", "name email")
    .populate("project", "name")
    .populate("team", "name");

  if (!task) {
    throw new ApiError(404, "Task not found");
  }

  const team = await Team.findById(task.team._id || task.team);

  if (!team || !isMember(team, userId)) {
    throw new ApiError(403, "You are not a team member");
  }

  return task;
};

const createTask = async (req, res) => {
  const { projectId, title, description, dueDate, priority, assignedTo } =
    req.body;

  const project = await Project.findById(projectId);

  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  const team = await Team.findById(project.team);

  if (!team || !isMember(team, req.user._id)) {
    throw new ApiError(403, "You are not a team member");
  }

  if (assignedTo) {
    if (!isMember(team, assignedTo)) {
      throw new ApiError(400, "Assignee must belong to the team");
    }
  }

  const task = await Task.create({
    title,
    description,
    dueDate: dueDate || null,
    priority,
    project: project._id,
    team: team._id,
    createdBy: req.user._id,
    assignedTo: assignedTo || null,
  });

  const populatedTask = await Task.findById(task._id)
    .populate("assignedTo", "name email")
    .populate("createdBy", "name email")
    .populate("project", "name");

  const io = req.app.get("io");

  if (io) {
    io.to(`team:${team._id}`).emit("task:created", populatedTask);
  }

  res.status(201).json({
    success: true,
    data: {
      task: populatedTask,
    },
  });
};

const getTasks = async (req, res) => {
  const {
    status,
    priority,
    assignedTo,
    projectId,
    search,
    sort = "-createdAt",
  } = req.query;

  const page = Math.max(Number(req.query.page || 1), 1);

  const limit = Math.min(Math.max(Number(req.query.limit || 20), 1), 100);

  const teamIds = await Team.find({
    "members.user": req.user._id,
  }).distinct("_id");

  const filter = {
    team: {
      $in: teamIds,
    },
  };

  if (status) {
    filter.status = status;
  }

  if (priority) {
    filter.priority = priority;
  }

  if (assignedTo) {
    filter.assignedTo = assignedTo === "me" ? req.user._id : assignedTo;
  }

  if (projectId) {
    filter.project = projectId;
  }

  if (search) {
    filter.$text = {
      $search: search,
    };
  }

  const allowedSortFields = [
    "createdAt",
    "updatedAt",
    "dueDate",
    "title",
    "priority",
    "status",
  ];

  const sortObject = {};

  sort.split(",").forEach((item) => {
    const descending = item.startsWith("-");

    const field = item.replace(/^-/, "");

    if (allowedSortFields.includes(field)) {
      sortObject[field] = descending ? -1 : 1;
    }
  });

  if (Object.keys(sortObject).length === 0) {
    sortObject.createdAt = -1;
  }

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate("assignedTo", "name email")
      .populate("project", "name")
      .sort(sortObject)
      .skip((page - 1) * limit)
      .limit(limit),

    Task.countDocuments(filter),
  ]);

  res.json({
    success: true,

    data: {
      tasks,

      pagination: {
        page,
        limit,
        total,

        pages: Math.ceil(total / limit),
      },
    },
  });
};

const getTask = async (req, res) => {
  const task = await getTaskForUser(req.params.taskId, req.user._id);

  const [comments, attachments] = await Promise.all([
    Comment.find({
      task: task._id,
    })
      .populate("author", "name email")
      .sort("createdAt"),

    Attachment.find({
      task: task._id,
    })
      .populate("uploadedBy", "name email")
      .sort("-createdAt"),
  ]);

  res.json({
    success: true,

    data: {
      task,
      comments,
      attachments,
    },
  });
};

const updateTask = async (req, res) => {
  const task = await getTaskForUser(req.params.taskId, req.user._id);

  const allowedFields = [
    "title",
    "description",
    "status",
    "priority",
    "dueDate",
    "assignedTo",
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      task[field] = req.body[field];
    }
  }

  const team = await Team.findById(task.team._id || task.team);

  if (task.assignedTo && !isMember(team, task.assignedTo)) {
    throw new ApiError(400, "Assignee must belong to the team");
  }

  await task.save();

  const io = req.app.get("io");

  if (io) {
    io.to(`team:${team._id}`).emit("task:updated", task);
  }

  res.json({
    success: true,
    data: { task },
  });
};

const deleteTask = async (req, res) => {
  const task = await Task.findById(req.params.taskId);

  if (!task) {
    throw new ApiError(404, "Task not found");
  }

  const team = await Team.findById(task.team);

  if (!team || !isMember(team, req.user._id)) {
    throw new ApiError(403, "You are not a team member");
  }

  await Promise.all([
    Task.deleteOne({
      _id: task._id,
    }),

    Comment.deleteMany({
      task: task._id,
    }),

    Attachment.deleteMany({
      task: task._id,
    }),
  ]);

  const io = req.app.get("io");

  if (io) {
    io.to(`team:${team._id}`).emit("task:deleted", {
      taskId: task._id,
    });
  }

  res.json({
    success: true,
    message: "Task deleted successfully",
  });
};

const addComment = async (req, res) => {
  const task = await Task.findById(req.params.taskId);

  if (!task) {
    throw new ApiError(404, "Task not found");
  }

  const team = await Team.findById(task.team);

  if (!team || !isMember(team, req.user._id)) {
    throw new ApiError(403, "You are not a team member");
  }

  if (!req.body.body) {
    throw new ApiError(400, "Comment body is required");
  }

  const comment = await Comment.create({
    task: task._id,
    author: req.user._id,
    body: req.body.body,
  });

  const populated = await comment.populate("author", "name email");

  const io = req.app.get("io");

  if (io) {
    io.to(`team:${team._id}`).emit("comment:created", populated);
  }

  res.status(201).json({
    success: true,
    data: {
      comment: populated,
    },
  });
};

const uploadAttachment = async (req, res) => {
  const task = await Task.findById(req.params.taskId);

  if (!task) {
    throw new ApiError(404, "Task not found");
  }

  const team = await Team.findById(task.team);

  if (!team || !isMember(team, req.user._id)) {
    throw new ApiError(403, "You are not a team member");
  }

  if (!req.file) {
    throw new ApiError(400, "File is required");
  }

  const attachment = await Attachment.create({
    task: task._id,

    uploadedBy: req.user._id,

    originalName: req.file.originalname,

    storedName: req.file.filename,

    mimeType: req.file.mimetype,

    size: req.file.size,

    url: `/uploads/${req.file.filename}`,
  });

  const io = req.app.get("io");

  if (io) {
    io.to(`team:${team._id}`).emit("attachment:created", attachment);
  }

  res.status(201).json({
    success: true,
    data: {
      attachment,
    },
  });
};

module.exports = {
  createTask,
  getTasks,
  getTask,
  updateTask,
  deleteTask,
  addComment,
  uploadAttachment,
};
