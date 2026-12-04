import { Schema, model, Document, Types } from 'mongoose';

export const COMPANY_NAME_MAX_LENGTH = 80;

export interface ICompany extends Document {
  name: string;
  ownerId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const companySchema = new Schema<ICompany>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: [COMPANY_NAME_MAX_LENGTH, `Name must be at most ${COMPANY_NAME_MAX_LENGTH} characters`],
    },
    // The user who created the company and manages it.
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Company = model<ICompany>('Company', companySchema);