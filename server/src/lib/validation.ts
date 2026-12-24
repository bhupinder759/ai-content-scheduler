import { isValidObjectId } from 'mongoose';
import { IANAZone } from 'luxon';
import { z } from 'zod';

export const objectId = z.string().refine((id) => id.length === 24 && isValidObjectId(id), 'Invalid id');
export const idParams = z.object({ id: objectId });
export const timezone = z.string().refine((zone) => IANAZone.isValidZone(zone), 'Unknown time zone');
export const shortText = z.string().trim().min(1).max(120);
