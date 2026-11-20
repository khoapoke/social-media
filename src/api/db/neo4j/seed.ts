import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { closeNeo4jDriver, runWriteQuery, verifyNeo4jConnection } from "../../config/neo4j.js";
import { buildUserSearchText } from "../../shared/utils/normalize.js";
import { hashPassword } from "../../shared/utils/password.js";
import { initializeNeo4jSchema } from "./schema.js";

interface SeedUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  bio: string;
  interests: string[];
  role: "USER" | "ADMIN";
}

const SEED_USERS: SeedUser[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    username: "admin",
    email: env.SEED_ADMIN_EMAIL,
    displayName: "Quản trị viên Weylume",
    bio: "Tài khoản quản trị và giám sát an toàn hệ thống Weylume.",
    interests: ["security", "bigdata", "moderation"],
    role: "ADMIN",
  },
  // Cụm 1: Nhóm Big Data & AI (u02 - u07)
  {
    id: "00000000-0000-4000-8000-000000000002",
    username: "minhan",
    email: "minhan@weylume.local",
    displayName: "Nguyễn Minh An",
    bio: "Sinh viên Khoa học Dữ liệu, đam mê Apache Spark và đồ thị Neo4j.",
    interests: ["bigdata", "neo4j", "pyspark"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    username: "thanhbinh",
    email: "thanhbinh@weylume.local",
    displayName: "Trần Thanh Bình",
    bio: "Backend Developer thích TypeScript và hệ thống phân tán.",
    interests: ["bigdata", "typescript", "backend"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    username: "linhchi",
    email: "linhchi@weylume.local",
    displayName: "Lê Linh Chi",
    bio: "Yêu thích Machine Learning và trực quan hóa dữ liệu.",
    interests: ["ml", "bigdata", "visualization"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000005",
    username: "quangdung",
    email: "quangdung@weylume.local",
    displayName: "Phạm Quang Dũng",
    bio: "Kỹ sư dữ liệu tập trung vào ETL Parquet và Data Lakehouse.",
    interests: ["pyspark", "parquet", "etl"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000006",
    username: "hagiang",
    email: "hagiang@weylume.local",
    displayName: "Hoàng Hà Giang",
    bio: "Nghiên cứu phát hiện bất thường và bảo mật web.",
    interests: ["security", "ml", "anomaly"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000007",
    username: "ducanh",
    email: "ducanh@weylume.local",
    displayName: "Vũ Đức Anh",
    bio: "Thích phân tích đồ thị mạng xã hội và chạy bộ buổi sáng.",
    interests: ["neo4j", "running", "bigdata"],
    role: "USER",
  },
  // Cụm 2: Nhóm Thiết kế & Frontend (u08 - u13)
  {
    id: "00000000-0000-4000-8000-000000000008",
    username: "thao_vy",
    email: "thaovy@weylume.local",
    displayName: "Đặng Thảo Vy",
    bio: "UI/UX Designer thích tối giản và màu pastel.",
    interests: ["design", "react", "photography"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000009",
    username: "khanhhuy",
    email: "khanhhuy@weylume.local",
    displayName: "Bùi Khánh Huy",
    bio: "Frontend Engineer làm việc với React và TypeScript.",
    interests: ["react", "typescript", "design"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000010",
    username: "ngoclan",
    email: "ngoclan@weylume.local",
    displayName: "Đỗ Ngọc Lan",
    bio: "Nhiếp ảnh đường phố và du lịch bụi cuối tuần.",
    interests: ["photography", "travel", "coffee"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000011",
    username: "tuanminh",
    email: "tuanminh@weylume.local",
    displayName: "Hồ Tuấn Minh",
    bio: "Thiết kế giao diện dashboard và biểu đồ tương tác.",
    interests: ["design", "visualization", "react"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000012",
    username: "phuongnhi",
    email: "phuongnhi@weylume.local",
    displayName: "Ngô Phương Nhi",
    bio: "Sưu tầm sách hay và review quán cà phê Sài Gòn.",
    interests: ["books", "coffee", "travel"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000013",
    username: "giabao",
    email: "giabao@weylume.local",
    displayName: "Dương Gia Bảo",
    bio: "Full-stack developer, mê bóng đá và nhạc indie.",
    interests: ["typescript", "football", "music"],
    role: "USER",
  },
  // Cụm 3: Nhóm Thể thao, Âm nhạc & Sinh viên mới (u14 - u18, trong đó u18 chưa có bạn để test Cold-Start)
  {
    id: "00000000-0000-4000-8000-000000000014",
    username: "hoangnam",
    email: "hoangnam@weylume.local",
    displayName: "Lý Hoàng Nam",
    bio: "Chạy marathon và chia sẻ lịch tập hàng tuần.",
    interests: ["running", "football", "health"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000015",
    username: "kimngan",
    email: "kimngan@weylume.local",
    displayName: "Phan Kim Ngân",
    bio: "Chơi guitar acoustic và viết blog công nghệ.",
    interests: ["music", "books", "coffee"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000016",
    username: "quocviet",
    email: "quocviet@weylume.local",
    displayName: "Trịnh Quốc Việt",
    bio: "Kỹ sư DevOps, thích Docker và Linux.",
    interests: ["devops", "docker", "security"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000017",
    username: "myduyen",
    email: "myduyen@weylume.local",
    displayName: "Võ Mỹ Duyên",
    bio: "Nghiên cứu ứng dụng AI trong giáo dục.",
    interests: ["ml", "books", "travel"],
    role: "USER",
  },
  {
    id: "00000000-0000-4000-8000-000000000018",
    username: "newbie_an",
    email: "newbie@weylume.local",
    displayName: "Nguyễn Thành Tân",
    bio: "Thành viên mới gia nhập Weylume (dùng kiểm thử Cold-Start gợi ý bạn bè).",
    interests: ["bigdata", "neo4j", "music"],
    role: "USER",
  },
];

// 24 cặp bạn bè tạo cấu trúc 3 cụm cộng đồng + vài cầu nối liên cộng đồng
const SEED_FRIENDSHIPS: Array<[string, string]> = [
  ["minhan", "thanhbinh"],
  ["minhan", "linhchi"],
  ["minhan", "quangdung"],
  ["thanhbinh", "linhchi"],
  ["thanhbinh", "hagiang"],
  ["linhchi", "quangdung"],
  ["linhchi", "ducanh"],
  ["quangdung", "hagiang"],
  ["quangdung", "ducanh"],
  ["hagiang", "ducanh"],
  // Cụm 2
  ["thao_vy", "khanhhuy"],
  ["thao_vy", "ngoclan"],
  ["thao_vy", "tuanminh"],
  ["khanhhuy", "tuanminh"],
  ["khanhhuy", "giabao"],
  ["ngoclan", "phuongnhi"],
  ["tuanminh", "phuongnhi"],
  ["phuongnhi", "giabao"],
  // Cụm 3
  ["hoangnam", "kimngan"],
  ["hoangnam", "quocviet"],
  ["kimngan", "myduyen"],
  ["quocviet", "myduyen"],
  // Cầu nối liên cụm
  ["thanhbinh", "khanhhuy"],
  ["ducanh", "hoangnam"],
];

const SEED_POSTS: Array<{
  id: string;
  authorUsername: string;
  content: string;
  visibility: "PUBLIC" | "FRIENDS_ONLY";
  hashtags: string[];
}> = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    authorUsername: "minhan",
    content: "Vừa dựng xong cơ sở dữ liệu đồ thị Neo4j cho đồ án Big Data! Truy vấn bạn của bạn bậc 2 nhanh vượt trội so với JOIN bảng quan hệ. #neo4j #bigdata",
    visibility: "PUBLIC",
    hashtags: ["neo4j", "bigdata"],
  },
  {
    id: "10000000-0000-4000-8000-000000000002",
    authorUsername: "linhchi",
    content: "Thử nghiệm mô hình Logistic Regression với 6 đặc trưng đồ thị: Common Neighbors, Jaccard, Adamic-Adar, Resource Allocation, tổng bậc và tích bậc. #ml #bigdata",
    visibility: "PUBLIC",
    hashtags: ["ml", "bigdata"],
  },
  {
    id: "10000000-0000-4000-8000-000000000003",
    authorUsername: "quangdung",
    content: "Kiến trúc Medallion (Bronze -> Silver + Quarantine -> Gold Parquet) trên PySpark giúp kiểm soát dữ liệu lỗi cực kỳ sạch sẽ. #pyspark #parquet",
    visibility: "PUBLIC",
    hashtags: ["pyspark", "parquet"],
  },
  {
    id: "10000000-0000-4000-8000-000000000004",
    authorUsername: "hagiang",
    content: "Đang kiểm thử Isolation Forest trên cửa sổ trượt 1h/24h để phát hiện hành vi brute-force và spam kết bạn. #security #anomaly",
    visibility: "PUBLIC",
    hashtags: ["security", "anomaly"],
  },
  {
    id: "10000000-0000-4000-8000-000000000005",
    authorUsername: "thao_vy",
    content: "Hoàn thiện wireframe Dashboard quản trị tài khoản bất thường cho Weylume. Ai muốn xem bản preview nhắn mình nhé! #design #uiux",
    visibility: "PUBLIC",
    hashtags: ["design", "uiux"],
  },
  {
    id: "10000000-0000-4000-8000-000000000006",
    authorUsername: "hoangnam",
    content: "Sáng nay chạy đủ 10km quanh công viên, năng lượng tràn đầy cho tuần mới! #running #health",
    visibility: "FRIENDS_ONLY",
    hashtags: ["running", "health"],
  },
];

async function seed(): Promise<void> {
  console.log("[Seed] Connecting to Neo4j...");
  await verifyNeo4jConnection();
  await initializeNeo4jSchema();

  const defaultUserPassHash = await hashPassword("User@123456");
  const adminPassHash = await hashPassword(env.SEED_ADMIN_PASSWORD);

  console.log(`[Seed] Upserting ${SEED_USERS.length} users...`);
  for (const user of SEED_USERS) {
    await runWriteQuery(
      `
      MERGE (u:User { username: $username })
      ON CREATE SET
        u.id = $id,
        u.email = toLower($email),
        u.passwordHash = $passwordHash,
        u.displayName = $displayName,
        u.searchNormalized = $searchNormalized,
        u.bio = $bio,
        u.avatarUrl = null,
        u.interests = $interests,
        u.role = $role,
        u.status = "ACTIVE",
        u.suspendedUntil = null,
        u.mlAnomalyScore = null,
        u.mlAnomalyFlag = null,
        u.mlScoredAt = null,
        u.createdAt = datetime(),
        u.updatedAt = datetime()
      ON MATCH SET
        u.displayName = $displayName,
        u.searchNormalized = $searchNormalized,
        u.bio = $bio,
        u.interests = $interests,
        u.role = $role
      `,
      {
        id: user.id,
        username: user.username,
        email: user.email,
        passwordHash: user.role === "ADMIN" ? adminPassHash : defaultUserPassHash,
        displayName: user.displayName,
        searchNormalized: buildUserSearchText(user.displayName, user.username),
        bio: user.bio,
        interests: user.interests,
        role: user.role,
      }
    );
  }

  console.log(`[Seed] Upserting ${SEED_FRIENDSHIPS.length} friendships...`);
  for (const [u1, u2] of SEED_FRIENDSHIPS) {
    await runWriteQuery(
      `
      MATCH (a:User { username: $u1 }), (b:User { username: $u2 })
      WITH a, b,
           CASE WHEN a.id < b.id THEN a ELSE b END AS uLow,
           CASE WHEN a.id < b.id THEN b ELSE a END AS uHigh
      WITH a, b, uLow, uHigh, uLow.id + "#" + uHigh.id AS pairKey
      MERGE (fp:FriendPair { pairKey: pairKey })
      ON CREATE SET
        fp.requesterId = a.id,
        fp.addresseeId = b.id,
        fp.status = "ACCEPTED",
        fp.createdAt = datetime() - duration({ days: 3 }),
        fp.updatedAt = datetime() - duration({ days: 2 })
      MERGE (uLow)-[:INVOLVED_IN]->(fp)
      MERGE (uHigh)-[:INVOLVED_IN]->(fp)
      MERGE (uLow)-[f:FRIENDS]->(uHigh)
      ON CREATE SET f.since = datetime() - duration({ days: 2 })
      `,
      { u1, u2 }
    );
  }

  console.log(`[Seed] Upserting ${SEED_POSTS.length} sample posts...`);
  for (const post of SEED_POSTS) {
    await runWriteQuery(
      `
      MATCH (a:User { username: $authorUsername })
      MERGE (p:Post { id: $id })
      ON CREATE SET
        p.content = $content,
        p.mediaUrls = [],
        p.visibility = $visibility,
        p.status = "ACTIVE",
        p.likeCount = 0,
        p.commentCount = 0,
        p.createdAt = datetime() - duration({ hours: 6 }),
        p.updatedAt = datetime() - duration({ hours: 6 })
      MERGE (a)-[:AUTHORED]->(p)
      WITH p
      UNWIND $hashtags AS tag
      MERGE (h:Hashtag { name: toLower(tag) })
      MERGE (p)-[:TAGGED_WITH]->(h)
      `,
      {
        id: post.id,
        authorUsername: post.authorUsername,
        content: post.content,
        visibility: post.visibility,
        hashtags: post.hashtags,
      }
    );
  }

  // Tạo sẵn vài sự kiện mẫu để kiểm tra Security Log
  await runWriteQuery(
    `
    MATCH (u:User { username: "minhan" })
    WHERE NOT (u)-[:LOGGED_AUTH]->(:AuthEvent)
    CREATE (e:AuthEvent {
      id: $eventId,
      eventType: "LOGIN_SUCCESS",
      ipAddress: "127.0.0.1",
      userAgent: "WeylumeSeed/1.0",
      createdAt: datetime() - duration({ hours: 2 })
    })
    CREATE (u)-[:LOGGED_AUTH]->(e)
    `,
    { eventId: crypto.randomUUID() }
  );

  console.log("[Seed] Done! Sample credentials:");
  console.log(`  - Admin: ${env.SEED_ADMIN_EMAIL} / ${env.SEED_ADMIN_PASSWORD}`);
  console.log("  - User : minhan@weylume.local (or username: minhan) / User@123456");
}

seed()
  .catch((err) => {
    console.error("[Seed] Error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeNeo4jDriver();
  });
