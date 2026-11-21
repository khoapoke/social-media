const ACCESS_TOKEN_KEY = "weylume_access_token";
const REFRESH_TOKEN_KEY = "weylume_refresh_token";

export interface StoredTokens {
  accessToken: string | null;
  refreshToken: string | null;
}

/** Nơi duy nhất đọc/ghi token trong localStorage */
export const tokenStorage = {
  get(): StoredTokens {
    return {
      accessToken: localStorage.getItem(ACCESS_TOKEN_KEY),
      refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY),
    };
  },

  set(accessToken: string | null, refreshToken: string | null): void {
    if (accessToken) localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    else localStorage.removeItem(ACCESS_TOKEN_KEY);

    if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    else localStorage.removeItem(REFRESH_TOKEN_KEY);
  },

  clear(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  },

  hasAny(): boolean {
    const { accessToken, refreshToken } = tokenStorage.get();
    return Boolean(accessToken || refreshToken);
  },
};
