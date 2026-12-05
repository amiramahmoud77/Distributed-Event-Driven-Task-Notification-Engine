import { Request, Response } from 'express';
import { Company } from '../models/company.model';
import { sendError } from '../utils/sendError';

// Create a company. The logged-in user becomes its owner.
export const createCompany = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name } = req.body;

    const company = await Company.create({ name, ownerId: req.user?.id });

    res.status(201).json({ success: true, data: company });
  } catch (error) {
    sendError(res, error);
  }
};