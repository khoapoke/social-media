import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";
import { BadRequestError } from "../errors/AppError.js";

export interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.params) {
        const parsed = schemas.params.safeParse(req.params);
        if (!parsed.success) {
          throw new BadRequestError("Tham số đường dẫn không hợp lệ", parsed.error.flatten());
        }
        Object.assign(req.params, parsed.data);
      }

      if (schemas.query) {
        const parsed = schemas.query.safeParse(req.query);
        if (!parsed.success) {
          throw new BadRequestError("Tham số truy vấn không hợp lệ", parsed.error.flatten());
        }
        // Express 5 defines req.query as a getter; store validated query cleanly via res.locals or defineProperty
        Object.defineProperty(req, "query", {
          value: parsed.data,
          writable: true,
          configurable: true,
        });
      }

      if (schemas.body) {
        const parsed = schemas.body.safeParse(req.body);
        if (!parsed.success) {
          throw new BadRequestError("Dữ liệu gửi lên không hợp lệ", parsed.error.flatten());
        }
        req.body = parsed.data;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
