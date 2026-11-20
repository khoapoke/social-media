import rateLimit from "express-rate-limit";
import { env } from "../../config/env.js";

const isTest = env.NODE_ENV === "test";

export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  limit: isTest ? 10_000 : 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Bạn gửi quá nhiều yêu cầu, vui lòng thử lại sau ít phút",
    },
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 10_000 : 50,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Quá nhiều lượt thử xác thực từ thiết bị này, vui lòng thử lại sau",
    },
  },
});
