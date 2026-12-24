import { model, Schema, type InferSchemaType, type Types } from 'mongoose';

const activitySchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type: {
    type: String,
    enum: ['created', 'edited', 'image', 'scheduled', 'cancelled', 'published', 'retrying', 'failed'],
    required: true,
  },
  title: { type: String, required: true },
  message: { type: String, required: true },
  at: { type: Date, required: true, default: Date.now },
});
activitySchema.index({ userId: 1, at: -1 });

export type ActivityType = InferSchemaType<typeof activitySchema>['type'];
export const ActivityModel = model('Activity', activitySchema);

export async function logActivity(
  userId: string | Types.ObjectId,
  type: ActivityType,
  title: string,
  message: string,
): Promise<void> {
  await ActivityModel.create({ userId, type, title, message });
}
