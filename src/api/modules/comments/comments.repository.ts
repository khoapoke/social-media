import crypto from "node:crypto";
import {
  runReadQuery,
  toIsoString,
  toNeo4jInt,
  toNumber,
  withWriteTransaction,
} from "../../config/neo4j.js";

export interface CommentItem {
  id: string;
  postId: string;
  content: string;
  likeCount: number;
  isLikedByMe: boolean;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

function mapCommentRecord(record: { get: (key: string) => unknown }, postId: string): CommentItem {
  const cProps = (record.get("c") as { properties: Record<string, unknown> }).properties;
  const aProps = (record.get("author") as { properties: Record<string, unknown> }).properties;

  return {
    id: String(cProps.id),
    postId,
    content: String(cProps.content),
    likeCount: toNumber(record.get("likeCount")),
    isLikedByMe: Boolean(record.get("isLikedByMe")),
    createdAt: toIsoString(cProps.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(cProps.updatedAt) ?? new Date().toISOString(),
    author: {
      id: String(aProps.id),
      username: String(aProps.username),
      displayName: String(aProps.displayName),
      avatarUrl: typeof aProps.avatarUrl === "string" ? aProps.avatarUrl : null,
    },
  };
}

export class CommentsRepository {
  async canAccessPost(
    viewerId: string,
    postId: string
  ): Promise<{ accessible: boolean; postAuthorId?: string }> {
    const result = await runReadQuery(
      `
      MATCH (viewer:User { id: $viewerId })
      MATCH (author:User { status: "ACTIVE" })-[:AUTHORED]->(p:Post { id: $postId, status: "ACTIVE" })
      WHERE NOT (viewer)-[:BLOCKED]-(author)
        AND (
          author.id = viewer.id
          OR p.visibility = "PUBLIC"
          OR (p.visibility = "FRIENDS_ONLY" AND EXISTS { (viewer)-[:FRIENDS]-(author) })
        )
      RETURN author.id AS postAuthorId
      LIMIT 1
      `,
      { viewerId, postId }
    );
    const rec = result.records[0];
    if (!rec) return { accessible: false };
    return { accessible: true, postAuthorId: String(rec.get("postAuthorId")) };
  }

  async listByPost(
    viewerId: string,
    postId: string,
    limit: number,
    offset: number
  ): Promise<CommentItem[]> {
    const result = await runReadQuery(
      `
      MATCH (viewer:User { id: $viewerId })
      MATCH (p:Post { id: $postId, status: "ACTIVE" })-[:HAS_COMMENT]->(c:Comment { status: "ACTIVE" })
      MATCH (author:User)-[:WROTE]->(c)
      WHERE NOT (viewer)-[:BLOCKED]-(author)
      RETURN c, author,
             COUNT { (:User)-[:LIKED]->(c) } AS likeCount,
             EXISTS { (viewer)-[:LIKED]->(c) } AS isLikedByMe
      ORDER BY c.createdAt ASC
      SKIP $offset
      LIMIT $limit
      `,
      {
        viewerId,
        postId,
        offset: toNeo4jInt(offset),
        limit: toNeo4jInt(limit),
      }
    );

    return result.records.map((rec) => mapCommentRecord(rec, postId));
  }

  async createComment(params: {
    authorId: string;
    postId: string;
    postAuthorId: string;
    content: string;
  }): Promise<CommentItem> {
    const commentId = crypto.randomUUID();
    const shouldNotify = params.authorId !== params.postAuthorId;

    const result = await withWriteTransaction(async (tx) => {
      await tx.run(
        `
        MATCH (author:User { id: $authorId })
        MATCH (p:Post { id: $postId, status: "ACTIVE" })
        CREATE (c:Comment {
          id: $commentId,
          content: $content,
          status: "ACTIVE",
          createdAt: datetime(),
          updatedAt: datetime()
        })
        CREATE (author)-[:WROTE]->(c)
        CREATE (p)-[:HAS_COMMENT]->(c)
        SET p.commentCount = coalesce(p.commentCount, 0) + 1
        CREATE (ev:ActivityEvent {
          id: $eventId,
          eventType: "COMMENT_CREATED",
          targetId: $postId,
          createdAt: datetime()
        })
        CREATE (author)-[:PERFORMED]->(ev)
        `,
        {
          authorId: params.authorId,
          postId: params.postId,
          commentId,
          content: params.content,
          eventId: crypto.randomUUID(),
        }
      );

      if (shouldNotify) {
        await tx.run(
          `
          MATCH (actor:User { id: $authorId }), (recipient:User { id: $postAuthorId })
          CREATE (n:Notification {
            id: $notifId,
            type: "POST_COMMENTED",
            actorId: $authorId,
            targetId: $postId,
            message: actor.displayName + " đã bình luận về bài viết của bạn",
            isRead: false,
            createdAt: datetime()
          })
          CREATE (recipient)-[:RECEIVES]->(n)
          `,
          {
            authorId: params.authorId,
            postAuthorId: params.postAuthorId,
            postId: params.postId,
            notifId: crypto.randomUUID(),
          }
        );
      }

      return tx.run(
        `
        MATCH (author:User { id: $authorId })-[:WROTE]->(c:Comment { id: $commentId })
        RETURN c, author, 0 AS likeCount, false AS isLikedByMe
        `,
        { authorId: params.authorId, commentId }
      );
    });

    return mapCommentRecord(result.records[0]!, params.postId);
  }

  async findCommentMeta(commentId: string): Promise<{
    commentId: string;
    postId: string;
    authorId: string;
    postAuthorId: string;
    status: string;
  } | null> {
    const result = await runReadQuery(
      `
      MATCH (author:User)-[:WROTE]->(c:Comment { id: $commentId })<-[:HAS_COMMENT]-(p:Post)<-[:AUTHORED]-(postAuthor:User)
      RETURN c.id AS commentId,
             p.id AS postId,
             author.id AS authorId,
             postAuthor.id AS postAuthorId,
             c.status AS status
      LIMIT 1
      `,
      { commentId }
    );
    const rec = result.records[0];
    if (!rec) return null;
    return {
      commentId: String(rec.get("commentId")),
      postId: String(rec.get("postId")),
      authorId: String(rec.get("authorId")),
      postAuthorId: String(rec.get("postAuthorId")),
      status: String(rec.get("status")),
    };
  }

  async updateComment(
    viewerId: string,
    commentId: string,
    postId: string,
    content: string
  ): Promise<CommentItem | null> {
    const result = await withWriteTransaction(async (tx) =>
      tx.run(
        `
        MATCH (viewer:User { id: $viewerId })
        MATCH (author:User)-[:WROTE]->(c:Comment { id: $commentId, status: "ACTIVE" })
        SET c.content = $content, c.updatedAt = datetime()
        RETURN c, author,
               COUNT { (:User)-[:LIKED]->(c) } AS likeCount,
               EXISTS { (viewer)-[:LIKED]->(c) } AS isLikedByMe
        `,
        { viewerId, commentId, content }
      )
    );
    const rec = result.records[0];
    return rec ? mapCommentRecord(rec, postId) : null;
  }

  async softDeleteComment(commentId: string): Promise<void> {
    await withWriteTransaction(async (tx) => {
      await tx.run(
        `
        MATCH (p:Post)-[:HAS_COMMENT]->(c:Comment { id: $commentId })
        WHERE c.status <> "DELETED"
        SET c.status = "DELETED",
            c.updatedAt = datetime(),
            p.commentCount = CASE WHEN coalesce(p.commentCount, 0) > 0 THEN p.commentCount - 1 ELSE 0 END
        `,
        { commentId }
      );
    });
  }
}

export const commentsRepository = new CommentsRepository();
