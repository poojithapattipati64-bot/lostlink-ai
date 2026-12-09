import { z } from 'zod';
import { CATEGORIES } from './constants.js';
import { HttpError } from './util.js';

const text = (min, max) => z.string().trim().min(min).max(max);

export const itemSchema = z.object({
  type: z.enum(['lost', 'found']),
  name: text(2, 100),
  category: z.enum(CATEGORIES),
  description: text(10, 1000),
  occurredAt: z.string().refine((s) => !Number.isNaN(Date.parse(s)) && Date.parse(s) <= Date.now() + 3600e3, 'Invalid or future date'),
  locationName: text(2, 150),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  contactEmail: z.string().trim().email().max(254),
  contactPhone: z.string().trim().max(30).optional().or(z.literal('')),
  privateDetails: z.string().trim().max(300).optional().or(z.literal('')), // never shown to claimants
});

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(128),
  displayName: text(2, 60),
});
export const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(128) });
export const answersSchema = z.object({ answers: z.array(text(1, 500)).min(1).max(6) });
export const flagSchema = z.object({ reason: z.enum(['fraud', 'duplicate']), note: text(0, 300).optional() });
export const profileSchema = z.object({ displayName: text(2, 60), phone: text(0, 30).optional() });

export function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new HttpError(400, 'Validation failed', r.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`));
  }
  return r.data;
}

const MAGIC = [
  { mime: 'image/png', ext: 'png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: 'image/jpeg', ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/webp', ext: 'webp', test: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' },
];
/** Identify an image by magic bytes; never trust client-supplied type. */
export const sniffImage = (buf) => MAGIC.find((m) => m.test(buf)) || null;
