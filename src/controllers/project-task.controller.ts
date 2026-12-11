import { Request, Response } from 'express';
import mongoose, { Types } from 'mongoose';
import { Project } from '../models/project.model';
import { Task } from '../models/task.model';
import { User } from '../models/user.model';
import { sendError } from '../utils/sendError';

// Finds the project only if it belongs to the given company.
// A project of another company looks the same as a missing one, so ids cannot be probed.
const findProjectOfCompany = async (companyId: Types.ObjectId, projectId: string) => {
  if (!mongoose.isValidObjectId(projectId)) return null;
  return Project.findOne({ _id: projectId, companyId });
};

// Create a task inside a project of the company of the logged-in user.
export const createProjectTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user?.id);

    if (!user?.companyId) {
      res.status(403).json({ success: false, message: 'Join or create a company before creating tasks in a project' });
      return;
    }

    const project = await findProjectOfCompany(user.companyId, String(req.params.projectId));

    if (!project) {
      res.status(404).json({ success: false, message: 'Project not found' });
      return;
    }

    const { title, description, priority, dueDate, estimateHours, assigneeId } = req.body;

    // The person who does the task must belong to the same company as the project.
    if (assigneeId !== undefined) {
      const assigneeIsMember =
        mongoose.isValidObjectId(assigneeId) &&
        (await User.exists({ _id: assigneeId, companyId: user.companyId }));

      if (!assigneeIsMember) {
        res.status(400).json({ success: false, message: 'Assignee must be a member of your company' });
        return;
      }
    }

    const task = await Task.create({
      title,
      description,
      priority,
      dueDate,
      estimateHours,
      assigneeId,
      projectId: project._id,
      userId: user._id,
    });

    res.status(201).json({ success: true, data: task });
  } catch (error) {
    sendError(res, error);
  }
};

// List the tasks of a project of the company of the logged-in user, oldest first.
export const listProjectTasks = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user?.id);

    if (!user?.companyId) {
      res.status(403).json({ success: false, message: 'Join or create a company to see its tasks' });
      return;
    }

    const project = await findProjectOfCompany(user.companyId, String(req.params.projectId));

    if (!project) {
      res.status(404).json({ success: false, message: 'Project not found' });
      return;
    }

    const tasks = await Task.find({ projectId: project._id }).sort({ createdAt: 1 });

    res.status(200).json({ success: true, count: tasks.length, data: tasks });
  } catch (error) {
    sendError(res, error);
  }
};