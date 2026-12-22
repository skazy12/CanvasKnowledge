import type {
  KanbanCard,
  ReferenceType,
  TopicDetail,
  TopicReference,
  TopicStatus,
  TopicTreeNode,
} from "./types";

const BASE_URL = "/api/v1";
const TOKEN_STORAGE_KEY = "canvas_api_token";

export class AuthRequiredError extends Error {
  constructor(message = "Se requiere token de acceso") {
    super(message);
    this.name = "AuthRequiredError";
  }
}

export function getStoredApiToken(): string {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function setStoredApiToken(token: string): void {
  try {
    const trimmed = token.trim();
    if (trimmed) {
      localStorage.setItem(TOKEN_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredApiToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    let detail = `Error HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) {
        detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // ignore non-JSON body
    }
    if (res.status === 401) {
      throw new AuthRequiredError(detail);
    }
    throw new Error(detail);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const api = {
  getAuthStatus(): Promise<{ auth_required: boolean }> {
    return request<{ auth_required: boolean }>("/auth/status");
  },

  async verifyToken(token: string): Promise<boolean> {
    await request<{ ok: boolean }>("/auth/verify", {
      method: "POST",
      headers: { Authorization: `Bearer ${token.trim()}` },
    });
    return true;
  },

  getTree(rootId?: string | null): Promise<TopicTreeNode[]> {
    const params = rootId ? `?root_id=${encodeURIComponent(rootId)}` : "";
    return request<TopicTreeNode[]>(`/topics/tree${params}`);
  },

  getStudyToday(): Promise<KanbanCard[]> {
    return request<KanbanCard[]>("/study/today");
  },

  getKanban(opts: {
    rootId?: string | null;
    leavesOnly: boolean;
    query?: string;
  }): Promise<KanbanCard[]> {
    const search = new URLSearchParams();
    if (opts.rootId) search.set("root_id", opts.rootId);
    search.set("leaves_only", String(opts.leavesOnly));
    if (opts.query?.trim()) search.set("q", opts.query.trim());
    return request<KanbanCard[]>(`/kanban?${search.toString()}`);
  },

  getTopic(topicId: string): Promise<TopicDetail> {
    return request<TopicDetail>(`/topics/${encodeURIComponent(topicId)}`);
  },

  createTopic(payload: {
    parent_id: string | null;
    title: string;
    description: string;
    status: TopicStatus;
    cheat_sheet?: string;
    is_daily_focus?: boolean;
  }): Promise<TopicDetail> {
    return request<TopicDetail>("/topics", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateTopic(
    topicId: string,
    payload: {
      parent_id?: string | null;
      update_parent?: boolean;
      title?: string;
      description?: string;
      status?: TopicStatus;
      cheat_sheet?: string;
      is_daily_focus?: boolean;
    }
  ): Promise<TopicDetail> {
    return request<TopicDetail>(`/topics/${encodeURIComponent(topicId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  studyCheckin(
    topicId: string,
    payload: { mark_learning?: boolean; keep_daily_focus?: boolean } = {}
  ): Promise<TopicDetail> {
    return request<TopicDetail>(`/topics/${encodeURIComponent(topicId)}/study-checkin`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  deleteTopic(topicId: string): Promise<void> {
    return request<void>(`/topics/${encodeURIComponent(topicId)}`, {
      method: "DELETE",
    });
  },

  addReference(
    topicId: string,
    payload: { title: string; url: string; ref_type: ReferenceType; note?: string }
  ): Promise<TopicReference> {
    return request<TopicReference>(`/topics/${encodeURIComponent(topicId)}/references`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateReference(
    refId: string,
    payload: {
      title?: string;
      url?: string;
      ref_type?: ReferenceType;
      note?: string;
      is_completed?: boolean;
    }
  ): Promise<TopicReference> {
    return request<TopicReference>(`/references/${encodeURIComponent(refId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteReference(refId: string): Promise<void> {
    return request<void>(`/references/${encodeURIComponent(refId)}`, {
      method: "DELETE",
    });
  },

  seedSample(): Promise<{ inserted_topics: number }> {
    return request<{ inserted_topics: number }>("/seed", { method: "POST" });
  },

  exportAll(): Promise<unknown> {
    return request<unknown>("/export");
  },
};
