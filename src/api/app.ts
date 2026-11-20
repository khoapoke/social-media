import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express, type Router } from "express";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { verifyNeo4jConnection } from "./config/neo4j.js";
import { loadOpenApiSpec } from "./config/swagger.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { commentsRouter } from "./modules/comments/comments.routes.js";
import { friendshipsRouter } from "./modules/friendships/friendships.routes.js";
import { likesRouter } from "./modules/likes/likes.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { postsRouter } from "./modules/posts/posts.routes.js";
import { recommendationsRouter } from "./modules/recommendations/recommendations.routes.js";
import { reportsRouter } from "./modules/reports/reports.routes.js";
import { researchRouter } from "./modules/research/research.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";
import { errorHandler, notFoundHandler } from "./shared/middleware/errorHandler.js";
import { apiRateLimiter } from "./shared/middleware/rateLimiter.js";

export interface AppDependencies {
  authRoutes?: Router;
  usersRoutes?: Router;
  friendshipsRoutes?: Router;
  recommendationsRoutes?: Router;
  postsRoutes?: Router;
  commentsRoutes?: Router;
  likesRoutes?: Router;
  notificationsRoutes?: Router;
  reportsRoutes?: Router;
  adminRoutes?: Router;
  researchRoutes?: Router;
  checkNeo4j?: () => Promise<void>;
}

export function createApp(deps: AppDependencies = {}): Express {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((item) => item.trim()),
      credentials: true,
    })
  );
  if (env.NODE_ENV !== "test") {
    app.use(morgan("dev"));
  }
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use("/api", apiRateLimiter);

  const checkNeo4j = deps.checkNeo4j ?? verifyNeo4jConnection;

  app.get("/health", async (_req, res) => {
    try {
      await checkNeo4j();
      res.status(200).json({
        success: true,
        service: "weylume-backend",
        database: "neo4j:connected",
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        success: false,
        service: "weylume-backend",
        database: "neo4j:disconnected",
        timestamp: new Date().toISOString(),
      });
    }
  });

  const openApiSpec = loadOpenApiSpec();
  app.get("/api-docs.json", (_req, res) => {
    res.status(200).json(openApiSpec);
  });
  app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec, {
      explorer: true,
      customSiteTitle: "Weylume API — Swagger UI",
      swaggerOptions: {
        persistAuthorization: true,
      },
    })
  );

  app.use("/api/v1/auth", deps.authRoutes ?? authRouter);
  app.use("/api/v1/users", deps.usersRoutes ?? usersRouter);
  app.use("/api/v1/friendships", deps.friendshipsRoutes ?? friendshipsRouter);
  app.use("/api/v1/recommendations", deps.recommendationsRoutes ?? recommendationsRouter);
  app.use("/api/v1/posts", deps.postsRoutes ?? postsRouter);
  app.use("/api/v1/comments", deps.commentsRoutes ?? commentsRouter);
  app.use("/api/v1/likes", deps.likesRoutes ?? likesRouter);
  app.use("/api/v1/notifications", deps.notificationsRoutes ?? notificationsRouter);
  app.use("/api/v1/reports", deps.reportsRoutes ?? reportsRouter);
  app.use("/api/v1/admin", deps.adminRoutes ?? adminRouter);
  app.use("/api/v1/research", deps.researchRoutes ?? researchRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
