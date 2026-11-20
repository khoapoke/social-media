import crypto from "node:crypto";
import {
  runReadQuery,
  toIsoString,
  toNeo4jInt,
  toNumber,
  withWriteTransaction,
} from "../../config/neo4j.js";
import type { PostVisibility } from "./posts.schema.js";

export interface PostItem {
  id: string;
  content: string;
  mediaUrls: string[];
  visibility: PostVisibility;
  status: "ACTIVE" | "HIDDEN" | "DELETED";
  hashtags: string[];
  likeCount: number;
  commentCount: number;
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

function mapPostRecord(record: { get: (key: string) => unknown }): PostItem {
  const postProps = (record.get("p") as { properties: Record<string, unknown> }).properties;
  const authorProps = (record.get("author") as { properties: Record<string, unknown> }).properties;
  const hashtags = (record.get("hashtags") as string[] | null) ?? [];

  return {
    id: String(postProps.id),
    content: String(postProps.content),
    mediaUrls: Array.isArray(postProps.mediaUrls) ? postProps.mediaUrls.map(String) : [],
    visibility: (postProps.visibility as PostVisibility) ?? "PUBLIC",
    status: (postProps.status as PostItem["status"]) ?? "ACTIVE",
    hashtags: hashtags.filter(Boolean),
    likeCount: toNumber(record.get("likeCount")),
    commentCount: toNumber(record.get("commentCount")),
    isLikedByMe: Boolean(record.get("isLikedByMe")),
    createdAt: toIsoString(postProps.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(postProps.updatedAt) ?? new Date().toISOString(),
    author: {
      id: String(authorProps.id),
      username: String(authorProps.username),
      displayName: String(authorProps.displayName),
      avatarUrl: typeof authorProps.avatarUrl === "string" ? authorProps.avatarUrl : null,
    },
  };
}

export class PostsRepository {
  async createPost(params: {
    authorId: string;
    content: string;
    visibility: PostVisibility;
    mediaUrls: string[];
    hashtags: string[];
  }): Promise<PostItem> {
    const postId = crypto.randomUUID();

    const result = await withWriteTransaction(async (tx) => {
      await tx.run(
        `
        MATCH (author:User { id: $authorId })
        CREATE (p:Post {
          id: $postId,
          content: $content,
          mediaUrls: $mediaUrls,
          visibility: $visibility,
          status: "ACTIVE",
          likeCount: 0,
          commentCount: 0,
          createdAt: datetime(),
          updatedAt: datetime()
        })
        CREATE (author)-[:AUTHORED]->(p)
        CREATE (ev:ActivityEvent {
          id: $eventId,
          eventType: "POST_CREATED",
          targetId: $postId,
          createdAt: datetime()
        })
        CREATE (author)-[:PERFORMED]->(ev)
        WITH p
        UNWIND $hashtags AS tag
        MERGE (h:Hashtag { name: tag })
        MERGE (p)-[:TAGGED_WITH]->(h)
        `,
        {
          authorId: params.authorId,
          postId,
          content: params.content,
          mediaUrls: params.mediaUrls,
          visibility: params.visibility,
          hashtags: params.hashtags,
          eventId: crypto.randomUUID(),
        }
      );

      return tx.run(
        `
        MATCH (author:User { id: $authorId })-[:AUTHORED]->(p:Post { id: $postId })
        OPTIONAL MATCH (p)-[:TAGGED_WITH]->(h:Hashtag)
        RETURN p, author,
               collect(DISTINCT h.name) AS hashtags,
               0 AS likeCount,
               0 AS commentCount,
               false AS isLikedByMe
        `,
        { authorId: params.authorId, postId }
      );
    });

    return mapPostRecord(result.records[0]!);
  }

  async getPostById(viewerId: string, postId: string): Promise<PostItem | null> {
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
      OPTIONAL MATCH (p)-[:TAGGED_WITH]->(h:Hashtag)
      RETURN p, author,
             collect(DISTINCT h.name) AS hashtags,
             COUNT { (:User)-[:LIKED]->(p) } AS likeCount,
             COUNT { (p)-[:HAS_COMMENT]->(:Comment { status: "ACTIVE" }) } AS commentCount,
             EXISTS { (viewer)-[:LIKED]->(p) } AS isLikedByMe
      LIMIT 1
      `,
      { viewerId, postId }
    );

    const rec = result.records[0];
    return rec ? mapPostRecord(rec) : null;
  }

  async getFeed(
    viewerId: string,
    limit: number,
    offset: number,
    options: { hashtag?: string; scope: "all" | "friends" }
  ): Promise<PostItem[]> {
    const normalizedTag = options.hashtag
      ? options.hashtag.replace(/^#/, "").trim().toLowerCase()
      : null;

    const result = await runReadQuery(
      `
      MATCH (viewer:User { id: $viewerId })
      MATCH (author:User { status: "ACTIVE" })-[:AUTHORED]->(p:Post { status: "ACTIVE" })
      WHERE NOT (viewer)-[:BLOCKED]-(author)
        AND (
          author.id = viewer.id
          OR EXISTS { (viewer)-[:FRIENDS]-(author) }
          OR ($scope = "all" AND p.visibility = "PUBLIC")
        )
        AND (
          $hashtag IS NULL
          OR EXISTS { (p)-[:TAGGED_WITH]->(:Hashtag { name: $hashtag }) }
        )
      WITH viewer, author, p,
           CASE
             WHEN author.id = viewer.id OR EXISTS { (viewer)-[:FRIENDS]-(author) } THEN 1
             ELSE 0
           END AS friendPriority
      OPTIONAL MATCH (p)-[:TAGGED_WITH]->(h:Hashtag)
      RETURN p, author,
             collect(DISTINCT h.name) AS hashtags,
             COUNT { (:User)-[:LIKED]->(p) } AS likeCount,
             COUNT { (p)-[:HAS_COMMENT]->(:Comment { status: "ACTIVE" }) } AS commentCount,
             EXISTS { (viewer)-[:LIKED]->(p) } AS isLikedByMe,
             friendPriority
      ORDER BY p.createdAt DESC, friendPriority DESC
      SKIP $offset
      LIMIT $limit
      `,
      {
        viewerId,
        scope: options.scope,
        hashtag: normalizedTag,
        offset: toNeo4jInt(offset),
        limit: toNeo4jInt(limit),
      }
    );

    return result.records.map(mapPostRecord);
  }

  async getUserPosts(
    viewerId: string,
    targetUserId: string,
    limit: number,
    offset: number
  ): Promise<PostItem[]> {
    const result = await runReadQuery(
      `
      MATCH (viewer:User { id: $viewerId })
      MATCH (author:User { id: $targetUserId, status: "ACTIVE" })-[:AUTHORED]->(p:Post { status: "ACTIVE" })
      WHERE NOT (viewer)-[:BLOCKED]-(author)
        AND (
          author.id = viewer.id
          OR p.visibility = "PUBLIC"
          OR (p.visibility = "FRIENDS_ONLY" AND EXISTS { (viewer)-[:FRIENDS]-(author) })
        )
      OPTIONAL MATCH (p)-[:TAGGED_WITH]->(h:Hashtag)
      RETURN p, author,
             collect(DISTINCT h.name) AS hashtags,
             COUNT { (:User)-[:LIKED]->(p) } AS likeCount,
             COUNT { (p)-[:HAS_COMMENT]->(:Comment { status: "ACTIVE" }) } AS commentCount,
             EXISTS { (viewer)-[:LIKED]->(p) } AS isLikedByMe
      ORDER BY p.createdAt DESC
      SKIP $offset
      LIMIT $limit
      `,
      {
        viewerId,
        targetUserId,
        offset: toNeo4jInt(offset),
        limit: toNeo4jInt(limit),
      }
    );

    return result.records.map(mapPostRecord);
  }

  async findPostOwner(postId: string): Promise<{ postId: string; authorId: string; status: string } | null> {
    const result = await runReadQuery(
      `
      MATCH (author:User)-[:AUTHORED]->(p:Post { id: $postId })
      RETURN p.id AS postId, author.id AS authorId, p.status AS status
      LIMIT 1
      `,
      { postId }
    );
    const rec = result.records[0];
    if (!rec) return null;
    return {
      postId: String(rec.get("postId")),
      authorId: String(rec.get("authorId")),
      status: String(rec.get("status")),
    };
  }

  async updatePost(params: {
    postId: string;
    viewerId: string;
    content?: string;
    visibility?: PostVisibility;
    mediaUrls?: string[];
    hashtags?: string[];
  }): Promise<PostItem | null> {
    await withWriteTransaction(async (tx) => {
      const sets: string[] = ["p.updatedAt = datetime()"];
      const queryParams: Record<string, unknown> = { postId: params.postId };

      if (params.content !== undefined) {
        sets.push("p.content = $content");
        queryParams.content = params.content;
      }
      if (params.visibility !== undefined) {
        sets.push("p.visibility = $visibility");
        queryParams.visibility = params.visibility;
      }
      if (params.mediaUrls !== undefined) {
        sets.push("p.mediaUrls = $mediaUrls");
        queryParams.mediaUrls = params.mediaUrls;
      }

      await tx.run(
        `
        MATCH (p:Post { id: $postId, status: "ACTIVE" })
        SET ${sets.join(", ")}
        `,
        queryParams
      );

      if (params.hashtags !== undefined) {
        await tx.run(
          `
          MATCH (p:Post { id: $postId })
          OPTIONAL MATCH (p)-[old:TAGGED_WITH]->(:Hashtag)
          DELETE old
          WITH p
          UNWIND $hashtags AS tag
          MERGE (h:Hashtag { name: tag })
          MERGE (p)-[:TAGGED_WITH]->(h)
          `,
          { postId: params.postId, hashtags: params.hashtags }
        );
      }
    });

    return this.getPostById(params.viewerId, params.postId);
  }

  async softDeletePost(postId: string): Promise<void> {
    await withWriteTransaction(async (tx) => {
      await tx.run(
        `
        MATCH (p:Post { id: $postId })
        SET p.status = "DELETED", p.updatedAt = datetime()
        `,
        { postId }
      );
    });
  }
}

export const postsRepository = new PostsRepository();
