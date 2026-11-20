import crypto from "node:crypto";
import {
  runReadQuery,
  toIsoString,
  toNeo4jInt,
  toNumber,
  withWriteTransaction,
} from "../../config/neo4j.js";
import { buildPairKey } from "../../shared/utils/activity.js";

export type FriendPairStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED";

export interface FriendListItem {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  interests: string[];
  mutualFriendCount: number;
  since: string;
}

export interface FriendRequestItem {
  pairKey: string;
  user: {
    id: string;
    username: string;
    displayName: string;
    bio: string;
    avatarUrl: string | null;
  };
  mutualFriendCount: number;
  createdAt: string;
}

export interface SendRequestOutcome {
  outcome:
    | "SENT"
    | "TARGET_NOT_FOUND"
    | "BLOCKED"
    | "ALREADY_FRIENDS"
    | "ALREADY_SENT"
    | "INCOMING_EXISTS";
  pairKey?: string;
}

export interface ActionOutcome {
  outcome: "OK" | "NOT_FOUND";
}

export class FriendshipsRepository {
  async listFriends(
    userId: string,
    limit: number,
    offset: number
  ): Promise<FriendListItem[]> {
    const result = await runReadQuery(
      `
      MATCH (me:User { id: $userId })-[f:FRIENDS]-(friend:User { status: "ACTIVE" })
      WHERE NOT (me)-[:BLOCKED]->(friend) AND NOT (friend)-[:BLOCKED]->(me)
      OPTIONAL MATCH (me)-[:FRIENDS]-(mutual:User { status: "ACTIVE" })-[:FRIENDS]-(friend)
      WHERE mutual.id <> me.id AND mutual.id <> friend.id
      RETURN friend, f.since AS since, count(DISTINCT mutual) AS mutualFriendCount
      ORDER BY f.since DESC, friend.displayName ASC
      SKIP $offset
      LIMIT $limit
      `,
      {
        userId,
        offset: toNeo4jInt(offset),
        limit: toNeo4jInt(limit),
      }
    );

    return result.records.map((rec) => {
      const props = (rec.get("friend") as { properties: Record<string, unknown> }).properties;
      return {
        id: String(props.id),
        username: String(props.username),
        displayName: String(props.displayName),
        bio: typeof props.bio === "string" ? props.bio : "",
        avatarUrl: typeof props.avatarUrl === "string" ? props.avatarUrl : null,
        interests: Array.isArray(props.interests) ? props.interests.map(String) : [],
        mutualFriendCount: toNumber(rec.get("mutualFriendCount")),
        since: toIsoString(rec.get("since")) ?? new Date().toISOString(),
      };
    });
  }

  async listIncomingRequests(userId: string): Promise<FriendRequestItem[]> {
    const result = await runReadQuery(
      `
      MATCH (me:User { id: $userId })-[:INVOLVED_IN]->(fp:FriendPair { status: "PENDING", addresseeId: $userId })<-[:INVOLVED_IN]-(requester:User { status: "ACTIVE" })
      WHERE NOT (me)-[:BLOCKED]->(requester) AND NOT (requester)-[:BLOCKED]->(me)
      OPTIONAL MATCH (me)-[:FRIENDS]-(mutual:User { status: "ACTIVE" })-[:FRIENDS]-(requester)
      RETURN fp.pairKey AS pairKey,
             fp.updatedAt AS createdAt,
             requester,
             count(DISTINCT mutual) AS mutualFriendCount
      ORDER BY fp.updatedAt DESC
      `,
      { userId }
    );

    return result.records.map((rec) => {
      const props = (rec.get("requester") as { properties: Record<string, unknown> }).properties;
      return {
        pairKey: String(rec.get("pairKey")),
        user: {
          id: String(props.id),
          username: String(props.username),
          displayName: String(props.displayName),
          bio: typeof props.bio === "string" ? props.bio : "",
          avatarUrl: typeof props.avatarUrl === "string" ? props.avatarUrl : null,
        },
        mutualFriendCount: toNumber(rec.get("mutualFriendCount")),
        createdAt: toIsoString(rec.get("createdAt")) ?? new Date().toISOString(),
      };
    });
  }

