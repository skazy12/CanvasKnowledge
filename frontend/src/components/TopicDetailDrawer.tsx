import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  FolderPlus,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { ReferenceType, TopicDetail, TopicStatus } from "../types";
import { MarkdownCheatSheet } from "./MarkdownCheatSheet";

interface TopicDetailDrawerProps {
  topic: TopicDetail | null;
  loading: boolean;
  onClose: () => void;
  onSelectTopic: (topicId: string) => void;
  onUpdateTopic: (
    topicId: string,
    payload: {
      title?: string;
      description?: string;
      status?: TopicStatus;
      cheat_sheet?: string;
      is_daily_focus?: boolean;
    }
  ) => Promise<void>;
  onStudyCheckin: (topicId: string) => Promise<void>;
  onCreateChild: (parentId: string, title: string) => Promise<void>;
  onAddReference: (
    topicId: string,
    payload: { title: string; url: string; ref_type: ReferenceType; note?: string }
  ) => Promise<void>;
  onUpdateReference: (
    refId: string,
    payload: { is_completed?: boolean; note?: string }
  ) => Promise<void>;
  onDeleteReference: (refId: string) => Promise<void>;
  onRequestDelete: (topic: TopicDetail) => void;
}

const STATUS_OPTIONS: { value: TopicStatus; label: string; activeCls: string }[] = [
  {
    value: "TO_LEARN",
    label: "Por aprender",
    activeCls: "border-slate-500 bg-slate-500/15 text-main",
  },
  {
    value: "LEARNING",
    label: "Aprendiendo",
    activeCls: "border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400",
  },
  {
    value: "LEARNED",
    label: "Aprendido",
    activeCls: "border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
];

const REF_TYPES: { value: ReferenceType; label: string }[] = [
  { value: "YOUTUBE", label: "YouTube" },
  { value: "LLM_CHAT", label: "LLM Chat" },
  { value: "PDF", label: "PDF (nombre)" },
  { value: "WEB", label: "Web / Artículo" },
  { value: "DOC", label: "Documentación" },
  { value: "VIDEO", label: "Video" },
  { value: "BOOK", label: "Libro" },
  { value: "COURSE", label: "Curso" },
  { value: "OTHER", label: "Otro" },
];

function isExternalLink(url: string): boolean {
  const lower = url.toLowerCase();
  return lower.startsWith("http://") || lower.startsWith("https://") || lower.startsWith("/");
}

export function TopicDetailDrawer({
  topic,
  loading,
  onClose,
  onSelectTopic,
  onUpdateTopic,
  onStudyCheckin,
  onCreateChild,
  onAddReference,
  onUpdateReference,
  onDeleteReference,
  onRequestDelete,
}: TopicDetailDrawerProps) {
  const headingId = useId();
  const descRef = useRef<HTMLTextAreaElement | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [cheatSheet, setCheatSheet] = useState("");
  const [cheatTab, setCheatTab] = useState<"preview" | "edit">("preview");
  const [savedNotice, setSavedNotice] = useState(false);

  // Inline child quick-add
  const [newChildTitle, setNewChildTitle] = useState("");

  // Inline reference form
  const [refTitle, setRefTitle] = useState("");
  const [refUrl, setRefUrl] = useState("");
  const [refNote, setRefNote] = useState("");
  const [refType, setRefType] = useState<ReferenceType>("YOUTUBE");
  const [refError, setRefError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (topic) {
      setTitle(topic.title);
      setDescription(topic.description);
      setCheatSheet(topic.cheat_sheet);
      setCheatTab(topic.cheat_sheet.trim() ? "preview" : "edit");
      setNewChildTitle("");
      setRefTitle("");
      setRefUrl("");
      setRefNote("");
      setRefError(null);
    }
  }, [topic]);

  useEffect(() => {
    const el = descRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 84)}px`;
  }, [description, topic?.id]);

  useEffect(() => {
    if (!topic) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [topic, onClose]);

  if (!topic && !loading) return null;

  const flashSaved = () => {
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleSaveMeta = async () => {
    if (!topic || !title.trim()) return;
    await onUpdateTopic(topic.id, {
      title: title.trim(),
      description: description.trim(),
      cheat_sheet: cheatSheet,
    });
    flashSaved();
  };

  const handleQuickChild = async (e: FormEvent) => {
    e.preventDefault();
    if (!topic || !newChildTitle.trim()) return;
    await onCreateChild(topic.id, newChildTitle.trim());
    setNewChildTitle("");
  };

  const handleAddRef = async (e: FormEvent) => {
    e.preventDefault();
    if (!topic) return;
    if (!refTitle.trim() || !refUrl.trim()) {
      setRefError("Completa el título y la URL de la referencia.");
      return;
    }
    setRefError(null);
    try {
      await onAddReference(topic.id, {
        title: refTitle.trim(),
        url: refUrl.trim(),
        ref_type: refType,
        note: refNote.trim(),
      });
      setRefTitle("");
      setRefUrl("");
      setRefNote("");
    } catch (err) {
      setRefError(err instanceof Error ? err.message : "No se pudo añadir la referencia");
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/45 backdrop-blur-xs">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="flex h-full w-full max-w-xl flex-col border-l border-main surface-card shadow-2xl"
      >
        {loading || !topic ? (
          <div className="flex flex-1 items-center justify-center text-sm text-muted-main">
            Cargando subtema...
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-main px-5 py-4">
              <div className="min-w-0 flex-1">
                {topic.breadcrumb.length > 0 && (
                  <div className="mb-1.5 flex flex-wrap items-center gap-1 text-[11px] text-muted-main">
                    {topic.breadcrumb.map((b, idx) => (
                      <span key={b.id} className="inline-flex items-center gap-1">
                        {idx > 0 && <span>/</span>}
                        <button
                          type="button"
                          onClick={() => onSelectTopic(b.id)}
                          className="rounded px-1 py-0.5 hover:bg-slate-500/10 hover:text-indigo-500"
                        >
                          {b.title}
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <input
                  id={headingId}
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={handleSaveMeta}
                  className="w-full bg-transparent text-lg font-bold text-main outline-none focus:underline"
                />
              </div>

              <div className="flex items-center gap-1.5">
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-medium text-emerald-500">
                    <Check className="h-3 w-3" />
                    Guardado
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTopic(topic.id, { is_daily_focus: !topic.is_daily_focus })
                  }
                  title={topic.is_daily_focus ? "Quitar de foco diario" : "Fijar en foco hoy"}
                  aria-label="Alternar foco diario"
                  className={`rounded-lg p-2 transition ${
                    topic.is_daily_focus
                      ? "bg-amber-500/15 text-amber-500"
                      : "text-muted-main hover:bg-slate-500/10 hover:text-amber-500"
                  }`}
                >
                  <Star className={`h-4 w-4 ${topic.is_daily_focus ? "fill-current" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onStudyCheckin(topic.id)}
                  title="Registrar sesión de estudio hoy"
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/90 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-500"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Estudié hoy</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRequestDelete(topic)}
                  title="Eliminar tema y sus subtemas"
                  aria-label="Eliminar tema"
                  className="rounded-lg p-2 text-muted-main transition hover:bg-rose-500/15 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar panel"
                  className="rounded-lg p-2 text-muted-main transition hover:bg-slate-500/10 hover:text-main"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="scroller flex-1 space-y-6 overflow-y-auto p-5">
              {/* Status & Description */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-main">
                    Estado
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {STATUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onUpdateTopic(topic.id, { status: opt.value })}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          topic.status === opt.value
                            ? opt.activeCls
                            : "border-main surface-elevated text-muted-main hover:text-main"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="drawer-desc"
                    className="mb-1 block text-xs font-medium text-muted-main"
                  >
                    Objetivo de aprendizaje
                  </label>
                  <textarea
                    ref={descRef}
                    id="drawer-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    onBlur={handleSaveMeta}
                    placeholder="Define de forma concreta qué necesitas dominar en este nodo..."
                    className="w-full resize-none overflow-hidden rounded-xl border border-main surface-elevated px-3 py-2.5 text-sm leading-relaxed text-main outline-none focus:border-indigo-500"
                  />
                </div>
              </section>

              {/* Subtopics */}
              <section className="space-y-2.5 rounded-2xl border border-main surface-elevated/60 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-main">
                    <FolderPlus className="h-3.5 w-3.5 text-indigo-500" />
                    <span>Subtemas ({topic.children.length})</span>
                  </div>
                  {topic.children.length > 0 && (
                    <span className="text-[11px] font-semibold tabular-nums text-emerald-500">
                      {topic.learned_leaves}/{topic.total_leaves} dominados ({topic.progress_pct}%)
                    </span>
                  )}
                </div>

                {topic.children.length > 0 && (
                  <ul className="space-y-1.5">
                    {topic.children.map((child) => (
                      <li key={child.id}>
                        <button
                          type="button"
                          onClick={() => onSelectTopic(child.id)}
                          className="flex w-full items-center justify-between rounded-xl border border-main surface-card px-3 py-2 text-left text-xs transition hover:border-indigo-500/50"
                        >
                          <span className="font-medium text-main">{child.title}</span>
                          <span className="text-[11px] tabular-nums text-muted-main">
                            {child.children_count > 0
                              ? `${child.progress_pct}%`
                              : child.status === "LEARNED"
                                ? "Aprendido"
                                : child.status === "LEARNING"
                                  ? "Aprendiendo"
                                  : "Por aprender"}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <form onSubmit={handleQuickChild} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newChildTitle}
                    onChange={(e) => setNewChildTitle(e.target.value)}
                    placeholder="Dividir en un subtema más concreto..."
                    className="flex-1 rounded-xl border border-main surface-card px-3 py-2 text-xs text-main outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Añadir
                  </button>
                </form>
              </section>

              {/* References */}
              <section className="space-y-3 rounded-2xl border border-main surface-elevated/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-main">
                    <BookOpen className="h-3.5 w-3.5 text-indigo-500" />
                    <span>Dónde estudiar ({topic.references.length})</span>
                  </div>
                  {topic.references.length > 0 && (
                    <span className="text-[11px] font-semibold tabular-nums text-emerald-500">
                      {topic.completed_references_count}/{topic.references.length} completadas
                    </span>
                  )}
                </div>

                {topic.references.length > 0 && (
                  <ul className="space-y-2">
                    {topic.references.map((ref) => {
                      const hasLink = isExternalLink(ref.url);
                      return (
                        <li
                          key={ref.id}
                          className={`rounded-xl border border-main surface-card px-3 py-2 transition ${
                            ref.is_completed ? "opacity-70" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="checkbox"
                              checked={ref.is_completed}
                              onChange={(e) =>
                                void onUpdateReference(ref.id, { is_completed: e.target.checked })
                              }
                              aria-label={`Marcar como completada ${ref.title}`}
                              className="h-3.5 w-3.5 shrink-0 cursor-pointer rounded"
                            />

                            {hasLink ? (
                              <a
                                href={ref.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`flex min-w-0 flex-1 items-center gap-2 text-xs font-medium text-main hover:text-indigo-500 ${
                                  ref.is_completed ? "line-through" : ""
                                }`}
                              >
                                <span className="shrink-0 rounded-md bg-indigo-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-500">
                                  {ref.ref_type}
                                </span>
                                <span className="truncate">{ref.title}</span>
                                <ExternalLink className="h-3 w-3 shrink-0 text-muted-main" />
                              </a>
                            ) : (
                              <div className="flex min-w-0 flex-1 items-center gap-2 text-xs font-medium text-main">
                                <span className="shrink-0 rounded-md bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-amber-500">
                                  {ref.ref_type}
                                </span>
                                <span className={`truncate ${ref.is_completed ? "line-through" : ""}`}>
                                  {ref.title}
                                </span>
                                <code className="hidden truncate rounded bg-slate-500/12 px-1.5 py-0.5 text-[10px] text-muted-main sm:inline">
                                  {ref.url}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void navigator.clipboard?.writeText(ref.url);
                                    setCopiedId(ref.id);
                                    window.setTimeout(() => setCopiedId(null), 1500);
                                  }}
                                  title={`Copiar nombre: ${ref.url}`}
                                  className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-muted-main hover:bg-slate-500/10 hover:text-main"
                                >
                                  <Copy className="h-3 w-3" />
                                  {copiedId === ref.id ? "Copiado" : "PDF"}
                                </button>
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => onDeleteReference(ref.id)}
                              aria-label={`Eliminar referencia ${ref.title}`}
                              className="rounded-lg p-1 text-muted-main transition hover:bg-rose-500/15 hover:text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {ref.note && (
                            <p className="mt-1 pl-5 text-[11px] text-muted-main">{ref.note}</p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}

                <form onSubmit={handleAddRef} className="space-y-2 pt-1">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      value={refTitle}
                      onChange={(e) => setRefTitle(e.target.value)}
                      placeholder="Título (ej. Video particiones Kafka)"
                      className="rounded-xl border border-main surface-card px-3 py-2 text-xs text-main outline-none focus:border-indigo-500 sm:col-span-2"
                    />
                    <select
                      value={refType}
                      onChange={(e) => setRefType(e.target.value as ReferenceType)}
                      aria-label="Tipo de referencia"
                      className="rounded-xl border border-main surface-card px-2.5 py-2 text-xs text-main outline-none focus:border-indigo-500"
                    >
                      {REF_TYPES.map((rt) => (
                        <option key={rt.value} value={rt.value}>
                          {rt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={refNote}
                    onChange={(e) => setRefNote(e.target.value)}
                    placeholder="Nota rápida opcional (ej. min 14:20, cap. 3...)"
                    className="w-full rounded-xl border border-main surface-card px-3 py-2 text-xs text-main outline-none focus:border-indigo-500"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={refUrl}
                      onChange={(e) => setRefUrl(e.target.value)}
                      placeholder={
                        refType === "PDF"
                          ? "Nombre del archivo (ej. ddia-cap11.pdf)"
                          : "https://..."
                      }
                      className="flex-1 rounded-xl border border-main surface-card px-3 py-2 text-xs text-main outline-none focus:border-indigo-500"
                    />
                    <button
                      type="submit"
                      className="rounded-xl border border-main surface-card px-3 py-2 text-xs font-semibold text-main transition hover:border-indigo-500 hover:text-indigo-500"
                    >
                      Guardar fuente
                    </button>
                  </div>
                  {refError && <p className="text-[11px] text-rose-500">{refError}</p>}
                </form>
              </section>

              {/* Cheat sheet */}
              <section className="space-y-2.5 rounded-2xl border border-main surface-elevated/60 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-main">
                    <FileText className="h-3.5 w-3.5 text-indigo-500" />
                    <span>Chuleta rápida (Markdown)</span>
                  </div>

                  <div className="flex rounded-lg border border-main surface-card p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setCheatTab("preview")}
                      className={`rounded-md px-2.5 py-1 font-medium transition ${
                        cheatTab === "preview"
                          ? "bg-indigo-500/15 text-indigo-500"
                          : "text-muted-main"
                      }`}
                    >
                      Vista
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheatTab("edit")}
                      className={`rounded-md px-2.5 py-1 font-medium transition ${
                        cheatTab === "edit"
                          ? "bg-indigo-500/15 text-indigo-500"
                          : "text-muted-main"
                      }`}
                    >
                      Editar
                    </button>
                  </div>
                </div>

                {cheatTab === "preview" ? (
                  <div
                    onClick={() => setCheatTab("edit")}
                    className="min-h-[110px] cursor-text rounded-xl border border-main surface-card p-3.5"
                    title="Haz clic para editar la chuleta"
                  >
                    <MarkdownCheatSheet content={cheatSheet} />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <textarea
                      rows={6}
                      value={cheatSheet}
                      onChange={(e) => setCheatSheet(e.target.value)}
                      placeholder="- **Idea clave:** ...\n- **Comando / regla:** `...`"
                      className="w-full rounded-xl border border-main surface-card p-3 font-mono text-xs leading-relaxed text-main outline-none focus:border-indigo-500"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-muted-main">
                        Soporta títulos (`##`), listas (`-`), `**negrita**` y `` `código` ``.
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await handleSaveMeta();
                          setCheatTab("preview");
                        }}
                        className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
                      >
                        Guardar chuleta
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
