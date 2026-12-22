import { BookOpen, CheckCircle2, Flame, Star } from "lucide-react";
import type { KanbanCard } from "../types";

interface TodayViewProps {
  items: KanbanCard[];
  onOpenDetail: (topicId: string) => void;
  onToggleDailyFocus: (topicId: string, nextValue: boolean) => void;
  onStudyCheckin: (topicId: string) => void;
  onSwitchToKanban: () => void;
}

function formatLastStudied(iso: string | null): string {
  if (!iso) return "Sin sesiones registradas";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Sesión registrada";
  return `Último estudio: ${date.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "short",
  })}`;
}

export function TodayView({
  items,
  onOpenDetail,
  onToggleDailyFocus,
  onStudyCheckin,
  onSwitchToKanban,
}: TodayViewProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-main">
            <Flame className="h-4 w-4 text-amber-500" />
            <span>En foco hoy</span>
          </h2>
          <p className="text-xs text-muted-main">
            Temas marcados para estudiar hoy o en progreso activo. Abre uno, consulta sus fuentes y registra tu avance.
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-main surface-elevated/50 p-8 text-center">
          <Star className="h-7 w-7 text-amber-500/70" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-main">No tienes temas en foco para hoy</p>
            <p className="max-w-md text-xs text-muted-main">
              Marca cualquier tema con la estrella "Hoy" o pásalo a "Aprendiendo" desde el tablero Kanban para verlo aquí cada día.
            </p>
          </div>
          <button
            type="button"
            onClick={onSwitchToKanban}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            Ir al tablero Kanban
          </button>
        </div>
      ) : (
        <div className="scroller min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-main surface-card p-4 shadow-xs transition hover:border-indigo-500/50"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {item.breadcrumb.length > 0 && (
                      <p className="mb-1 truncate text-[11px] text-muted-main">
                        {item.breadcrumb.map((b) => b.title).join(" / ")}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenDetail(item.id)}
                      className="text-left text-sm font-semibold text-main hover:text-indigo-500"
                    >
                      {item.title}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleDailyFocus(item.id, !item.is_daily_focus)}
                    title={item.is_daily_focus ? "Quitar de foco diario" : "Fijar en foco diario"}
                    aria-label={item.is_daily_focus ? "Quitar de foco diario" : "Fijar en foco diario"}
                    className={`rounded-lg p-1.5 transition ${
                      item.is_daily_focus
                        ? "bg-amber-500/15 text-amber-500"
                        : "text-muted-main hover:bg-slate-500/10 hover:text-amber-500"
                    }`}
                  >
                    <Star className={`h-4 w-4 ${item.is_daily_focus ? "fill-current" : ""}`} />
                  </button>
                </div>

                {item.description && (
                  <p className="line-clamp-2 text-xs text-muted-main">{item.description}</p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-muted-main">
                  <span className="inline-flex items-center gap-1 rounded-md border border-main surface-elevated px-2 py-0.5 font-medium text-main">
                    <BookOpen className="h-3 w-3 text-indigo-500" />
                    {item.completed_references_count}/{item.references_count} fuentes
                  </span>
                  <span className="tabular-nums">
                    {item.study_count} {item.study_count === 1 ? "sesión" : "sesiones"}
                  </span>
                  <span>· {formatLastStudied(item.last_studied_at)}</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-main pt-3">
                <button
                  type="button"
                  onClick={() => onOpenDetail(item.id)}
                  className="rounded-xl border border-main surface-elevated px-3 py-1.5 text-xs font-medium text-main transition hover:border-indigo-500/50"
                >
                  Abrir fuentes
                </button>
                <button
                  type="button"
                  onClick={() => onStudyCheckin(item.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Estudié hoy</span>
                </button>
              </div>
            </article>
          ))}
          </div>
        </div>
      )}
    </div>
  );
}
