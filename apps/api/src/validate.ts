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

export const CATEGORIES = ['snack', 'side dish', 'main course', 'drink', 'dessert'] as const;
const categoryFilter = z.enum(CATEGORIES).optional().or(z.literal('').transform(() => undefined));

const phone = z
  .string()
  .trim()
  .max(20)
  .regex(/^[0-9+()\-\s]*$/, 'Use digits, spaces, +, ( ) or -.')
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

const optionalEmail = z
  .union([z.literal(''), z.null(), z.string().trim().toLowerCase().email('Enter a valid email address.').max(120)])
  .optional()
  .transform((v) => (v ? v : null));

/** Whole NT$ price: positive integer with a sane upper bound. */
const price = z.coerce
  .number({ error: 'Enter a price.' })
  .int('Use a whole number of NT$.')
  .positive('Price must be above NT$0.')
  .max(100000, 'That price is too high.');

export const exploreQuery = z.object({
  q: z.string().trim().max(80).optional(),
  market: optionalId,
  category: categoryFilter,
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

/** Individual stall offers at or below a price (budget planner suggestions). */
export const offersQuery = z.object({
  max_price: z.coerce.number().int().min(0).max(100000).optional(),
  market: optionalId,
  category: categoryFilter,
  q: z.string().trim().max(80).optional(),
  sort: z.enum(['price_asc', 'price_desc', 'rating', 'name']).default('price_asc'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(24),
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

/**
 * account_type is the entry-point choice. 'admin' is only accepted with a
 * valid invitation code, checked on the server. There is no `role` field:
 * .strict() rejects any attempt to send one.
 */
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
    phone,
    password,
    account_type: z.enum(['user', 'owner', 'admin']).default('user'),
    invite_code: z.string().trim().max(100).optional().nullable(),
  })
  .strict()
  .refine((v) => v.account_type !== 'admin' || !!v.invite_code, {
    message: 'Enter the invitation code an administrator gave you.',
    path: ['invite_code'],
  });

export const loginBody = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(120),
  password: z.string().min(1, 'Enter your password.').max(200),
});

// ----- reviews -----
export const reviewBody = z.object({
  rating: z.coerce.number().int('Choose a whole number of stars.').min(1, 'Choose 1 to 5 stars.').max(5, 'Choose 1 to 5 stars.'),
  comment: optionalText(1000),
});

// ----- owner: stall applications -----
export const stallApplicationBody = z.object({
  market_id: z.coerce.number({ error: 'Choose a market.' }).int().positive('Choose a market.'),
  stall_name: z.string().trim().min(2, 'Enter the stall name.').max(80),
  location_note: optionalText(120),
  description: z.string().trim().min(10, 'Describe the stall in at least 10 characters.').max(500),
  public_phone: phone,
  public_email: optionalEmail,
  applicant_name: z.string().trim().min(2, 'Enter the contact person’s name.').max(80),
  applicant_phone: z
    .string()
    .trim()
    .min(6, 'Enter a phone number we can reach you on.')
    .max(20)
    .regex(/^[0-9+()\-\s]*$/, 'Use digits, spaces, +, ( ) or -.'),
});

/** What an owner may still change after approval (market and name are admin-controlled). */
export const approvedStallUpdateBody = z.object({
  location_note: optionalText(120),
  description: z.string().trim().min(10, 'Describe the stall in at least 10 characters.').max(500),
  public_phone: phone,
  public_email: optionalEmail,
});

// ----- owner: menu items -----
export const ILLUSTRATION_KEY = z
  .string()
  .regex(/^[a-z0-9-]{2,40}$/)
  .optional()
  .nullable()
  .or(z.literal('').transform(() => null))
  .transform((v) => v ?? null);

export const ownerMenuItemCreateBody = z
  .object({
    dish_id: z.coerce.number().int().positive().optional().nullable(),
    new_dish: z
      .object({
        dish_name: z.string().trim().min(2, 'Enter the dish name.').max(80),
        category: z.enum(CATEGORIES, { error: 'Choose a category.' }),
        description: optionalText(1000),
      })
      .optional()
      .nullable(),
    display_name: optionalText(80),
    description: optionalText(1000),
    price_ntd: price,
    is_available: z.boolean().default(true),
    illustration_key: ILLUSTRATION_KEY,
  })
  .refine((v) => !!v.dish_id !== !!v.new_dish, { message: 'Choose a dish from the catalog or describe a new one.', path: ['dish_id'] });

export const ownerMenuItemUpdateBody = z.object({
  display_name: optionalText(80),
  description: optionalText(1000),
  price_ntd: price,
  is_available: z.boolean(),
  illustration_key: ILLUSTRATION_KEY,
});

export const imageOrderBody = z.object({
  image_ids: z.array(idParam).min(1).max(8),
});

export const imageUpdateBody = z.object({
  alt_text: optionalText(200),
});

// ----- budget cart -----
export const MAX_BUDGET_NTD = 20000;
export const MAX_QUANTITY = 20;

export const budgetBody = z.object({
  budget_ntd: z.coerce
    .number({ error: 'Enter a budget.' })
    .int('Use a whole number of NT$.')
    .min(1, 'Your budget must be at least NT$1.')
    .max(MAX_BUDGET_NTD, `Budgets are limited to NT$${MAX_BUDGET_NTD.toLocaleString('en-US')}.`),
});

export const cartAddBody = z
  .object({
    menu_item_id: idParam,
    quantity: z.coerce.number().int().min(1).max(MAX_QUANTITY).default(1),
  })
  .strict(); // prices are never accepted from the client

export const cartQuantityBody = z
  .object({ quantity: z.coerce.number().int('Use a whole number.').min(1, 'Quantity must be at least 1.').max(MAX_QUANTITY, `At most ${MAX_QUANTITY} of one item.`) })
  .strict();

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
  address_zh: optionalText(150),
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
  description: optionalText(500),
  owner_user_id: z
    .union([z.literal(''), z.null(), z.coerce.number().int().positive()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
});

export const stallDecisionBody = z
  .object({
    action: z.enum(['approve', 'reject', 'suspend', 'restore']),
    reason: optionalText(500),
  })
  .refine((v) => !['reject', 'suspend'].includes(v.action) || !!v.reason, {
    message: 'Give the owner a reason.',
    path: ['reason'],
  });

export const dishBody = z.object({
  dish_name: z.string().trim().min(1, 'Enter a dish name.').max(80),
  description: optionalText(5000),
  category: z.enum(CATEGORIES, { error: 'Choose a category.' }),
  illustration_key: ILLUSTRATION_KEY,
  ingredient_ids: z.array(idParam).max(60).default([]),
});

export const ingredientBody = z.object({
  ingredient_name: z.string().trim().toLowerCase().min(1, 'Enter a name.').max(60),
  allergen_flag: z.boolean().default(false),
});

export const menuItemBody = z.object({
  stall_id: idParam,
  dish_id: idParam,
  price_ntd: price,
});

export const menuItemUpdateBody = z.object({
  price_ntd: price,
  status: z.enum(['draft', 'published', 'archived']).optional(),
});

export const userUpdateBody = z
  .object({
    is_active: z.boolean().optional(),
    role: z.enum(['user', 'owner', 'admin']).optional(),
  })
  .refine((v) => v.is_active !== undefined || v.role !== undefined, 'Nothing to update.');

export const invitationBody = z.object({
  email: optionalEmail,
  expires_in_hours: z.coerce.number().int().min(1).max(24 * 14).default(72),
});

export const adminReviewQuery = z.object({
  q: z.string().trim().max(80).optional(),
  market: optionalId,
  rating: z.coerce.number().int().min(1).max(5).optional().or(z.literal('').transform(() => undefined)),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
