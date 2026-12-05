import { Schema, model, Document, Types } from 'mongoose';

export const PROJECT_NAME_MAX_LENGTH = 80;

export interface IProject extends Document {
  name: string;
  companyId: Types.ObjectId;
  startDate: Date;
  endDate: Date;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: [PROJECT_NAME_MAX_LENGTH, `Name must be at most ${PROJECT_NAME_MAX_LENGTH} characters`],
    },
    // The company the project belongs to.
    companyId: {
      type: Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
      index: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    // The deadline. The forecast will compare the work left with this date.
    endDate: {
      type: Date,
      required: true,
      validate: {
        validator: function (this: IProject, value: Date) {
          return !this.startDate || value >= this.startDate;
        },
        message: 'End date must not be before the start date',
      },
    },
    // The user who created the project.
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Project = model<IProject>('Project', projectSchema);