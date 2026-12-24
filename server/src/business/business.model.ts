import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const businessSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true },
    category: { type: String, required: true },
    services: { type: [String], required: true },
    location: { type: String, required: true },
    keywords: { type: [String], required: true },
  },
  { timestamps: true },
);

export type Business = HydratedDocument<InferSchemaType<typeof businessSchema>>;
export const BusinessModel = model('Business', businessSchema);
