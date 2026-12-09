import { z } from 'zod';

/** Request validation schemas. The database enforces the same rules again. */

export const idParam = z.coerce.number().int().positive();

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

const optionalId = z
  .union([z.literal(''), z.coerce.number().int().positive()])
  .optional()
  .transform((v) => (v === '' || v === undefined ? undefined : v));

const optionalMoney = z
  .union([z.literal(''), z.coerce.number().min(0).max(100000)])
  .optional()
  .transform((v) => (v === '' || v === undefined ? undefined : v));

export const CATEGORIES = ['snack', 'side dish', 'main course'] as const;

export const exploreQuery = z.object({
  q: z.string().trim().max(80).optional(),
  market: optionalId,
  category: z.enum(CATEGORIES).optional().or(z.literal('').transform(() => undefined)),
  min: optionalMoney,
  max: optionalMoney,
  exclude: z
    .string()
    .optional()
    .transform((v) =>
      v
        ? v
            .split(',')
            .map(Number)
            .filter((n) => Number.isInteger(n) && n > 0)
            .slice(0, 20)
        : [],
    ),
  sort: z.enum(['name', 'price_asc', 'price_desc', 'rating']).default('rating'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
});

export const budgetQuery = z.object({
  min: z.coerce.number().min(0).max(100000).default(0),
  max: z.coerce.number().min(0).max(100000).default(100000),
  market: optionalId,
});

export const marketScopeQuery = z.object({ market: optionalId });
export const pageQuery = z.object({ page: z.coerce.number().int().min(1).max(10000).default(1) });

// ----- accounts -----
const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use at most 72 characters.'); // bcrypt only uses the first 72 bytes

export const registerBody = z
  .object({
    first_name: z.string().trim().min(1, 'Enter your first name.').max(40),
    last_name: z.string().trim().min(1, 'Enter your last name.').max(40),
    nickname: z
      .string()
      .trim()
      .min(3, 'Use at least 3 characters.')
      .max(30)
      .regex(/^[\p{L}\p{N}_.-]+$/u, 'Use letters, numbers, dots, dashes or underscores.'),
    email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(120),
    phone: z
      .string()
      .trim()
      .max(20)
      .regex(/^[0-9+()\-\s]*$/, 'Use digits, spaces, +, ( ) or -.')
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    password,
  })
  .strict(); // rejects extra fields such as "role"

export const loginBody = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(120),
  password: z.string().min(1, 'Enter your password.').max(200),
});

// ----- reviews -----
export const reviewBody = z.object({
  rating: z.coerce.number().int('Choose a whole number of stars.').min(1, 'Choose 1 to 5 stars.').max(5, 'Choose 1 to 5 stars.'),
  comment: optionalText(1000),
});

// ----- admin -----
const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Use HH:MM (24-hour).')
  .optional()
  .nullable()
  .or(z.literal(''))
  .transform((v) => (v ? (v.length === 5 ? `${v}:00` : v) : null));

const coord = (min: number, max: number) =>
  z
    .union([z.literal(''), z.null(), z.coerce.number().min(min).max(max)])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v));

export const marketBody = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(60),
  district: optionalText(40),
  address: optionalText(150),
  latitude: coord(-90, 90),
  longitude: coord(-180, 180),
  description: optionalText(5000),
  open_time: timeString,
  close_time: timeString,
  open_days: optionalText(40),
  transport_info: optionalText(255),
  payment_info: optionalText(120),
});

export const stallBody = z.object({
  market_id: idParam,
  stall_name: z.string().trim().min(1, 'Enter a stall name.').max(80),
  location_note: optionalText(120),
});

export const dishBody = z.object({
  dish_name: z.string().trim().min(1, 'Enter a dish name.').max(80),
  description: optionalText(5000),
  category: z.enum(CATEGORIES, { error: 'Choose a category.' }),
  ingredient_ids: z.array(idParam).max(60).default([]),
});

export const ingredientBody = z.object({
  ingredient_name: z.string().trim().toLowerCase().min(1, 'Enter a name.').max(60),
  allergen_flag: z.boolean().default(false),
});

export const menuItemBody = z.object({
  stall_id: idParam,
  dish_id: idParam,
  price_ntd: z.coerce.number().int('Use a whole number.').positive('Price must be above NT$0.').max(100000),
});

export const menuItemUpdateBody = z.object({
  price_ntd: z.coerce.number().int('Use a whole number.').positive('Price must be above NT$0.').max(100000),
});

export const userUpdateBody = z
  .object({
    is_active: z.boolean().optional(),
    role: z.enum(['user', 'admin']).optional(),
  })
  .refine((v) => v.is_active !== undefined || v.role !== undefined, 'Nothing to update.');

export const adminReviewQuery = z.object({
  q: z.string().trim().max(80).optional(),
  market: optionalId,
  rating: z.coerce.number().int().min(1).max(5).optional().or(z.literal('').transform(() => undefined)),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
