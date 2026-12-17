import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = 'error',
    public details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what = 'Record') => new HttpError(404, `${what} not found.`, 'not_found');

/** MySQL / MariaDB error numbers we translate into friendly messages. */
const ER_DUP_ENTRY = 1062;
const ER_ROW_IS_REFERENCED = [1451, 1217];
const ER_NO_REFERENCED_ROW = [1452, 1216];
const ER_CHECK_CONSTRAINT = [3819, 4025]; // MySQL, MariaDB
const ER_BAD_NULL = 1048;
const ER_DATA_TOO_LONG = 1406;

interface MysqlError {
  errno?: number;
  sqlMessage?: string;
}

function duplicateMessage(sqlMessage = ''): string {
  if (sqlMessage.includes('uq_review_user_menu_item')) return 'You have already reviewed this menu item.';
  if (sqlMessage.includes('uq_menu_item_stall_dish')) return 'This stall already lists that dish. Edit the existing listing instead.';
  if (sqlMessage.includes('uq_users_email')) return 'An account with this email already exists.';
  if (sqlMessage.includes('uq_users_nickname')) return 'That nickname is taken. Try another.';
  if (sqlMessage.includes('uq_market_name')) return 'A market with this name already exists.';
  if (sqlMessage.includes('uq_dish_name')) return 'A dish with this name already exists.';
  if (sqlMessage.includes('uq_ingredient_name')) return 'An ingredient with this name already exists.';
  if (sqlMessage.includes('uq_budget_cart_item')) return 'That item is already in your plan.';
  return 'That record already exists.';
}

/** The sign-up field a duplicate belongs to, so the form can point at it. */
function duplicateField(sqlMessage = ''): string | null {
  if (sqlMessage.includes('uq_users_email')) return 'email';
  if (sqlMessage.includes('uq_users_nickname')) return 'nickname';
  return null;
}

export function translateDbError(err: unknown): HttpError | null {
  const e = err as MysqlError;
  if (!e || typeof e.errno !== 'number') return null;
  if (e.errno === ER_DUP_ENTRY) {
    const message = duplicateMessage(e.sqlMessage);
    const field = duplicateField(e.sqlMessage);
    return new HttpError(409, message, 'duplicate', field ? { fields: { [field]: [message] } } : undefined);
  }
  if (ER_ROW_IS_REFERENCED.includes(e.errno))
    return new HttpError(409, 'This record is still used by other records. Remove or update those first.', 'in_use');
  if (ER_NO_REFERENCED_ROW.includes(e.errno))
    return new HttpError(400, 'A linked record does not exist. Choose an existing one.', 'missing_reference');
  if (ER_CHECK_CONSTRAINT.includes(e.errno))
    return new HttpError(400, 'A value is outside the allowed range (prices must be above 0, ratings 1–5, quantities 1–20).', 'check_failed');
  if (e.errno === ER_BAD_NULL) return new HttpError(400, 'A required value is missing.', 'required');
  if (e.errno === ER_DATA_TOO_LONG) return new HttpError(400, 'A value is too long.', 'too_long');
  return null;
}

/** Wrap async handlers (Express 5 already forwards rejections; this keeps intent explicit). */
export const asyncHandler =
  (fn: RequestHandler): RequestHandler =>
  (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: { code: 'validation', message: 'Please check the highlighted fields.', fields: err.flatten().fieldErrors },
    });
    return;
  }
  // Upload middleware (multer) errors.
  if (err?.name === 'MulterError') {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    res.status(tooBig ? 413 : 400).json({
      error: { code: tooBig ? 'too_large' : 'bad_upload', message: tooBig ? 'Photos must be 5 MB or smaller.' : 'Upload one photo at a time.' },
    });
    return;
  }
  const http = err instanceof HttpError ? err : translateDbError(err);
  if (http) {
    const fields = (http.details as { fields?: Record<string, string[]> } | undefined)?.fields;
    res.status(http.status).json({ error: { code: http.code, message: http.message, details: http.details, fields } });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'bad_json', message: 'The request body is not valid JSON.' } });
    return;
  }
  // Unknown problem: log it on the server, never send SQL or stack traces to the client.
  console.error(err);
  res.status(500).json({ error: { code: 'server_error', message: 'Something went wrong on our side. Please try again.' } });
};
