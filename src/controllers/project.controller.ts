import { Request, Response } from 'express';
import { Project } from '../models/project.model';
import { User } from '../models/user.model';
import { sendError } from '../utils/sendError';

// Create a project in the company of the logged-in user.
// The company always comes from the user, never from the request, so nobody can
// create a project in a company that is not theirs.
export const createProject = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user?.id);

    if (!user?.companyId) {
      res.status(403).json({ success: false, message: 'Join or create a company before creating a project' });
      return;
    }

    const { name, startDate, endDate } = req.body;

    const project = await Project.create({
      name,
      startDate,
      endDate,
      companyId: user.companyId,
      createdBy: user._id,
    });

    res.status(201).json({ success: true, data: project });
  } catch (error) {
    sendError(res, error);
  }
};

// List the projects of the company of the logged-in user, the nearest deadline first.
// Like creating a project, the company comes from the user and never from the request.
export const listProjects = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user?.id);

    if (!user?.companyId) {
      res.status(403).json({ success: false, message: 'Join or create a company to see its projects' });
      return;
    }

    const projects = await Project.find({ companyId: user.companyId }).sort({ endDate: 1, name: 1 });

    res.status(200).json({ success: true, count: projects.length, data: projects });
  } catch (error) {
    sendError(res, error);
  }
};