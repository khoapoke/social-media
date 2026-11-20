import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { env } from "../../config/env.js";
import { AppError } from "../errors/AppError.js";

interface Neo4jLikeError {
  code?: string;
  message?: string;
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: {
      code: "ROUTE_NOT_FOUND",
      message: `Không tìm thấy đường dẫn ${req.method} ${req.originalUrl}`,
    },
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Dữ liệu không hợp lệ",
        details: err.flatten(),
      },
    });
    return;
  }

  const neoErr = err as Neo4jLikeError;
  if (neoErr?.code === "Neo.ClientError.Schema.ConstraintValidationFailed") {
    res.status(409).json({
      success: false,
      error: {
        code: "CONFLICT",
        message: "Dữ liệu đã tồn tại trong hệ thống",
      },
    });
    return;
  }

  if (env.NODE_ENV !== "test") {
    console.error("[UnhandledError]", err);
  }

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message:
        env.NODE_ENV === "production"
          ? "Lỗi máy chủ nội bộ"
          : err instanceof Error
            ? err.message
            : "Lỗi máy chủ nội bộ",
    },
  });
}
