const TOKEN_KEY = 'aeropulse_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export class ApiError extends Error {
  status: number;
  suggestedMode?: 'login' | 'register';
  suggestedProvider?: 'phone' | 'email';

  constructor(
    message: string,
    status: number,
    suggestedMode?: 'login' | 'register',
    suggestedProvider?: 'phone' | 'email'
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.suggestedMode = suggestedMode;
    this.suggestedProvider = suggestedProvider;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data.error || `Request failed (${res.status})`,
      res.status,
      data.suggestedMode,
      data.suggestedProvider
    );
  }
  return data as T;
}

export function formatPKR(amount: number, showDecimals = false): string {
  const val = Number(amount || 0);
  return `${val.toLocaleString('en-PK', {
    minimumFractionDigits: showDecimals || val % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  })} PKR`;
}

export function formatRs(amount: number): string {
  const val = Number(amount || 0);
  return `Rs. ${val.toLocaleString('en-PK', {
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
