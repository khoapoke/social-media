import { http, request } from "@/shared/api";
import type {
  FriendItem,
  FriendRequestItem,
  FriendSuggestionCandidate,
  RecommendationMeta,
  UserSearchItem,
} from "./types";

/** Hợp đồng API: be_docs/api/01-auth-and-users.md & 02-friendships-and-recommendations.md */
export const friendsApi = {
  getSuggestions: (limit = 12) =>
    request<FriendSuggestionCandidate[], RecommendationMeta>("/recommendations/friends", {
      query: { limit },
    }),

  dismissSuggestion: (targetUserId: string) =>
    http.post(`/recommendations/friends/${targetUserId}/dismiss`),

  listFriends: (limit = 30) => http.get<FriendItem[]>("/friendships", { query: { limit } }),

  listIncomingRequests: () => http.get<FriendRequestItem[]>("/friendships/requests/incoming"),

  listOutgoingRequests: () => http.get<FriendRequestItem[]>("/friendships/requests/outgoing"),

  sendRequest: (targetUserId: string) => http.post(`/friendships/requests/${targetUserId}`),

  acceptRequest: (requesterId: string) => http.post(`/friendships/requests/${requesterId}/accept`),

  rejectRequest: (requesterId: string) => http.post(`/friendships/requests/${requesterId}/reject`),

  cancelRequest: (targetUserId: string) => http.delete(`/friendships/requests/${targetUserId}`),

  unfriend: (friendId: string) => http.delete(`/friendships/${friendId}`),

  searchUsers: (q: string) => http.get<UserSearchItem[]>("/users", { query: { q } }),
};
