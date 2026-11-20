import {
  runReadQuery,
  runWriteQuery,
  toNeo4jInt,
  toNumber,
} from "../../config/neo4j.js";

export type RecommendationSource = "GRAPH_REALTIME" | "HYBRID_ML" | "COLD_START";

export interface FriendSuggestionCandidate {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  interests: string[];
  mutualFriendCount: number;
  mutualFriendNames: string[];
  sharedInterests: string[];
  adamicAdar: number;
  resourceAllocation: number;
  jaccard: number;
  mlScore: number | null;
  finalScore: number;
  source: RecommendationSource;
  reason: string;
}

export class RecommendationsRepository {
  async findGraphCandidates(
    userId: string,
    limit: number
  ): Promise<FriendSuggestionCandidate[]> {
    const result = await runReadQuery(
      `
      MATCH (me:User { id: $userId })
      WITH me, COUNT { (me)-[:FRIENDS]-(:User { status: "ACTIVE" }) } AS myDegree
      MATCH (me)-[:FRIENDS]-(mutual:User { status: "ACTIVE" })-[:FRIENDS]-(cand:User { status: "ACTIVE" })
      WHERE cand.id <> me.id
        AND cand.role <> "ADMIN"
        AND NOT (me)-[:FRIENDS]-(cand)
        AND NOT (me)-[:BLOCKED]-(cand)
        AND NOT (me)-[:DISMISSED_SUGGESTION]->(cand)
        AND NOT EXISTS {
          (me)-[:INVOLVED_IN]->(:FriendPair { status: "PENDING" })<-[:INVOLVED_IN]-(cand)
        }
      WITH me, myDegree, cand, mutual,
           COUNT { (mutual)-[:FRIENDS]-(:User { status: "ACTIVE" }) } AS mutualDeg
      WITH me, myDegree, cand,
           count(DISTINCT mutual) AS mutualCount,
           collect(DISTINCT mutual.displayName)[0..3] AS mutualNames,
           sum(1.0 / log(CASE WHEN mutualDeg < 2 THEN 2.0 ELSE toFloat(mutualDeg) END)) AS adamicAdar,
           sum(1.0 / CASE WHEN mutualDeg < 1 THEN 1.0 ELSE toFloat(mutualDeg) END) AS resourceAllocation
      WITH me, myDegree, cand, mutualCount, mutualNames, adamicAdar, resourceAllocation,
           COUNT { (cand)-[:FRIENDS]-(:User { status: "ACTIVE" }) } AS candDegree,
           [tag IN coalesce(cand.interests, []) WHERE tag IN coalesce(me.interests, [])] AS sharedInterests
      OPTIONAL MATCH (me)-[ml:ML_RECOMMENDED]->(cand)
      WITH cand, mutualCount, mutualNames, sharedInterests, adamicAdar, resourceAllocation,
           CASE
             WHEN (myDegree + candDegree - mutualCount) > 0
             THEN toFloat(mutualCount) / toFloat(myDegree + candDegree - mutualCount)
             ELSE 0.0
           END AS jaccard,
           ml.score AS mlScore
      WITH cand, mutualCount, mutualNames, sharedInterests, adamicAdar, resourceAllocation, jaccard, mlScore,
           (adamicAdar / (1.0 + adamicAdar)) * 0.65 + jaccard * 0.25 + (CASE WHEN size(sharedInterests) > 0 THEN 0.10 ELSE 0.0 END) AS graphScore
      WITH cand, mutualCount, mutualNames, sharedInterests, adamicAdar, resourceAllocation, jaccard, mlScore,
           CASE
             WHEN mlScore IS NOT NULL THEN 0.55 * toFloat(mlScore) + 0.45 * graphScore
             ELSE graphScore
           END AS finalScore
      RETURN cand,
             mutualCount,
             mutualNames,
             sharedInterests,
             adamicAdar,
             resourceAllocation,
             jaccard,
             mlScore,
             finalScore
      ORDER BY finalScore DESC, mutualCount DESC, cand.displayName ASC
      LIMIT $limit
      `,
      { userId, limit: toNeo4jInt(limit) }
    );

    return result.records.map((rec) => {
      const props = (rec.get("cand") as { properties: Record<string, unknown> }).properties;
      const mutualFriendCount = toNumber(rec.get("mutualCount"));
      const mutualFriendNames = (rec.get("mutualNames") as string[] | null) ?? [];
      const sharedInterests = (rec.get("sharedInterests") as string[] | null) ?? [];
      const adamicAdar = Number(toNumber(rec.get("adamicAdar")).toFixed(4));
      const resourceAllocation = Number(toNumber(rec.get("resourceAllocation")).toFixed(4));
      const jaccard = Number(toNumber(rec.get("jaccard")).toFixed(4));
      const rawMlScore = rec.get("mlScore");
      const mlScore = rawMlScore != null ? Number(toNumber(rawMlScore).toFixed(4)) : null;
      const finalScore = Number(toNumber(rec.get("finalScore")).toFixed(4));

      const namesPreview =
        mutualFriendNames.length > 0 ? `: ${mutualFriendNames.join(", ")}` : "";
      const source: RecommendationSource = mlScore !== null ? "HYBRID_ML" : "GRAPH_REALTIME";
      const reason =
        mlScore !== null
          ? `Có ${mutualFriendCount} bạn chung${namesPreview} • Điểm mô hình ML ${(mlScore * 100).toFixed(0)}%`
          : `Có ${mutualFriendCount} bạn chung${namesPreview} (Adamic-Adar: ${adamicAdar.toFixed(2)})`;

      return {
        id: String(props.id),
        username: String(props.username),
        displayName: String(props.displayName),
        bio: typeof props.bio === "string" ? props.bio : "",
        avatarUrl: typeof props.avatarUrl === "string" ? props.avatarUrl : null,
        interests: Array.isArray(props.interests) ? props.interests.map(String) : [],
        mutualFriendCount,
        mutualFriendNames,
        sharedInterests,
        adamicAdar,
        resourceAllocation,
        jaccard,
        mlScore,
        finalScore,
        source,
        reason,
      };
    });
  }

