import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const POST_STATUSES = ['scheduled', 'published', 'failed'] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

/** One publication of one content at one time. A daily schedule for 7 days is 7 posts. */
const postSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    contentId: { type: Schema.Types.ObjectId, ref: 'Content', required: true },
    /** Posts created by one "Schedule" tap share this id. */
    seriesId: { type: Schema.Types.ObjectId, required: true },
    title: { type: String, required: true },
    runAt: { type: Date, required: true },
    status: { type: String, enum: POST_STATUSES, required: true, default: 'scheduled' },

    // Used by the background worker
    attempts: { type: Number, required: true, default: 0 },
    nextAttemptAt: { type: Date, required: true },
    /** While this is in the future, one worker owns the post and nobody else touches it. */
    lockedUntil: { type: Date, required: true, default: new Date(0) },
    lockId: { type: String, default: null },

    publishedAt: { type: Date, default: null },
    externalId: { type: String, default: null },
    lastError: { type: String, default: null },
  },
  { timestamps: true },
);

// The same content can never be scheduled twice for the same time, even by two requests at once.
postSchema.index({ contentId: 1, runAt: 1 }, { unique: true });
postSchema.index({ status: 1, nextAttemptAt: 1 }); // the worker's "what is due?" query
postSchema.index({ userId: 1, status: 1, runAt: 1 }); // the calendar and the dashboard

export type Post = HydratedDocument<InferSchemaType<typeof postSchema>>;
export const PostModel = model('Post', postSchema);
