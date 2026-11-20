import type { AccountStatus, UserRole } from "../../config/jwt.js";

export interface AuthenticatedUser {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  status: AccountStatus;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export {};
