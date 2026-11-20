import crypto from "node:crypto";
import { toNumber, withWriteTransaction } from "../../config/neo4j.js";

export interface LikeResult {
  liked: boolean;
  likeCount: number;
}

export class LikesRepository {
  async likePost(userId: string, postId: string): Promise<LikeResult | null> {
    return withWriteTransaction(async (tx) => {
      const check = await tx.run(
        `
        MATCH (u:User { id: $userId })
        MATCH (author:User { status: "ACTIVE" })-[:AUTHORED]->(p:Post { id: $postId, status: "ACTIVE" })
        WHERE NOT (u)-[:BLOCKED]-(author)
          AND (
            author.id = u.id
            OR p.visibility = "PUBLIC"
            OR (p.visibility = "FRIENDS_ONLY" AND EXISTS { (u)-[:FRIENDS]-(author) })
          )
        RETURN author.id AS postAuthorId,
               u.displayName AS actorName,
               EXISTS { (u)-[:LIKED]->(p) } AS alreadyLiked
        LIMIT 1
        `,
        { userId, postId }
      );

      const rec = check.records[0];
      if (!rec) return null;

      const postAuthorId = String(rec.get("postAuthorId"));
      const actorName = String(rec.get("actorName"));
      const alreadyLiked = Boolean(rec.get("alreadyLiked"));

      if (!alreadyLiked) {
        await tx.run(
          `
          MATCH (u:User { id: $userId }), (p:Post { id: $postId })
          MERGE (u)-[r:LIKED]->(p)
          ON CREATE SET r.createdAt = datetime()
          CREATE (ev:ActivityEvent {
            id: $eventId,
            eventType: "POST_LIKED",
            targetId: $postId,
            createdAt: datetime()
          })
          CREATE (u)-[:PERFORMED]->(ev)
          `,
          { userId, postId, eventId: crypto.randomUUID() }
        );

        if (postAuthorId !== userId) {
          await tx.run(
            `
            MATCH (recipient:User { id: $postAuthorId })
            CREATE (n:Notification {
              id: $notifId,
              type: "POST_LIKED",
              actorId: $userId,
              targetId: $postId,
              message: $message,
              isRead: false,
              createdAt: datetime()
            })
            CREATE (recipient)-[:RECEIVES]->(n)
            `,
            {
              postAuthorId,
              userId,
              postId,
              notifId: crypto.randomUUID(),
              message: `${actorName} đã thích bài viết của bạn`,
            }
          );
        }
      }

      const countRes = await tx.run(
        `
        MATCH (p:Post { id: $postId })
        WITH p, COUNT { (:User)-[:LIKED]->(p) } AS likeCount
        SET p.likeCount = likeCount
        RETURN likeCount
        `,
        { postId }
      );

      return {
        liked: true,
        likeCount: toNumber(countRes.records[0]?.get("likeCount")),
      };
    });
  }

  async unlikePost(userId: string, postId: string): Promise<LikeResult | null> {
    return withWriteTransaction(async (tx) => {
      const exists = await tx.run(
        `MATCH (p:Post { id: $postId, status: "ACTIVE" }) RETURN p.id AS id LIMIT 1`,
        { postId }
      );
      if (exists.records.length === 0) return null;

      await tx.run(
        `
        MATCH (u:User { id: $userId })-[r:LIKED]->(p:Post { id: $postId })
        DELETE r
        `,
        { userId, postId }
      );

      const countRes = await tx.run(
        `
        MATCH (p:Post { id: $postId })
        WITH p, COUNT { (:User)-[:LIKED]->(p) } AS likeCount
        SET p.likeCount = likeCount
        RETURN likeCount
        `,
        { postId }
      );

      return {
        liked: false,
        likeCount: toNumber(countRes.records[0]?.get("likeCount")),
      };
    });
  }

  async likeComment(userId: string, commentId: string): Promise<LikeResult | null> {
    return withWriteTransaction(async (tx) => {
      const check = await tx.run(
        `
        MATCH (u:User { id: $userId })
        MATCH (cAuthor:User)-[:WROTE]->(c:Comment { id: $commentId, status: "ACTIVE" })<-[:HAS_COMMENT]-(p:Post { status: "ACTIVE" })<-[:AUTHORED]-(pAuthor:User { status: "ACTIVE" })
        WHERE NOT (u)-[:BLOCKED]-(cAuthor)
          AND NOT (u)-[:BLOCKED]-(pAuthor)
          AND (
            pAuthor.id = u.id
            OR p.visibility = "PUBLIC"
            OR (p.visibility = "FRIENDS_ONLY" AND EXISTS { (u)-[:FRIENDS]-(pAuthor) })
          )
        RETURN cAuthor.id AS commentAuthorId,
               p.id AS postId,
               u.displayName AS actorName,
               EXISTS { (u)-[:LIKED]->(c) } AS alreadyLiked
        LIMIT 1
        `,
        { userId, commentId }
      );

      const rec = check.records[0];
      if (!rec) return null;

      const commentAuthorId = String(rec.get("commentAuthorId"));
      const postId = String(rec.get("postId"));
      const actorName = String(rec.get("actorName"));
      const alreadyLiked = Boolean(rec.get("alreadyLiked"));

      if (!alreadyLiked) {
        await tx.run(
          `
          MATCH (u:User { id: $userId }), (c:Comment { id: $commentId })
          MERGE (u)-[r:LIKED]->(c)
          ON CREATE SET r.createdAt = datetime()
          `,
          { userId, commentId }
        );

        if (commentAuthorId !== userId) {
          await tx.run(
            `
            MATCH (recipient:User { id: $commentAuthorId })
            CREATE (n:Notification {
              id: $notifId,
              type: "COMMENT_LIKED",
              actorId: $userId,
              targetId: $postId,
              message: $message,
              isRead: false,
              createdAt: datetime()
            })
            CREATE (recipient)-[:RECEIVES]->(n)
            `,
            {
              commentAuthorId,
              userId,
              postId,
              notifId: crypto.randomUUID(),
              message: `${actorName} đã thích bình luận của bạn`,
            }
          );
        }
      }

      const countRes = await tx.run(
        `
        MATCH (c:Comment { id: $commentId })
        RETURN COUNT { (:User)-[:LIKED]->(c) } AS likeCount
        `,
        { commentId }
      );

      return {
        liked: true,
        likeCount: toNumber(countRes.records[0]?.get("likeCount")),
      };
    });
  }

  async unlikeComment(userId: string, commentId: string): Promise<LikeResult | null> {
    return withWriteTransaction(async (tx) => {
      const exists = await tx.run(
        `MATCH (c:Comment { id: $commentId, status: "ACTIVE" }) RETURN c.id AS id LIMIT 1`,
        { commentId }
      );
      if (exists.records.length === 0) return null;

      await tx.run(
        `
        MATCH (u:User { id: $userId })-[r:LIKED]->(c:Comment { id: $commentId })
        DELETE r
        `,
        { userId, commentId }
      );

      const countRes = await tx.run(
        `
        MATCH (c:Comment { id: $commentId })
        RETURN COUNT { (:User)-[:LIKED]->(c) } AS likeCount
        `,
        { commentId }
      );

      return {
        liked: false,
        likeCount: toNumber(countRes.records[0]?.get("likeCount")),
      };
    });
  }
}

export const likesRepository = new LikesRepository();
