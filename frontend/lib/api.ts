"use client";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new ApiError(res.status, body.error ?? "Request failed");
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  get: <T>(path: string, token?: string) => request<T>(path, { method: "GET" }, token),
  post: <T>(path: string, body: unknown, token?: string) =>
    request<T>(path, { method: "POST", body: JSON.stringify(body) }, token),
  patch: <T>(path: string, body: unknown, token?: string) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body) }, token),
  put: <T>(path: string, body: unknown, token?: string) =>
    request<T>(path, { method: "PUT", body: JSON.stringify(body) }, token),
  delete: <T>(path: string, body?: unknown, token?: string) =>
    request<T>(path, { method: "DELETE", body: body ? JSON.stringify(body) : undefined }, token),
};

// Type-safe API calls
export function createApiClient(token: string) {
  return {
    // Transactions
    getTransactions: (params?: Record<string, string | number>) => {
      const qs = params ? "?" + new URLSearchParams(params as Record<string, string>).toString() : "";
      return api.get<TransactionListResponse>(`/api/v1/transactions${qs}`, token);
    },
    createTransaction: (data: CreateTransactionDto) =>
      api.post<Transaction>("/api/v1/transactions", data, token),
    updateTransaction: (id: string, data: Partial<CreateTransactionDto>) =>
      api.patch<Transaction>(`/api/v1/transactions/${id}`, data, token),
    deleteTransaction: (id: string) =>
      api.delete<void>(`/api/v1/transactions/${id}`, undefined, token),
    bulkDeleteTransactions: (ids: string[]) =>
      api.delete<{ deleted: number }>("/api/v1/transactions", { ids }, token),

    // Analytics
    getSummary: (params?: Record<string, string>) => {
      const qs = params ? "?" + new URLSearchParams(params).toString() : "";
      return api.get<AnalyticsSummary>(`/api/v1/analytics/summary${qs}`, token);
    },
    getByCategory: (params?: Record<string, string>) => {
      const qs = params ? "?" + new URLSearchParams(params).toString() : "";
      return api.get<CategoryBreakdown[]>(`/api/v1/analytics/by-category${qs}`, token);
    },
    getTrend: (params?: Record<string, string>) => {
      const qs = params ? "?" + new URLSearchParams(params).toString() : "";
      return api.get<TrendData>(`/api/v1/analytics/trend${qs}`, token);
    },
    getHeatmap: () => api.get<HeatmapData[]>("/api/v1/analytics/heatmap", token),

    // Categories
    getCategories: () => api.get<CategoryWithStats[]>("/api/v1/categories", token),
    createCategory: (data: CreateCategoryDto) =>
      api.post<Category>("/api/v1/categories", data, token),
    updateCategory: (id: string, data: Partial<CreateCategoryDto>) =>
      api.patch<Category>(`/api/v1/categories/${id}`, data, token),
    deleteCategory: (id: string, reassignTo?: string) =>
      api.delete<void>(`/api/v1/categories/${id}`, reassignTo ? { reassignTo } : undefined, token),

    // Budget Limits
    getBudgetLimits: (month?: string) => {
      const qs = month ? `?month=${month}` : "";
      return api.get<BudgetLimitWithStats[]>(`/api/v1/budget-limits${qs}`, token);
    },
    upsertBudgetLimit: (data: { categoryId: string; month: string; limitAmount: number }) =>
      api.put<BudgetLimit>("/api/v1/budget-limits", data, token),
    deleteBudgetLimit: (id: string) =>
      api.delete<void>(`/api/v1/budget-limits/${id}`, undefined, token),

    // Forecast
    getForecast: () => api.get<ForecastData>("/api/v1/analytics/forecast", token),

    // Company
    getCompany: () => api.get<CompanyWithMembers>("/api/v1/company", token),
    updateCompany: (data: Partial<CompanyUpdateDto>) =>
      api.patch<Company>("/api/v1/company", data, token),
    regenerateInvite: () =>
      api.post<{ inviteCode: string }>("/api/v1/company/regenerate-invite", {}, token),
    updateMemberRole: (userId: string, role: "ADMIN" | "VIEWER") =>
      api.patch<User>(`/api/v1/company/members/${userId}/role`, { role }, token),
    removeMember: (userId: string) =>
      api.delete<void>(`/api/v1/company/members/${userId}`, undefined, token),
  };
}

// Types
export interface Transaction {
  id: string;
  companyId: string;
  createdById?: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  categoryId: string;
  category: Category;
  date: string;
  note?: string;
  source: "BOT" | "WEB";
  createdAt: string;
  updatedAt: string;
}

export interface TransactionListResponse {
  total: number;
  page: number;
  limit: number;
  items: Transaction[];
}

export interface CreateTransactionDto {
  type: "INCOME" | "EXPENSE";
  amount: number;
  categoryId: string;
  date: string;
  note?: string;
  source?: "BOT" | "WEB";
}

export interface Category {
  id: string;
  companyId: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  color: string;
  icon: string;
  isDefault: boolean;
  order: number;
}

export interface CategoryWithStats extends Category {
  transactionCount: number;
  totalAmount: number;
}

export interface CreateCategoryDto {
  name: string;
  type: "INCOME" | "EXPENSE";
  color?: string;
  icon?: string;
}

export interface AnalyticsSummary {
  income: number;
  expense: number;
  net: number;
  transactionCount: number;
  prevIncome: number;
  prevExpense: number;
  prevNet: number;
  incomePct: number | null;
  expensePct: number | null;
  netPct: number | null;
}

export interface CategoryBreakdown {
  categoryId: string;
  category: Category;
  type: "INCOME" | "EXPENSE";
  total: number;
  count: number;
}

export interface TrendData {
  data: { date: string; income: number; expense: number }[];
  granularity: "day" | "month";
}

export interface HeatmapData {
  label: string;
  total: number;
}

export interface BudgetLimit {
  id: string;
  companyId: string;
  categoryId: string;
  month: string;
  limitAmount: number;
}

export interface BudgetLimitWithStats extends BudgetLimit {
  category: Category;
  spent: number;
  pct: number;
}

export interface User {
  id: string;
  companyId: string;
  email: string;
  name: string;
  avatarUrl?: string;
  role: "ADMIN" | "VIEWER";
  createdAt: string;
}

export interface Company {
  id: string;
  name: string;
  timezone: string;
  currency: string;
  logoUrl?: string;
  inviteCode: string;
  createdAt: string;
}

export interface CompanyWithMembers extends Company {
  users: User[];
  telegramUsers: TelegramUser[];
}

export interface TelegramUser {
  id: string;
  firstName: string;
  username?: string;
  language: string;
  createdAt: string;
}

export interface CompanyUpdateDto {
  name: string;
  timezone: string;
  currency: string;
  logoUrl?: string | null;
}

export interface ForecastCategory {
  categoryId: string;
  category: Category;
  type: "INCOME" | "EXPENSE";
  avgMonthly: number;
  trend: "up" | "down" | "stable";
  monthly: number[];
}

export interface ForecastData {
  projectedIncome: number;
  projectedExpense: number;
  projectedNet: number;
  monthsOfData: number;
  categories: ForecastCategory[];
  dailyForecast: { date: string; income: number; expense: number }[];
  actualThisMonth: { date: string; income: number; expense: number }[];
}