  async listOutgoingRequests(userId: string): Promise<FriendRequestItem[]> {
    const result = await runReadQuery(
      `
      MATCH (me:User { id: $userId })-[:INVOLVED_IN]->(fp:FriendPair { status: "PENDING", requesterId: $userId })<-[:INVOLVED_IN]-(target:User { status: "ACTIVE" })
      WHERE NOT (me)-[:BLOCKED]->(target) AND NOT (target)-[:BLOCKED]->(me)
      OPTIONAL MATCH (me)-[:FRIENDS]-(mutual:User { status: "ACTIVE" })-[:FRIENDS]-(target)
      RETURN fp.pairKey AS pairKey,
             fp.updatedAt AS createdAt,
             target,
             count(DISTINCT mutual) AS mutualFriendCount
      ORDER BY fp.updatedAt DESC
      `,
      { userId }
    );

    return result.records.map((rec) => {
      const props = (rec.get("target") as { properties: Record<string, unknown> }).properties;
      return {
        pairKey: String(rec.get("pairKey")),
        user: {
          id: String(props.id),
          username: String(props.username),
          displayName: String(props.displayName),
          bio: typeof props.bio === "string" ? props.bio : "",
          avatarUrl: typeof props.avatarUrl === "string" ? props.avatarUrl : null,
        },
        mutualFriendCount: toNumber(rec.get("mutualFriendCount")),
        createdAt: toIsoString(rec.get("createdAt")) ?? new Date().toISOString(),
      };
    });
  }

  async sendFriendRequest(requesterId: string, targetUserId: string): Promise<SendRequestOutcome> {
    const { lowId, highId, pairKey } = buildPairKey(requesterId, targetUserId);

    return withWriteTransaction(async (tx) => {
      const check = await tx.run(
        `
        MATCH (req:User { id: $requesterId })
        OPTIONAL MATCH (tgt:User { id: $targetUserId, status: "ACTIVE" })
        OPTIONAL MATCH (fp:FriendPair { pairKey: $pairKey })
        RETURN tgt IS NOT NULL AS targetExists,
               tgt.displayName AS targetName,
               req.displayName AS requesterName,
               EXISTS { (req)-[:BLOCKED]-(tgt) } AS isBlocked,
               EXISTS { (req)-[:FRIENDS]-(tgt) } AS isFriends,
               fp.status AS pairStatus,
               fp.requesterId AS existingRequesterId
        `,
        { requesterId, targetUserId, pairKey }
      );

      const rec = check.records[0];
      if (!rec?.get("targetExists")) return { outcome: "TARGET_NOT_FOUND" };
      if (rec.get("isBlocked")) return { outcome: "BLOCKED" };
      if (rec.get("isFriends") || rec.get("pairStatus") === "ACCEPTED") {
        return { outcome: "ALREADY_FRIENDS" };
      }
      if (rec.get("pairStatus") === "PENDING") {
        if (rec.get("existingRequesterId") === requesterId) {
          return { outcome: "ALREADY_SENT" };
        }
        return { outcome: "INCOMING_EXISTS" };
      }

      const requesterName = String(rec.get("requesterName") ?? "Người dùng");

      await tx.run(
        `
        MATCH (uLow:User { id: $lowId }), (uHigh:User { id: $highId })
        MATCH (req:User { id: $requesterId }), (tgt:User { id: $targetUserId })
        MERGE (fp:FriendPair { pairKey: $pairKey })
        ON CREATE SET fp.createdAt = datetime()
        SET fp.requesterId = $requesterId,
            fp.addresseeId = $targetUserId,
            fp.status = "PENDING",
            fp.updatedAt = datetime()
        MERGE (uLow)-[:INVOLVED_IN]->(fp)
        MERGE (uHigh)-[:INVOLVED_IN]->(fp)
        CREATE (ev:ActivityEvent {
          id: $eventId,
          eventType: "FRIEND_REQUEST_SENT",
          targetId: $targetUserId,
          createdAt: datetime()
        })
        CREATE (req)-[:PERFORMED]->(ev)
        CREATE (n:Notification {
          id: $notifId,
          type: "FRIEND_REQUEST",
          actorId: $requesterId,
          targetId: $requesterId,
          message: $message,
          isRead: false,
          createdAt: datetime()
        })
        CREATE (tgt)-[:RECEIVES]->(n)
        `,
        {
          lowId,
          highId,
          pairKey,
          requesterId,
          targetUserId,
          eventId: crypto.randomUUID(),
          notifId: crypto.randomUUID(),
          message: `${requesterName} đã gửi cho bạn lời mời kết bạn`,
        }
      );

      return { outcome: "SENT", pairKey };
    });
  }