  async findColdStartCandidates(
    userId: string,
    excludeIds: string[],
    limit: number
  ): Promise<FriendSuggestionCandidate[]> {
    if (limit <= 0) return [];

    const result = await runReadQuery(
      `
      MATCH (me:User { id: $userId })
      MATCH (cand:User { status: "ACTIVE" })
      WHERE cand.id <> me.id
        AND cand.role <> "ADMIN"
        AND NOT cand.id IN $excludeIds
        AND NOT (me)-[:FRIENDS]-(cand)
        AND NOT (me)-[:BLOCKED]-(cand)
        AND NOT (me)-[:DISMISSED_SUGGESTION]->(cand)
        AND NOT EXISTS {
          (me)-[:INVOLVED_IN]->(:FriendPair { status: "PENDING" })<-[:INVOLVED_IN]-(cand)
        }
      WITH me, cand,
           [tag IN coalesce(cand.interests, []) WHERE tag IN coalesce(me.interests, [])] AS sharedInterests,
           COUNT { (cand)-[:FRIENDS]-(:User { status: "ACTIVE" }) } AS degree
      OPTIONAL MATCH (me)-[ml:ML_RECOMMENDED]->(cand)
      WITH cand, sharedInterests, degree, ml.score AS mlScore,
           (toFloat(size(sharedInterests)) * 0.2 + (toFloat(degree) / (5.0 + toFloat(degree))) * 0.4) AS coldScore
      RETURN cand, sharedInterests, degree, mlScore,
             CASE WHEN mlScore IS NOT NULL THEN toFloat(mlScore) ELSE coldScore END AS finalScore
      ORDER BY size(sharedInterests) DESC, finalScore DESC, degree DESC, cand.displayName ASC
      LIMIT $limit
      `,
      { userId, excludeIds, limit: toNeo4jInt(limit) }
    );

    return result.records.map((rec) => {
      const props = (rec.get("cand") as { properties: Record<string, unknown> }).properties;
      const sharedInterests = (rec.get("sharedInterests") as string[] | null) ?? [];
      const degree = toNumber(rec.get("degree"));
      const rawMlScore = rec.get("mlScore");
      const mlScore = rawMlScore != null ? Number(toNumber(rawMlScore).toFixed(4)) : null;
      const finalScore = Number(toNumber(rec.get("finalScore")).toFixed(4));

      const reason =
        sharedInterests.length > 0
          ? `Cùng sở thích: ${sharedInterests.slice(0, 3).join(", ")}`
          : `Thành viên tích cực trong cộng đồng (${degree} bạn bè)`;

      return {
        id: String(props.id),
        username: String(props.username),
        displayName: String(props.displayName),
        bio: typeof props.bio === "string" ? props.bio : "",
        avatarUrl: typeof props.avatarUrl === "string" ? props.avatarUrl : null,
        interests: Array.isArray(props.interests) ? props.interests.map(String) : [],
        mutualFriendCount: 0,
        mutualFriendNames: [],
        sharedInterests,
        adamicAdar: 0,
        resourceAllocation: 0,
        jaccard: 0,
        mlScore,
        finalScore,
        source: mlScore !== null ? "HYBRID_ML" : "COLD_START",
        reason,
      };
    });
  }

  async dismissSuggestion(userId: string, targetUserId: string): Promise<boolean> {
    const result = await runWriteQuery(
      `
      MATCH (me:User { id: $userId }), (target:User { id: $targetUserId })
      MERGE (me)-[d:DISMISSED_SUGGESTION]->(target)
      SET d.createdAt = datetime()
      RETURN target.id AS id
      `,
      { userId, targetUserId }
    );
    return result.records.length > 0;
  }

  async undoDismissSuggestion(userId: string, targetUserId: string): Promise<boolean> {
    const result = await runWriteQuery(
      `
      MATCH (me:User { id: $userId })-[d:DISMISSED_SUGGESTION]->(target:User { id: $targetUserId })
      DELETE d
      RETURN count(d) AS removed
      `,
      { userId, targetUserId }
    );
    return toNumber(result.records[0]?.get("removed")) > 0;
  }
}

export const recommendationsRepository = new RecommendationsRepository();
