import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { TopicStatus } from "../types";
import { useDialogController } from "./useDialogLightDismiss";

interface TopicModalProps {
  open: boolean;
  parentTitle: string | null;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description: string;
    status: TopicStatus;
  }) => Promise<void>;
}

export function TopicModal({ open, parentTitle, onClose, onSubmit }: TopicModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TopicStatus>("TO_LEARN");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useDialogController(dialogRef, open, onClose);

  useEffect(() => {
    if (open) {
      setTitle("");
      setDescription("");
      setStatus("TO_LEARN");
      setError(null);
    }
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Escribe un título para el tema.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        status,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear el tema");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[min(92vw,30rem)] rounded-2xl border border-main surface-card p-0 text-main shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-main px-5 py-4">
        <div>
          <h1 id={titleId} className="text-base font-semibold text-main">
            {parentTitle ? "Nuevo subtema" : "Nuevo tema principal"}
          </h1>
          {parentTitle && (
            <p className="mt-0.5 text-xs text-muted-main">
              Dentro de: <span className="font-medium text-indigo-500">{parentTitle}</span>
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar diálogo"
          className="rounded-lg p-1.5 text-muted-main transition hover:bg-slate-500/10 hover:text-main"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        <div>
          <label htmlFor="topic-title" className="mb-1.5 block text-xs font-medium text-muted-main">
            Nombre del tema o subtema *
          </label>
          <input
            id="topic-title"
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={parentTitle ? "Ej. Security Groups, Window Functions..." : "Ej. AWS Cloud, Ingeniería de Datos..."}
            className="w-full rounded-xl border border-main surface-elevated px-3.5 py-2.5 text-sm text-main outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="topic-desc" className="mb-1.5 block text-xs font-medium text-muted-main">
            Objetivo breve (opcional)
          </label>
          <textarea
            id="topic-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="¿Qué deberías poder hacer o explicar al dominar este punto?"
            className="w-full resize-none rounded-xl border border-main surface-elevated px-3.5 py-2 text-sm text-main outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-medium text-muted-main">Estado inicial</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { value: "TO_LEARN", label: "Por aprender" },
                { value: "LEARNING", label: "Aprendiendo" },
                { value: "LEARNED", label: "Aprendido" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatus(opt.value)}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  status === opt.value
                    ? "border-indigo-500 bg-indigo-500/15 text-indigo-500"
                    : "border-main surface-elevated text-muted-main hover:text-main"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-main px-4 py-2 text-xs font-medium text-muted-main transition hover:bg-slate-500/10 hover:text-main"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {submitting ? "Guardando..." : "Crear tema"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
