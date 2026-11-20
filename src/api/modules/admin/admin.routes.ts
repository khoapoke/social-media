import { Router } from "express";
import {
  authenticate,
  requireRole,
  type createAuthenticateMiddleware,
} from "../../shared/middleware/authenticate.js";
import { validate } from "../../shared/middleware/validate.js";
import { asyncHandler } from "../../shared/utils/asyncHandler.js";
import { adminController, type AdminController } from "./admin.controller.js";
import {
  adminPostIdParamSchema,
  adminReportIdParamSchema,
  adminUserIdParamSchema,
  createAnomalyReviewSchema,
  listAdminPostsQuerySchema,
  listAdminUsersQuerySchema,
  listAnomaliesQuerySchema,
  listAuditLogsQuerySchema,
  listReportsQuerySchema,
  resolveReportSchema,
  simulateAttackSchema,
  updatePostStatusSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
} from "./admin.schema.js";

export function createAdminRouter(
  controller: AdminController = adminController,
  authMiddleware: ReturnType<typeof createAuthenticateMiddleware> = authenticate
): Router {
  const router = Router();

  // Toàn bộ phân khu quản trị bắt buộc xác thực & đúng vai trò ADMIN
  router.use(authMiddleware, requireRole("ADMIN"));

  router.get("/overview", asyncHandler(controller.overview));

  // Quản lý người dùng & tài khoản
  router.get(
    "/users",
    validate({ query: listAdminUsersQuerySchema }),
    asyncHandler(controller.listUsers)
  );
  router.get(
    "/users/:userId",
    validate({ params: adminUserIdParamSchema }),
    asyncHandler(controller.getUserDetail)
  );
  router.patch(
    "/users/:userId/status",
    validate({ params: adminUserIdParamSchema, body: updateUserStatusSchema }),
    asyncHandler(controller.updateUserStatus)
  );
  router.post(
    "/users/:userId/force-logout",
    validate({ params: adminUserIdParamSchema }),
    asyncHandler(controller.forceLogoutUser)
  );
  router.patch(
    "/users/:userId/role",
    validate({ params: adminUserIdParamSchema, body: updateUserRoleSchema }),
    asyncHandler(controller.updateUserRole)
  );

  // Quản lý bài viết & kiểm duyệt báo cáo
  router.get(
    "/posts",
    validate({ query: listAdminPostsQuerySchema }),
    asyncHandler(controller.listPosts)
  );
  router.patch(
    "/posts/:postId/status",
    validate({ params: adminPostIdParamSchema, body: updatePostStatusSchema }),
    asyncHandler(controller.updatePostStatus)
  );
  router.get(
    "/reports",
    validate({ query: listReportsQuerySchema }),
    asyncHandler(controller.listReports)
  );
  router.patch(
    "/reports/:reportId",
    validate({ params: adminReportIdParamSchema, body: resolveReportSchema }),
    asyncHandler(controller.resolveReport)
  );

  // Giám sát & phát hiện tài khoản bất thường (Real-time + ML + Human-in-the-loop Review)
  router.get(
    "/anomalies",
    validate({ query: listAnomaliesQuerySchema }),
    asyncHandler(controller.scanAnomalies)
  );
  router.post(
    "/anomalies/:userId/review",
    validate({ params: adminUserIdParamSchema, body: createAnomalyReviewSchema }),
    asyncHandler(controller.reviewAnomaly)
  );

  // Demo Simulator (chỉ bật ở dev/test)
  router.post(
    "/simulate-attack",
    validate({ body: simulateAttackSchema }),
    asyncHandler(controller.simulateAttack)
  );
  router.delete("/simulate-attack", asyncHandler(controller.resetSimulation));

  // Nhật ký kiểm toán quản trị
  router.get(
    "/audit-logs",
    validate({ query: listAuditLogsQuerySchema }),
    asyncHandler(controller.listAuditLogs)
  );

  return router;
}

export const adminRouter = createAdminRouter();
