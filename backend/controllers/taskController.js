const mongoose = require("mongoose");
const Contract = require("../models/Contract");
const Task = require("../models/Task");
const { createUserNotification } = require("../services/notificationService");

const isValidId = mongoose.isValidObjectId;

async function listClientTasks(req, res, next) {
  try {
    const tasks = await Task.find({ client: req.client.id })
      .populate("project", "title")
      .populate("freelancer", "name")
      .sort({ deadline: 1, createdAt: -1 })
      .limit(200)
      .lean();
    return res.status(200).json({ success: true, tasks });
  } catch (error) {
    return next(error);
  }
}

async function createClientTask(req, res, next) {
  const { contractId, milestoneId, title, description, priority, deadline } = req.body || {};
  const cleanTitle = typeof title === "string" ? title.trim() : "";
  const cleanDescription = typeof description === "string" ? description.trim() : "";
  const dueAt = typeof deadline === "string" ? new Date(`${deadline}T23:59:59.999Z`) : null;
  if (
    !isValidId(contractId) ||
    !isValidId(milestoneId) ||
    cleanTitle.length < 3 ||
    cleanTitle.length > 120 ||
    cleanDescription.length > 2000 ||
    !["low", "medium", "high"].includes(priority) ||
    !dueAt ||
    Number.isNaN(dueAt.getTime()) ||
    dueAt <= new Date()
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid contract, milestone, title, priority, and future deadline."
    });
  }
  try {
    const contract = await Contract.findOne({
      _id: contractId,
      client: req.client.id,
      status: "active"
    });
    const milestone = contract?.milestones.id(milestoneId);
    if (!contract || !milestone || milestone.status !== "in_progress") {
      return res.status(404).json({
        success: false,
        message: "An active contract milestone was not found."
      });
    }
    const task = await Task.create({
      contract: contract._id,
      project: contract.project,
      client: contract.client,
      freelancer: contract.freelancer,
      milestoneId: milestone._id,
      title: cleanTitle,
      description: cleanDescription,
      priority,
      deadline: dueAt
    });
    await createUserNotification(req.app, "freelancer", contract.freelancer, {
      title: "New task assigned",
      detail: `The client assigned “${cleanTitle}” to a project milestone.`,
      type: "task_assigned",
      href: "/freelancer/tasks",
      metadata: { taskId: String(task._id), contractId: String(contract._id) }
    });
    return res.status(201).json({ success: true, task });
  } catch (error) {
    return next(error);
  }
}

async function updateClientTaskReview(req, res, next) {
  const { taskId } = req.params;
  const { action, reviewNote = "" } = req.body || {};
  const note = typeof reviewNote === "string" ? reviewNote.trim() : "";
  if (
    !isValidId(taskId) ||
    !["approve", "request_changes"].includes(action) ||
    note.length > 1000 ||
    (action === "request_changes" && note.length < 5)
  ) {
    return res.status(400).json({
      success: false,
      message: "Choose an action and provide a clear note when requesting changes."
    });
  }
  try {
    const task = await Task.findOne({ _id: taskId, client: req.client.id });
    if (!task || task.status !== "submitted") {
      return res.status(409).json({
        success: false,
        message: "Only submitted work can be reviewed."
      });
    }
    task.status = action === "approve" ? "completed" : "changes_requested";
    task.reviewNote = note;
    task.reviewedAt = new Date();
    await task.save();
    await createUserNotification(req.app, "freelancer", task.freelancer, {
      title: action === "approve" ? "Task approved" : "Changes requested",
      detail: action === "approve"
        ? `The client approved “${task.title}”.`
        : `The client requested changes to “${task.title}”.`,
      type: action === "approve" ? "task_approved" : "task_changes_requested",
      href: "/freelancer/tasks",
      metadata: { taskId: String(task._id), contractId: String(task.contract) }
    });
    return res.status(200).json({ success: true, task });
  } catch (error) {
    return next(error);
  }
}

async function listFreelancerTasks(req, res, next) {
  try {
    const tasks = await Task.find({ freelancer: req.freelancer.id })
      .populate("project", "title")
      .populate("client", "name")
      .sort({ deadline: 1, createdAt: -1 })
      .limit(200)
      .lean();
    return res.status(200).json({ success: true, tasks });
  } catch (error) {
    return next(error);
  }
}

async function updateFreelancerTask(req, res, next) {
  const { taskId } = req.params;
  const { action, submissionNote = "" } = req.body || {};
  const note = typeof submissionNote === "string" ? submissionNote.trim() : "";
  if (
    !isValidId(taskId) ||
    !["start", "submit"].includes(action) ||
    note.length > 2000 ||
    (action === "submit" && note.length < 5)
  ) {
    return res.status(400).json({
      success: false,
      message: "Choose a task action and provide a work summary when submitting."
    });
  }
  try {
    const task = await Task.findOne({ _id: taskId, freelancer: req.freelancer.id });
    const startable = task && ["todo", "changes_requested"].includes(task.status);
    const submittable = task && ["in_progress", "changes_requested"].includes(task.status);
    if (!task || (action === "start" && !startable) || (action === "submit" && !submittable)) {
      return res.status(409).json({
        success: false,
        message: "This task cannot be changed in its current state."
      });
    }
    task.status = action === "start" ? "in_progress" : "submitted";
    if (action === "submit") {
      task.submissionNote = note;
      task.submittedAt = new Date();
    }
    await task.save();
    if (action === "submit") {
      await createUserNotification(req.app, "client", task.client, {
        title: "Task submitted for review",
        detail: `The freelancer submitted “${task.title}”.`,
        type: "task_submitted",
        href: "/client/payments?tab=tasks",
        metadata: { taskId: String(task._id), contractId: String(task.contract) }
      });
    }
    return res.status(200).json({ success: true, task });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listClientTasks,
  createClientTask,
  updateClientTaskReview,
  listFreelancerTasks,
  updateFreelancerTask
};
