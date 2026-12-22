import { useState, type DragEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  FileText,
  FolderGit2,
  Plus,
} from "lucide-react";
import type { KanbanCard, TopicStatus } from "../types";

interface KanbanBoardProps {
  cards: KanbanCard[];
  leavesOnly: boolean;
  onToggleLeavesOnly: (value: boolean) => void;
  onStatusChange: (topicId: string, status: TopicStatus) => void;
  onOpenDetail: (topicId: string) => void;
  onAddSubtopic: (parentId: string, parentTitle: string) => void;
}

const COLUMNS: {
  status: TopicStatus;
  title: string;
  subtitle: string;
  badgeClass: string;
  dotClass: string;
  prev?: TopicStatus;
  next?: TopicStatus;
}[] = [
  {
    status: "TO_LEARN",
    title: "Por aprender",
    subtitle: "En cola para investigar o estudiar",
    badgeClass: "bg-slate-500/15 text-slate-500 dark:text-slate-300",
    dotClass: "bg-slate-400",
    next: "LEARNING",
  },
  {
    status: "LEARNING",
    title: "Aprendiendo",
    subtitle: "En progreso activo y práctica",
    badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    dotClass: "bg-amber-500",
    prev: "TO_LEARN",
    next: "LEARNED",
  },
  {
    status: "LEARNED",
    title: "Aprendido",
    subtitle: "Dominado y con chuleta lista",
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    dotClass: "bg-emerald-500",
    prev: "LEARNING",
  },
];

export function KanbanBoard({
  cards,
  leavesOnly,
  onToggleLeavesOnly,
  onStatusChange,
  onOpenDetail,
  onAddSubtopic,
}: KanbanBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TopicStatus | null>(null);

  const handleDragStart = (e: DragEvent, cardId: string) => {
    setDraggingId(cardId);
    e.dataTransfer.setData("text/plain", cardId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDrop = (e: DragEvent, targetStatus: TopicStatus) => {
    e.preventDefault();
    const cardId = e.dataTransfer.getData("text/plain") || draggingId;
    setDragOverCol(null);
    setDraggingId(null);
    if (cardId) {
      const card = cards.find((c) => c.id === cardId);
      if (card && card.status !== targetStatus) {
        onStatusChange(cardId, targetStatus);
      }
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-main">Tablero de dominio</h2>
          <p className="text-xs text-muted-main">
            Arrastra tus temas o muévelos con un clic desde las hojas hacia la raíz.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-main surface-card px-3 py-1.5 text-xs font-medium text-main">
          <input
            type="checkbox"
            checked={leavesOnly}
            onChange={(e) => onToggleLeavesOnly(e.target.checked)}
            className="h-3.5 w-3.5 rounded"
          />
          <span>Mostrar solo subtemas finales (hojas)</span>
        </label>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const colCards = cards.filter((c) => c.status === col.status);
          const isOver = dragOverCol === col.status;

          return (
            <section
              key={col.status}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol(col.status);
              }}
              onDragLeave={() => setDragOverCol((prev) => (prev === col.status ? null : prev))}
              onDrop={(e) => handleDrop(e, col.status)}
              aria-label={col.title}
              className={`flex max-h-[460px] min-h-[260px] flex-col rounded-2xl border p-3 transition md:max-h-none md:min-h-0 ${
                isOver
                  ? "border-indigo-500 bg-indigo-500/8"
                  : "border-main surface-elevated/60"
              }`}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${col.dotClass}`} />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-main">
                      {col.title}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${col.badgeClass}`}
                    >
                      {colCards.length}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-main">{col.subtitle}</p>
                </div>
              </div>

              <div className="scroller flex-1 space-y-2.5 overflow-y-auto pr-0.5">
                {colCards.length === 0 ? (
                  <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-main p-4 text-center text-xs text-muted-main">
                    Sin tarjetas en esta columna
                  </div>
                ) : (
                  colCards.map((card) => (
                    <article
                      key={card.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, card.id)}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDragOverCol(null);
                      }}
                      className={`group cursor-pointer rounded-xl border border-main surface-card p-3.5 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-500/50 hover:shadow-md ${
                        draggingId === card.id ? "opacity-50" : ""
                      }`}
                      onClick={() => onOpenDetail(card.id)}
                    >
                      {card.breadcrumb.length > 0 && (
                        <div className="mb-1.5 flex flex-wrap items-center gap-1 text-[10px] font-medium text-muted-main">
                          {card.breadcrumb.map((b, idx) => (
                            <span key={b.id} className="inline-flex items-center gap-1">
                              {idx > 0 && <span>/</span>}
                              <span className="rounded bg-slate-500/10 px-1.5 py-0.5">
                                {b.title}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}

                      <h4 className="text-sm font-semibold leading-snug text-main group-hover:text-indigo-500">
                        {card.title}
                      </h4>

                      {card.description && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-main">
                          {card.description}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-main pt-2.5">
                        <div className="flex items-center gap-2 text-[11px] text-muted-main">
                          <span
                            className="inline-flex items-center gap-1"
                            title="Referencias guardadas"
                          >
                            <BookOpen className="h-3 w-3" />
                            <span className="tabular-nums">{card.references_count}</span>
                          </span>
                          {card.has_cheat_sheet && (
                            <span
                              className="inline-flex items-center gap-1 rounded-md bg-indigo-500/12 px-1.5 py-0.5 text-[10px] font-medium text-indigo-500"
                              title="Tiene chuleta resumida"
                            >
                              <FileText className="h-3 w-3" />
                              Chuleta
                            </span>
                          )}
                          {card.children_count > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-500/10 px-1.5 py-0.5 text-[10px] font-medium">
                              <FolderGit2 className="h-3 w-3" />
                              {card.children_count}
                            </span>
                          )}
                        </div>

                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => onAddSubtopic(card.id, card.title)}
                            title="Subdividir este tema"
                            aria-label={`Subdividir ${card.title}`}
                            className="rounded-lg p-1 text-muted-main transition hover:bg-indigo-500/15 hover:text-indigo-500"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          {col.prev && (
                            <button
                              type="button"
                              onClick={() => onStatusChange(card.id, col.prev!)}
                              title="Mover a columna anterior"
                              aria-label="Mover a columna anterior"
                              className="rounded-lg p-1 text-muted-main transition hover:bg-slate-500/15 hover:text-main"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {col.next && (
                            <button
                              type="button"
                              onClick={() => onStatusChange(card.id, col.next!)}
                              title="Avanzar de estado"
                              aria-label="Avanzar de estado"
                              className="rounded-lg p-1 text-muted-main transition hover:bg-emerald-500/15 hover:text-emerald-500"
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
