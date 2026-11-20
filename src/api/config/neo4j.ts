import neo4j, {
  type Driver,
  type ManagedTransaction,
  type QueryResult,
  type RecordShape,
  type Session,
} from "neo4j-driver";
import { env } from "./env.js";

let driverInstance: Driver | null = null;

export function getNeo4jDriver(): Driver {
  if (!driverInstance) {
    driverInstance = neo4j.driver(
      env.NEO4J_URI,
      neo4j.auth.basic(env.NEO4J_USER, env.NEO4J_PASSWORD),
      {
        disableLosslessIntegers: false,
      }
    );
  }
  return driverInstance;
}

export function createNeo4jSession(mode: "READ" | "WRITE" = "READ"): Session {
  return getNeo4jDriver().session({
    database: env.NEO4J_DATABASE,
    defaultAccessMode: mode === "WRITE" ? neo4j.session.WRITE : neo4j.session.READ,
  });
}

export async function verifyNeo4jConnection(): Promise<void> {
  const driver = getNeo4jDriver();
  await driver.verifyConnectivity();
}

export async function closeNeo4jDriver(): Promise<void> {
  if (driverInstance) {
    await driverInstance.close();
    driverInstance = null;
  }
}

export async function runReadQuery<T extends RecordShape = RecordShape>(
  cypher: string,
  params: Record<string, unknown> = {}
): Promise<QueryResult<T>> {
  const session = createNeo4jSession("READ");
  try {
    return await session.executeRead((tx) => tx.run<T>(cypher, params));
  } finally {
    await session.close();
  }
}

export async function runWriteQuery<T extends RecordShape = RecordShape>(
  cypher: string,
  params: Record<string, unknown> = {}
): Promise<QueryResult<T>> {
  const session = createNeo4jSession("WRITE");
  try {
    return await session.executeWrite((tx) => tx.run<T>(cypher, params));
  } finally {
    await session.close();
  }
}

export async function withWriteTransaction<T>(
  work: (tx: ManagedTransaction) => Promise<T>
): Promise<T> {
  const session = createNeo4jSession("WRITE");
  try {
    return await session.executeWrite(work);
  } finally {
    await session.close();
  }
}

export function toNumber(value: unknown, fallback = 0): number {
  if (neo4j.isInt(value)) {
    return value.toNumber();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function toIsoString(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  if (neo4j.isDateTime(value) || neo4j.isLocalDateTime(value) || neo4j.isDate(value)) {
    return value.toString();
  }
  return String(value);
}

export function toNeo4jInt(value: number) {
  return neo4j.int(Math.trunc(value));
}
