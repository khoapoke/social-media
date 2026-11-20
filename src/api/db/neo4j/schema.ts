import { createNeo4jSession } from "../../config/neo4j.js";

const SCHEMA_STATEMENTS: readonly string[] = [
  // Constraints (unique identifiers)
  "CREATE CONSTRAINT user_id_unique IF NOT EXISTS FOR (u:User) REQUIRE u.id IS UNIQUE",
  "CREATE CONSTRAINT user_email_unique IF NOT EXISTS FOR (u:User) REQUIRE u.email IS UNIQUE",
  "CREATE CONSTRAINT user_username_unique IF NOT EXISTS FOR (u:User) REQUIRE u.username IS UNIQUE",
  "CREATE CONSTRAINT session_id_unique IF NOT EXISTS FOR (s:Session) REQUIRE s.id IS UNIQUE",
  "CREATE CONSTRAINT auth_event_id_unique IF NOT EXISTS FOR (e:AuthEvent) REQUIRE e.id IS UNIQUE",
  "CREATE CONSTRAINT activity_event_id_unique IF NOT EXISTS FOR (e:ActivityEvent) REQUIRE e.id IS UNIQUE",
  "CREATE CONSTRAINT friend_pair_key_unique IF NOT EXISTS FOR (fp:FriendPair) REQUIRE fp.pairKey IS UNIQUE",
  "CREATE CONSTRAINT post_id_unique IF NOT EXISTS FOR (p:Post) REQUIRE p.id IS UNIQUE",
  "CREATE CONSTRAINT comment_id_unique IF NOT EXISTS FOR (c:Comment) REQUIRE c.id IS UNIQUE",
  "CREATE CONSTRAINT hashtag_name_unique IF NOT EXISTS FOR (h:Hashtag) REQUIRE h.name IS UNIQUE",
  "CREATE CONSTRAINT notification_id_unique IF NOT EXISTS FOR (n:Notification) REQUIRE n.id IS UNIQUE",
  "CREATE CONSTRAINT report_id_unique IF NOT EXISTS FOR (r:Report) REQUIRE r.id IS UNIQUE",
  "CREATE CONSTRAINT anomaly_review_id_unique IF NOT EXISTS FOR (ar:AnomalyReview) REQUIRE ar.id IS UNIQUE",
  "CREATE CONSTRAINT audit_log_id_unique IF NOT EXISTS FOR (al:AuditLog) REQUIRE al.id IS UNIQUE",

  // Indexes for search, sorting & sliding-window queries
  "CREATE INDEX user_search_normalized_idx IF NOT EXISTS FOR (u:User) ON (u.searchNormalized)",
  "CREATE INDEX user_role_status_idx IF NOT EXISTS FOR (u:User) ON (u.role, u.status)",
  "CREATE INDEX session_expires_idx IF NOT EXISTS FOR (s:Session) ON (s.expiresAt)",
  "CREATE INDEX auth_event_created_idx IF NOT EXISTS FOR (e:AuthEvent) ON (e.createdAt)",
  "CREATE INDEX auth_event_type_created_idx IF NOT EXISTS FOR (e:AuthEvent) ON (e.eventType, e.createdAt)",
  "CREATE INDEX activity_event_created_idx IF NOT EXISTS FOR (e:ActivityEvent) ON (e.createdAt)",
  "CREATE INDEX activity_event_type_created_idx IF NOT EXISTS FOR (e:ActivityEvent) ON (e.eventType, e.createdAt)",
  "CREATE INDEX friend_pair_status_idx IF NOT EXISTS FOR (fp:FriendPair) ON (fp.status)",
  "CREATE INDEX post_created_idx IF NOT EXISTS FOR (p:Post) ON (p.createdAt)",
  "CREATE INDEX post_status_visibility_idx IF NOT EXISTS FOR (p:Post) ON (p.status, p.visibility)",
  "CREATE INDEX comment_created_idx IF NOT EXISTS FOR (c:Comment) ON (c.createdAt)",
  "CREATE INDEX report_status_created_idx IF NOT EXISTS FOR (r:Report) ON (r.status, r.createdAt)",
  "CREATE INDEX notification_read_created_idx IF NOT EXISTS FOR (n:Notification) ON (n.isRead, n.createdAt)",
];

export async function initializeNeo4jSchema(): Promise<void> {
  const session = createNeo4jSession("WRITE");
  try {
    for (const statement of SCHEMA_STATEMENTS) {
      await session.run(statement);
    }
  } finally {
    await session.close();
  }
}
