import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FolderTree,
  Layers3,
  Plus,
} from "lucide-react";
import type { TopicTreeNode } from "../types";

interface TreeSidebarProps {
  roots: TopicTreeNode[];
  selectedRootId: string | null;
  onSelectRoot: (id: string | null) => void;
  onAddSubtopic: (parentId: string, parentTitle: string) => void;
  onAddRootTopic: () => void;
  onOpenDetail: (topicId: string) => void;
}

function StatusDot({ node }: { node: TopicTreeNode }) {
  if (node.children_count > 0) {
    const color =
      node.progress_pct === 100
        ? "text-emerald-500"
        : node.progress_pct > 0
          ? "text-amber-500"
          : "text-muted-main";
    return (
      <span className={`text-[10px] font-semibold tabular-nums ${color}`}>
        {node.progress_pct}%
      </span>
    );
  }

  const dotClass =
    node.status === "LEARNED"
      ? "bg-emerald-500"
      : node.status === "LEARNING"
        ? "bg-amber-500"
        : "bg-slate-400";

  return <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />;
}

function TreeItem({
  node,
  depth,
  selectedRootId,
  onSelectRoot,
  onAddSubtopic,
  onOpenDetail,
}: {
  node: TopicTreeNode;
  depth: number;
  selectedRootId: string | null;
  onSelectRoot: (id: string | null) => void;
  onAddSubtopic: (parentId: string, parentTitle: string) => void;
  onOpenDetail: (topicId: string) => void;
}) {
  const [expanded, setExpanded] = useState(depth < 2);
  const hasChildren = node.children.length > 0;
  const isSelected = selectedRootId === node.id;

  return (
    <li>
      <div
        className={`group flex items-center gap-1 rounded-xl px-2 py-1.5 text-xs transition ${
          isSelected
            ? "bg-indigo-500/15 font-semibold text-indigo-500"
            : "text-main hover:bg-slate-500/10"
        }`}
      >
        <button
          type="button"
          onClick={() => hasChildren && setExpanded((prev) => !prev)}
          aria-label={expanded ? "Contraer subtemas" : "Expandir subtemas"}
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-main transition hover:text-main ${
            hasChildren ? "visible" : "invisible"
          }`}
        >
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectRoot(node.id)}
          onDoubleClick={() => onOpenDetail(node.id)}
          className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
          title={`${node.title} (${node.learned_leaves}/${node.total_leaves} dominados)`}
        >
          <span className="truncate">{node.title}</span>
          <StatusDot node={node} />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAddSubtopic(node.id, node.title);
          }}
          title={`Agregar subtema dentro de ${node.title}`}
          aria-label={`Agregar subtema dentro de ${node.title}`}
          className="rounded-md p-1 text-muted-main opacity-0 transition hover:bg-indigo-500/15 hover:text-indigo-500 group-hover:opacity-100 focus:opacity-100"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {hasChildren && expanded && (
        <ul className="ml-3.5 mt-0.5 space-y-0.5 border-l border-main pl-2">
          {node.children.map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedRootId={selectedRootId}
              onSelectRoot={onSelectRoot}
              onAddSubtopic={onAddSubtopic}
              onOpenDetail={onOpenDetail}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function TreeSidebar({
  roots,
  selectedRootId,
  onSelectRoot,
  onAddSubtopic,
  onAddRootTopic,
  onOpenDetail,
}: TreeSidebarProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-main px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-main">
          <FolderTree className="h-3.5 w-3.5 text-indigo-500" />
          <span>Temario</span>
        </div>
        <button
          type="button"
          onClick={onAddRootTopic}
          title="Nuevo tema raíz"
          aria-label="Nuevo tema raíz"
          className="rounded-lg p-1 text-muted-main transition hover:bg-indigo-500/15 hover:text-indigo-500"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div className="scroller flex-1 overflow-y-auto p-3">
        <button
          type="button"
          onClick={() => onSelectRoot(null)}
          className={`mb-2 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition ${
            selectedRootId === null
              ? "bg-indigo-500/15 font-semibold text-indigo-500"
              : "text-main hover:bg-slate-500/10"
          }`}
        >
          <Layers3 className="h-3.5 w-3.5" />
          <span>Todo el temario</span>
        </button>

        {roots.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-main p-4 text-center text-xs text-muted-main">
            Aún no tienes temas. Crea uno con el botón <strong>+</strong>.
          </div>
        ) : (
          <ul className="space-y-1">
            {roots.map((root) => (
              <TreeItem
                key={root.id}
                node={root}
                depth={0}
                selectedRootId={selectedRootId}
                onSelectRoot={onSelectRoot}
                onAddSubtopic={onAddSubtopic}
                onOpenDetail={onOpenDetail}
              />
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-main px-4 py-2.5 text-[11px] text-muted-main">
        Tip: pasa el cursor sobre cualquier tema y pulsa <strong>+</strong> para subdividirlo sin límite.
      </div>
    </div>
  );
}
