import { useState, type FormEvent } from "react";
import { KeyRound, X } from "lucide-react";

interface AuthTokenModalProps {
  open: boolean;
  initialToken: string;
  errorMessage?: string | null;
  onClose: () => void;
  onSaveToken: (token: string) => Promise<void>;
}

export function AuthTokenModal({
  open,
  initialToken,
  errorMessage,
  onClose,
  onSaveToken,
}: AuthTokenModalProps) {
  const [token, setToken] = useState(initialToken);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSubmitting(true);
    try {
      await onSaveToken(token);
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Token inválido");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-main surface-card p-5 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-main">
            <KeyRound className="h-4 w-4 text-indigo-500" />
            <span>Token de acceso (API)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar diálogo de token"
            className="rounded-lg p-1.5 text-muted-main hover:text-main"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-3 text-xs text-muted-main">
          Si tu servidor Fedora tiene configurado <code className="rounded bg-slate-500/15 px-1">CANVAS_API_TOKEN</code>, ingrésalo aquí para guardar cambios y exportar respaldos. Se guarda localmente en tu navegador.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Pega tu CANVAS_API_TOKEN..."
            className="w-full rounded-xl border border-main surface-elevated px-3 py-2 text-xs text-main outline-none focus:border-indigo-500"
          />

          {(localError || errorMessage) && (
            <p className="text-[11px] text-rose-500">{localError ?? errorMessage}</p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-main px-3 py-1.5 text-xs font-medium text-muted-main hover:text-main"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
            >
              {submitting ? "Verificando..." : "Guardar token"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
