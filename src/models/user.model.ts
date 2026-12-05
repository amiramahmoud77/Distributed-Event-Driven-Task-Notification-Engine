import { Schema, model, Document, Types } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  password?: string;
  role: 'admin' | 'user';
  // The company this user belongs to. A user belongs to at most one company for now.
  companyId?: Types.ObjectId;
  createdAt: Date;
}

const userSchema = new Schema<IUser>({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['admin', 'user'], default: 'user' },
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  createdAt: { type: Date, default: Date.now },
});

export const User = model<IUser>('User', userSchema);