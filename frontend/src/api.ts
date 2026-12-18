import type {
  KanbanCard,
  ReferenceType,
  TopicDetail,
  TopicReference,
  TopicStatus,
  TopicTreeNode,
} from "./types";

const BASE_URL = "/api/v1";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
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
    throw new Error(detail);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const api = {
  getTree(rootId?: string | null): Promise<TopicTreeNode[]> {
    const params = rootId ? `?root_id=${encodeURIComponent(rootId)}` : "";
    return request<TopicTreeNode[]>(`/topics/tree${params}`);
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
    }
  ): Promise<TopicDetail> {
    return request<TopicDetail>(`/topics/${encodeURIComponent(topicId)}`, {
      method: "PATCH",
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
    payload: { title: string; url: string; ref_type: ReferenceType }
  ): Promise<TopicReference> {
    return request<TopicReference>(`/topics/${encodeURIComponent(topicId)}/references`, {
      method: "POST",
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
