export type TopicStatus = "TO_LEARN" | "LEARNING" | "LEARNED";

export type ReferenceType = "DOC" | "VIDEO" | "BOOK" | "COURSE" | "OTHER";

export interface BreadcrumbItem {
  id: string;
  title: string;
}

export interface TopicSummary {
  id: string;
  parent_id: string | null;
  title: string;
  description: string;
  status: TopicStatus;
  position: number;
  children_count: number;
  references_count: number;
  has_cheat_sheet: boolean;
  total_leaves: number;
  learned_leaves: number;
  learning_leaves: number;
  progress_pct: number;
  created_at: string;
  updated_at: string;
}

export interface TopicTreeNode extends TopicSummary {
  children: TopicTreeNode[];
}

export interface KanbanCard extends TopicSummary {
  breadcrumb: BreadcrumbItem[];
}

export interface TopicReference {
  id: string;
  topic_id: string;
  title: string;
  url: string;
  ref_type: ReferenceType;
  created_at: string;
}

export interface TopicDetail extends TopicSummary {
  cheat_sheet: string;
  breadcrumb: BreadcrumbItem[];
  children: TopicSummary[];
  references: TopicReference[];
  descendants_count: number;
}
