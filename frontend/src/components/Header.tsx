import { useEffect, useState } from "react";
import {
  Download,
  Flame,
  Kanban,
  KeyRound,
  Layers,
  Menu,
  Moon,
  Network,
  Plus,
  Search,
  Sparkles,
  Sun,
} from "lucide-react";

export type ViewMode = "today" | "kanban" | "canvas";

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  todayCount: number;
  learnedCount: number;
  totalCount: number;
  onOpenNewTopic: () => void;
  onOpenAuthModal: () => void;
  onExport: () => void;
  onToggleMobileTree: () => void;
  hasTopics: boolean;
  onSeedSample: () => void;
}

function getSystemDark(): boolean {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

function getRenderedDark(): boolean {
  const meta = document.querySelector('meta[name="color-scheme"]')?.getAttribute("content");
  if (meta === "dark") return true;
  if (meta === "light") return false;
  return getSystemDark();
}

export function Header({
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  todayCount,
  learnedCount,
  totalCount,
  onOpenNewTopic,
  onOpenAuthModal,
  onExport,
  onToggleMobileTree,
  hasTopics,
  onSeedSample,
}: HeaderProps) {
  const [isDark, setIsDark] = useState<boolean>(() => getRenderedDark());

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setIsDark(getRenderedDark());
    mq.addEventListener("change", sync);
    window.addEventListener("storage", sync);
    return () => {
      mq.removeEventListener("change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  // Two-state toggle following modern-web-guidance: store only divergence from system
  const handleToggleTheme = () => {
    const currentDark = getRenderedDark();
    const targetScheme = currentDark ? "light" : "dark";
    const systemScheme = getSystemDark() ? "dark" : "light";
    const meta = document.querySelector('meta[name="color-scheme"]');

    if (targetScheme === systemScheme) {
      try {
        localStorage.removeItem("color-scheme");
      } catch {
        // ignore storage errors
      }
      meta?.setAttribute("content", "light dark");
    } else {
      try {
        localStorage.setItem("color-scheme", targetScheme);
      } catch {
        // ignore storage errors
      }
      meta?.setAttribute("content", targetScheme);
    }
    setIsDark(targetScheme === "dark");
  };

  const pct = totalCount > 0 ? Math.round((learnedCount / totalCount) * 100) : 0;

  return (
    <header className="sticky top-0 z-20 border-b border-main surface-card/90 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleMobileTree}
            aria-label="Abrir explorador de temario"
            className="rounded-xl border border-main p-2 text-muted-main transition hover:text-main lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-main">CanvasKnowledge</span>
                <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-500">
                  v0.2
                </span>
              </div>
              <p className="hidden text-[11px] text-muted-main sm:block">
                Temario infinito · Tablero de dominio
              </p>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="order-3 w-full sm:order-2 sm:w-auto sm:min-w-[260px] md:min-w-[320px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-main" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar tema, subtema o ruta..."
              aria-label="Buscar tema o subtema"
              className="w-full rounded-xl border border-main surface-elevated py-2 pl-9 pr-3 text-xs text-main outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        {/* Controls */}
        <div className="order-2 flex items-center gap-2 sm:order-3">
          {/* Global Progress Pill */}
          <div
            className="hidden items-center gap-2 rounded-xl border border-main surface-elevated px-3 py-1.5 text-xs md:flex"
            title="Porcentaje de temas finales dominados"
          >
            <span className="font-medium text-muted-main">Dominado</span>
            <span className="font-bold tabular-nums text-emerald-500">
              {learnedCount}/{totalCount}
            </span>
            <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-500">
              {pct}%
            </span>
          </div>

          {/* View Mode Switch */}
          <div className="flex rounded-xl border border-main surface-elevated p-0.5">
            <button
              type="button"
              onClick={() => onViewModeChange("today")}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                viewMode === "today"
                  ? "surface-card text-main shadow-sm"
                  : "text-muted-main hover:text-main"
              }`}
            >
              <Flame className="h-3.5 w-3.5 text-amber-500" />
              <span className="hidden sm:inline">Hoy</span>
              {todayCount > 0 && (
                <span className="rounded-full bg-amber-500/15 px-1.5 py-0.2 text-[10px] font-semibold tabular-nums text-amber-500">
                  {todayCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("kanban")}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                viewMode === "kanban"
                  ? "surface-card text-main shadow-sm"
                  : "text-muted-main hover:text-main"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Kanban</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("canvas")}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                viewMode === "canvas"
                  ? "surface-card text-main shadow-sm"
                  : "text-muted-main hover:text-main"
              }`}
            >
              <Network className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Canvas</span>
            </button>
          </div>

          {!hasTopics && (
            <button
              type="button"
              onClick={onSeedSample}
              className="flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3 py-2 text-xs font-medium text-indigo-500 transition hover:bg-indigo-500/20"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Cargar guía</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAuthModal}
            title="Configurar token de acceso API"
            aria-label="Configurar token de acceso API"
            className="rounded-xl border border-main surface-elevated p-2 text-muted-main transition hover:text-main"
          >
            <KeyRound className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onExport}
            title="Exportar respaldo JSON"
            aria-label="Exportar respaldo JSON"
            className="rounded-xl border border-main surface-elevated p-2 text-muted-main transition hover:text-main"
          >
            <Download className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            title={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            className="rounded-xl border border-main surface-elevated p-2 text-muted-main transition hover:text-main"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenNewTopic}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tema</span>
          </button>
        </div>
      </div>
    </header>
  );
}
