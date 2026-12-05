import { Request, Response } from 'express';
import { Company } from '../models/company.model';
import { User } from '../models/user.model';
import { sendError } from '../utils/sendError';

// Create a company. The logged-in user becomes its owner and joins it.
export const createCompany = async (req: Request, res: Response): Promise<void> => {
  try {
    const company = new Company({ name: req.body.name, ownerId: req.user?.id });

    // Check the rules first, so a bad request never touches the user.
    await company.validate();

    // A user belongs to at most one company. This update only works while the user
    // has no company, and it is a single step in the database, so two requests that
    // arrive together cannot both succeed.
    const claimed = await User.updateOne(
      { _id: req.user?.id, companyId: { $exists: false } },
      { companyId: company._id }
    );

    if (claimed.modifiedCount === 0) {
      res.status(409).json({ success: false, message: 'You already belong to a company' });
      return;
    }

    try {
      await company.save();
    } catch (error) {
      // Do not leave the user pointing at a company that was never saved.
      await User.updateOne({ _id: req.user?.id }, { $unset: { companyId: 1 } });
      throw error;
    }

    res.status(201).json({ success: true, data: company });
  } catch (error) {
    sendError(res, error);
  }
};

// Show the company of the logged-in user, with its members.
// The company comes from the database, not from the token, because a user can join
// a company after the token was issued.
export const getMyCompany = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user?.id);
    const company = user?.companyId ? await Company.findById(user.companyId) : null;

    if (!company) {
      res.status(404).json({ success: false, message: 'You do not belong to a company' });
      return;
    }

    const members = await User.find({ companyId: company._id }).select('name email role').sort({ name: 1 });

    res.status(200).json({ success: true, data: { ...company.toObject(), members } });
  } catch (error) {
    sendError(res, error);
  }
};