import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { CATEGORIES, STYLES } from '../ai/prompts.js';

const contentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    style: { type: String, enum: STYLES, required: true },
    topic: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    callToAction: { type: String, required: true },
    hashtags: { type: [String], required: true },
    imagePrompt: { type: String, required: true },
    imagePath: { type: String, default: null },
    /** False after the text changed, until a new image is made for the new text. */
    imageMatchesText: { type: Boolean, required: true, default: false },
  },
  { timestamps: true },
);
contentSchema.index({ userId: 1, createdAt: -1 });

export type Content = HydratedDocument<InferSchemaType<typeof contentSchema>>;
export const ContentModel = model('Content', contentSchema);
