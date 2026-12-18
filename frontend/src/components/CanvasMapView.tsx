import { BookOpen, ChevronRight, FileText, Plus } from "lucide-react";
import type { TopicStatus, TopicTreeNode } from "../types";

interface CanvasMapViewProps {
  roots: TopicTreeNode[];
  onOpenDetail: (topicId: string) => void;
  onAddSubtopic: (parentId: string, parentTitle: string) => void;
  onAddRootTopic: () => void;
  onStatusChange: (topicId: string, status: TopicStatus) => void;
}

const STATUS_BADGE: Record<TopicStatus, { label: string; cls: string }> = {
  TO_LEARN: {
    label: "Por aprender",
    cls: "bg-slate-500/15 text-slate-500 dark:text-slate-300",
  },
  LEARNING: {
    label: "Aprendiendo",
    cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  },
  LEARNED: {
    label: "Aprendido",
    cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
};

function CanvasNodeBranch({
  node,
  onOpenDetail,
  onAddSubtopic,
  onStatusChange,
}: {
  node: TopicTreeNode;
  onOpenDetail: (topicId: string) => void;
  onAddSubtopic: (parentId: string, parentTitle: string) => void;
  onStatusChange: (topicId: string, status: TopicStatus) => void;
}) {
  const hasChildren = node.children.length > 0;
  const badge = STATUS_BADGE[node.status];
  const nextStatus: TopicStatus =
    node.status === "TO_LEARN"
      ? "LEARNING"
      : node.status === "LEARNING"
        ? "LEARNED"
        : "TO_LEARN";

  return (
    <div className="flex items-start gap-6">
      <div
        onClick={() => onOpenDetail(node.id)}
        className="group relative w-64 shrink-0 cursor-pointer rounded-2xl border border-main surface-card p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-500/60 hover:shadow-md"
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold leading-snug text-main group-hover:text-indigo-500">
            {node.title}
          </h3>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddSubtopic(node.id, node.title);
            }}
            title={`Subdividir ${node.title}`}
            aria-label={`Subdividir ${node.title}`}
            className="shrink-0 rounded-lg border border-main surface-elevated p-1 text-muted-main transition hover:border-indigo-500/40 hover:text-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {node.description && (
          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-main">
            {node.description}
          </p>
        )}

        {hasChildren ? (
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[10px] font-medium text-muted-main">
              <span>Progreso de rama</span>
              <span className="font-semibold tabular-nums text-main">
                {node.learned_leaves}/{node.total_leaves} ({node.progress_pct}%)
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-500/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all"
                style={{ width: `${node.progress_pct}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStatusChange(node.id, nextStatus);
              }}
              title="Clic para cambiar estado"
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition hover:opacity-80 ${badge.cls}`}
            >
              {badge.label}
            </button>

            <div className="flex items-center gap-2 text-[11px] text-muted-main">
              {node.references_count > 0 && (
                <span className="inline-flex items-center gap-0.5">
                  <BookOpen className="h-3 w-3" />
                  {node.references_count}
                </span>
              )}
              {node.has_cheat_sheet && (
                <span className="inline-flex items-center gap-0.5 text-indigo-500">
                  <FileText className="h-3 w-3" />
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {hasChildren && (
        <div className="relative flex flex-col gap-3 border-l-2 border-indigo-500/25 pl-6">
          {node.children.map((child) => (
            <div key={child.id} className="relative flex items-start">
              <span className="absolute -left-6 top-5 flex items-center text-indigo-500/50">
                <span className="h-0.5 w-4 bg-indigo-500/30" />
                <ChevronRight className="-ml-1 h-3 w-3" />
              </span>
              <CanvasNodeBranch
                node={child}
                onOpenDetail={onOpenDetail}
                onAddSubtopic={onAddSubtopic}
                onStatusChange={onStatusChange}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CanvasMapView({
  roots,
  onOpenDetail,
  onAddSubtopic,
  onAddRootTopic,
  onStatusChange,
}: CanvasMapViewProps) {
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-main">Mapa visual del temario (Canvas)</h2>
          <p className="text-xs text-muted-main">
            Explora la profundidad de cada rama, subdivide con <strong>+</strong> o haz clic en un nodo para editar referencias y chuleta.
          </p>
        </div>
      </div>

      <div className="scroller dot-grid-bg flex-1 overflow-auto rounded-2xl border border-main p-6">
        {roots.length === 0 ? (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm font-medium text-main">Tu lienzo está vacío</p>
            <p className="max-w-sm text-xs text-muted-main">
              Crea un tema general como AWS, Ingeniería de Datos o Inglés C1 y divídelo hasta dominarlo.
            </p>
            <button
              type="button"
              onClick={onAddRootTopic}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Crear primer tema
            </button>
          </div>
        ) : (
          <div className="inline-flex min-w-full flex-col gap-8">
            {roots.map((root) => (
              <div
                key={root.id}
                className="rounded-2xl border border-main/70 surface-canvas/60 p-5 backdrop-blur-xs"
              >
                <CanvasNodeBranch
                  node={root}
                  onOpenDetail={onOpenDetail}
                  onAddSubtopic={onAddSubtopic}
                  onStatusChange={onStatusChange}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
