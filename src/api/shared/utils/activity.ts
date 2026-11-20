export type ActivityEventType =
  | "FRIEND_REQUEST_SENT"
  | "FRIEND_ACCEPTED"
  | "POST_CREATED"
  | "COMMENT_CREATED"
  | "POST_LIKED";

export type NotificationType =
  | "FRIEND_REQUEST"
  | "FRIEND_ACCEPTED"
  | "POST_LIKED"
  | "POST_COMMENTED"
  | "COMMENT_LIKED";

export function buildPairKey(userA: string, userB: string): {
  lowId: string;
  highId: string;
  pairKey: string;
} {
  const [lowId, highId] = userA < userB ? [userA, userB] : [userB, userA];
  return {
    lowId,
    highId,
    pairKey: `${lowId}#${highId}`,
  };
}

export function extractHashtags(content: string, extraTags: string[] = []): string[] {
  const found = new Set<string>();
  const regex = /#([\p{L}\p{N}_]{2,32})/gu;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(content)) !== null) {
    if (match[1]) {
      found.add(match[1].toLowerCase());
    }
  }

  for (const tag of extraTags) {
    const cleaned = tag.replace(/^#/, "").trim().toLowerCase();
    if (/^[\p{L}\p{N}_]{2,32}$/u.test(cleaned)) {
      found.add(cleaned);
    }
  }

  return Array.from(found).slice(0, 10);
}
