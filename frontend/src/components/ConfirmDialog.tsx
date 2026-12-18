import { useId, useRef } from "react";
import { AlertTriangle } from "lucide-react";
import { useDialogController } from "./useDialogLightDismiss";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Eliminar",
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useDialogController(dialogRef, open, onCancel);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby={headingId}
      className="m-auto w-[min(92vw,26rem)] rounded-2xl border border-main surface-card p-5 text-main shadow-2xl"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-500">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div>
          <h1 id={headingId} className="text-base font-semibold text-main">
            {title}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-main">{message}</p>
        </div>
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="rounded-xl border border-main px-4 py-2 text-xs font-medium text-main transition hover:bg-slate-500/10"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
