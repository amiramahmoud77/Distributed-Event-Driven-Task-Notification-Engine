import { Schema, model, Document, Types } from 'mongoose';

export enum TaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export const TITLE_MAX_LENGTH = 120;
export const DESCRIPTION_MAX_LENGTH = 1000;
export const ESTIMATE_MIN_HOURS = 0.1;
export const ESTIMATE_MAX_HOURS = 1000;

export interface ITask extends Document {
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  userId: Types.ObjectId;
  dueDate?: Date;
  // Set when the task belongs to a project.
  projectId?: Types.ObjectId;
  assigneeId?: Types.ObjectId;
  estimateHours?: number;
  // When the task was completed. The forecast uses it to learn how fast the team works.
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const taskSchema = new Schema<ITask>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: [TITLE_MAX_LENGTH, `Title must be at most ${TITLE_MAX_LENGTH} characters`],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [DESCRIPTION_MAX_LENGTH, `Description must be at most ${DESCRIPTION_MAX_LENGTH} characters`],
    },
    status: {
      type: String,
      enum: Object.values(TaskStatus),
      default: TaskStatus.PENDING,
    },
    priority: {
      type: String,
      enum: Object.values(TaskPriority),
      default: TaskPriority.MEDIUM,
    },
    // The user who created the task.
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    dueDate: {
      type: Date,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      index: true,
    },
    // The person who should do the task. Must be a member of the project's company.
    assigneeId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    estimateHours: {
      type: Number,
      min: [ESTIMATE_MIN_HOURS, `Estimate must be at least ${ESTIMATE_MIN_HOURS} hours`],
      max: [ESTIMATE_MAX_HOURS, `Estimate must be at most ${ESTIMATE_MAX_HOURS} hours`],
    },
    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

export const Task = model<ITask>('Task', taskSchema);