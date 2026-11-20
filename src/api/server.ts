import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { closeNeo4jDriver, verifyNeo4jConnection } from "./config/neo4j.js";
import { initializeNeo4jSchema } from "./db/neo4j/schema.js";

async function bootstrap(): Promise<void> {
  await verifyNeo4jConnection();
  await initializeNeo4jSchema();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[Weylume API] Running at http://localhost:${env.PORT} (${env.NODE_ENV})`);
    console.log(`[Neo4j] Connected to ${env.NEO4J_URI} (db: ${env.NEO4J_DATABASE})`);
  });

  const shutdown = async (signal: string) => {
    console.log(`\n[Weylume API] Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await closeNeo4jDriver();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((err) => {
  console.error("[Weylume API] Failed to start server:", err);
  process.exit(1);
});
