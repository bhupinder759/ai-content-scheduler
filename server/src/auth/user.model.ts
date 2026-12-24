import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    /** Schedules are entered in this time zone, e.g. "Asia/Kolkata". */
    timezone: { type: String, required: true },
  },
  { timestamps: true },
);

/** One row per logged-in device. Only the hash of the refresh token is stored. */
const sessionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, expires: 0 }, // MongoDB deletes the row at this time
});

export type User = HydratedDocument<InferSchemaType<typeof userSchema>>;
export const UserModel = model('User', userSchema);
export const SessionModel = model('Session', sessionSchema);
