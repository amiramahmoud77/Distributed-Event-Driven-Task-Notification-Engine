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

// The deadline cannot come before the start. Both dates are needed for this check,
// so it runs on the whole document and reports the error on the end date.
projectSchema.pre('validate', function () {
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    this.invalidate('endDate', 'End date must not be before the start date');
  }
});

export const Project = model<IProject>('Project', projectSchema);