import { HttpException } from '@exceptions/HttpException';
import { getAllNestedErrors } from '@middlewares/validation.middleware';
import { logger } from '@utils/logger';
import { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';

// Helper function to sanitize log input by removing CR and LF characters
function sanitizeLogInput(input: string): string {
  return input.replace(/[\r\n]/g, '');
}

/** Multer's errors carry no HTTP status: an oversized upload is the client's doing, not ours. */
const multerStatus = (error: unknown): number | undefined => {
  if (!(error instanceof MulterError)) {
    return undefined;
  }
  return error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
};

const errorMiddleware = (error: HttpException, req: Request, res: Response, next: NextFunction) => {
  try {
    const status: number = multerStatus(error) ?? (error.status || error.httpCode || 500);
    const validationMessage = error.errors?.length > 0 ? error.errors.map(getAllNestedErrors).join(', ') : '';
    const message: string = validationMessage || error.message || 'Something went wrong';
    const errors: string =
      error.errors?.length > 0 ? JSON.stringify(error.errors.map(error => ({ property: error.property, constraints: error.constraints }))) : '';

    // Sanitize user-controlled input before logging
    const safeMethod = sanitizeLogInput(req.method);
    const safePath = sanitizeLogInput(req.path);
    const safeMessage = sanitizeLogInput(message);
    const safeErrors = sanitizeLogInput(errors);

    console.error(`[${safeMethod}] ${safePath} >> StatusCode:: ${status}, Message:: ${safeMessage}, Errors:: ${safeErrors}`);
    logger.error(`[${safeMethod}] ${safePath} >> StatusCode:: ${status}, Message:: ${safeMessage}, Errors:: ${safeErrors}`);
    res.status(status).json({ message });
  } catch (error) {
    next(error);
  }
};

export default errorMiddleware;