  async acceptFriendRequest(addresseeId: string, requesterId: string): Promise<ActionOutcome> {
    const { lowId, highId, pairKey } = buildPairKey(addresseeId, requesterId);

    return withWriteTransaction(async (tx) => {
      const result = await tx.run(
        `
        MATCH (fp:FriendPair { pairKey: $pairKey, status: "PENDING", requesterId: $requesterId, addresseeId: $addresseeId })
        MATCH (uLow:User { id: $lowId }), (uHigh:User { id: $highId })
        MATCH (addr:User { id: $addresseeId }), (req:User { id: $requesterId })
        SET fp.status = "ACCEPTED", fp.updatedAt = datetime()
        MERGE (uLow)-[f:FRIENDS]->(uHigh)
        ON CREATE SET f.since = datetime()
        WITH fp, addr, req
        OPTIONAL MATCH (addr)-[d1:DISMISSED_SUGGESTION]->(req)
        DELETE d1
        WITH fp, addr, req
        OPTIONAL MATCH (req)-[d2:DISMISSED_SUGGESTION]->(addr)
        DELETE d2
        CREATE (ev:ActivityEvent {
          id: $eventId,
          eventType: "FRIEND_ACCEPTED",
          targetId: $requesterId,
          createdAt: datetime()
        })
        CREATE (addr)-[:PERFORMED]->(ev)
        CREATE (n:Notification {
          id: $notifId,
          type: "FRIEND_ACCEPTED",
          actorId: $addresseeId,
          targetId: $addresseeId,
          message: addr.displayName + " đã chấp nhận lời mời kết bạn của bạn",
          isRead: false,
          createdAt: datetime()
        })
        CREATE (req)-[:RECEIVES]->(n)
        RETURN fp.pairKey AS pairKey
        `,
        {
          pairKey,
          lowId,
          highId,
          requesterId,
          addresseeId,
          eventId: crypto.randomUUID(),
          notifId: crypto.randomUUID(),
        }
      );

      return result.records.length > 0 ? { outcome: "OK" } : { outcome: "NOT_FOUND" };
    });
  }

  async rejectFriendRequest(addresseeId: string, requesterId: string): Promise<ActionOutcome> {
    const { pairKey } = buildPairKey(addresseeId, requesterId);
    return withWriteTransaction(async (tx) => {
      const result = await tx.run(
        `
        MATCH (fp:FriendPair { pairKey: $pairKey, status: "PENDING", requesterId: $requesterId, addresseeId: $addresseeId })
        SET fp.status = "REJECTED", fp.updatedAt = datetime()
        RETURN fp.pairKey AS pairKey
        `,
        { pairKey, requesterId, addresseeId }
      );
      return result.records.length > 0 ? { outcome: "OK" } : { outcome: "NOT_FOUND" };
    });
  }

  async cancelFriendRequest(requesterId: string, targetUserId: string): Promise<ActionOutcome> {
    const { pairKey } = buildPairKey(requesterId, targetUserId);
    return withWriteTransaction(async (tx) => {
      const result = await tx.run(
        `
        MATCH (fp:FriendPair { pairKey: $pairKey, status: "PENDING", requesterId: $requesterId, addresseeId: $targetUserId })
        SET fp.status = "CANCELLED", fp.updatedAt = datetime()
        RETURN fp.pairKey AS pairKey
        `,
        { pairKey, requesterId, targetUserId }
      );
      return result.records.length > 0 ? { outcome: "OK" } : { outcome: "NOT_FOUND" };
    });
  }

  async unfriend(userId: string, friendId: string): Promise<ActionOutcome> {
    const { pairKey } = buildPairKey(userId, friendId);
    return withWriteTransaction(async (tx) => {
      const result = await tx.run(
        `
        MATCH (u:User { id: $userId })-[f:FRIENDS]-(other:User { id: $friendId })
        DELETE f
        WITH u, other
        OPTIONAL MATCH (fp:FriendPair { pairKey: $pairKey })
        SET fp.status = "CANCELLED", fp.updatedAt = datetime()
        RETURN count(other) AS removed
        `,
        { userId, friendId, pairKey }
      );
      return toNumber(result.records[0]?.get("removed")) > 0
        ? { outcome: "OK" }
        : { outcome: "NOT_FOUND" };
    });
  }
}

export const friendshipsRepository = new FriendshipsRepository();
