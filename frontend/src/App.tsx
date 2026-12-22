import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { api, AuthRequiredError, getStoredApiToken, setStoredApiToken } from "./api";
import { AuthTokenModal } from "./components/AuthTokenModal";
import { CanvasMapView } from "./components/CanvasMapView";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Header, type ViewMode } from "./components/Header";
import { KanbanBoard } from "./components/KanbanBoard";
import { TodayView } from "./components/TodayView";
import { TopicDetailDrawer } from "./components/TopicDetailDrawer";
import { TopicModal } from "./components/TopicModal";
import { TreeSidebar } from "./components/TreeSidebar";
import type {
  KanbanCard,
  ReferenceType,
  TopicDetail,
  TopicStatus,
  TopicTreeNode,
} from "./types";

function findNodeInTree(nodes: TopicTreeNode[], id: string): TopicTreeNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findNodeInTree(node.children, id);
    if (found) return found;
  }
  return null;
}

export function App() {
  const [treeRoots, setTreeRoots] = useState<TopicTreeNode[]>([]);
  const [fullTreeRoots, setFullTreeRoots] = useState<TopicTreeNode[]>([]);
  const [cards, setCards] = useState<KanbanCard[]>([]);
  const [todayItems, setTodayItems] = useState<KanbanCard[]>([]);
  const [selectedRootId, setSelectedRootId] = useState<string | null>(null);
  const [leavesOnly, setLeavesOnly] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("today");
  const [mobileTreeOpen, setMobileTreeOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [detailTopic, setDetailTopic] = useState<TopicDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [modalTarget, setModalTarget] = useState<{
    open: boolean;
    parentId: string | null;
    parentTitle: string | null;
  }>({ open: false, parentId: null, parentTitle: null });

  const [deleteTarget, setDeleteTarget] = useState<TopicDetail | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    try {
      const [allTree, scopedTree, kanbanCards, today] = await Promise.all([
        api.getTree(null),
        selectedRootId ? api.getTree(selectedRootId) : api.getTree(null),
        api.getKanban({
          rootId: selectedRootId,
          leavesOnly,
          query: searchQuery,
        }),
        api.getStudyToday(),
      ]);
      setFullTreeRoots(allTree);
      setTreeRoots(scopedTree);
      setCards(kanbanCards);
      setTodayItems(today);
      setErrorBanner(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Error al cargar los datos");
    }
  }, [selectedRootId, leavesOnly, searchQuery]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const openDetail = useCallback(async (topicId: string) => {
    setDetailLoading(true);
    try {
      const detail = await api.getTopic(topicId);
      setDetailTopic(detail);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "No se pudo abrir el tema");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleError = (err: unknown, fallback: string) => {
    if (err instanceof AuthRequiredError) {
      setAuthError(err.message);
      setAuthModalOpen(true);
      return;
    }
    setErrorBanner(err instanceof Error ? err.message : fallback);
  };

  const handleStatusChange = async (topicId: string, status: TopicStatus) => {
    try {
      const updated = await api.updateTopic(topicId, { status });
      if (detailTopic?.id === topicId) {
        setDetailTopic(updated);
      }
      await refreshData();
    } catch (err) {
      handleError(err, "No se pudo actualizar el estado");
    }
  };

  const handleCreateTopic = async (payload: {
    title: string;
    description: string;
    status: TopicStatus;
  }) => {
    try {
      await api.createTopic({
        parent_id: modalTarget.parentId,
        title: payload.title,
        description: payload.description,
        status: payload.status,
      });
      await refreshData();
    } catch (err) {
      handleError(err, "No se pudo crear el tema");
    }
  };

  const handleUpdateTopic = async (
    topicId: string,
    payload: {
      title?: string;
      description?: string;
      status?: TopicStatus;
      cheat_sheet?: string;
      is_daily_focus?: boolean;
    }
  ) => {
    try {
      const updated = await api.updateTopic(topicId, payload);
      setDetailTopic(updated);
      await refreshData();
    } catch (err) {
      handleError(err, "No se pudo actualizar el tema");
    }
  };

  const handleStudyCheckin = async (topicId: string) => {
    try {
      const updated = await api.studyCheckin(topicId, { mark_learning: true });
      if (detailTopic?.id === topicId) {
        setDetailTopic(updated);
      }
      await refreshData();
    } catch (err) {
      handleError(err, "No se pudo registrar la sesión de estudio");
    }
  };

  const handleCreateChildFromDrawer = async (parentId: string, title: string) => {
    try {
      await api.createTopic({
        parent_id: parentId,
        title,
        description: "",
        status: "TO_LEARN",
      });
      const refreshed = await api.getTopic(parentId);
      setDetailTopic(refreshed);
      await refreshData();
    } catch (err) {
      handleError(err, "No se pudo crear el subtema");
    }
  };

  const handleAddReference = async (
    topicId: string,
    payload: { title: string; url: string; ref_type: ReferenceType; note?: string }
  ) => {
    try {
      await api.addReference(topicId, payload);
      const refreshed = await api.getTopic(topicId);
      setDetailTopic(refreshed);
      await refreshData();
    } catch (err) {
      if (err instanceof AuthRequiredError) {
        handleError(err, "Token requerido");
      }
      throw err;
    }
  };

  const handleUpdateReference = async (
    refId: string,
    payload: { is_completed?: boolean; note?: string }
  ) => {
    try {
      await api.updateReference(refId, payload);
      if (detailTopic) {
        const refreshed = await api.getTopic(detailTopic.id);
        setDetailTopic(refreshed);
      }
      await refreshData();
    } catch (err) {
      handleError(err, "No se pudo actualizar la referencia");
    }
  };

  const handleDeleteReference = async (refId: string) => {
    try {
      await api.deleteReference(refId);
      if (detailTopic) {
        const refreshed = await api.getTopic(detailTopic.id);
        setDetailTopic(refreshed);
      }
      await refreshData();
    } catch (err) {
      handleError(err, "No se pudo eliminar la referencia");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const idToDelete = deleteTarget.id;
    setDeleteTarget(null);
    await api.deleteTopic(idToDelete);
    if (detailTopic?.id === idToDelete) {
      setDetailTopic(null);
    }
    if (selectedRootId === idToDelete) {
      setSelectedRootId(null);
    }
    await refreshData();
  };

  const handleSeedSample = async () => {
    await api.seedSample();
    await refreshData();
  };

  const handleExport = async () => {
    const data = await api.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `canvas-knowledge-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const totals = useMemo(() => {
    const total = fullTreeRoots.reduce((acc, r) => acc + r.total_leaves, 0);
    const learned = fullTreeRoots.reduce((acc, r) => acc + r.learned_leaves, 0);
    return { total, learned };
  }, [fullTreeRoots]);

  const activeScopeNode = useMemo(
    () => (selectedRootId ? findNodeInTree(fullTreeRoots, selectedRootId) : null),
    [fullTreeRoots, selectedRootId]
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden surface-canvas text-main">
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        todayCount={todayItems.length}
        learnedCount={totals.learned}
        totalCount={totals.total}
        onOpenNewTopic={() =>
          setModalTarget({ open: true, parentId: null, parentTitle: null })
        }
        onOpenAuthModal={() => {
          setAuthError(null);
          setAuthModalOpen(true);
        }}
        onExport={() => void handleExport()}
        onToggleMobileTree={() => setMobileTreeOpen(true)}
        hasTopics={fullTreeRoots.length > 0}
        onSeedSample={() => void handleSeedSample()}
      />

      {errorBanner && (
        <div className="mx-4 mt-3 flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500 lg:mx-6">
          <span>{errorBanner}</span>
          <button type="button" onClick={() => setErrorBanner(null)} aria-label="Cerrar alerta">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden h-full w-72 shrink-0 overflow-hidden border-r border-main surface-card lg:block">
          <TreeSidebar
            roots={fullTreeRoots}
            selectedRootId={selectedRootId}
            onSelectRoot={(id) => setSelectedRootId(id)}
            onAddSubtopic={(parentId, parentTitle) =>
              setModalTarget({ open: true, parentId, parentTitle })
            }
            onAddRootTopic={() =>
              setModalTarget({ open: true, parentId: null, parentTitle: null })
            }
            onOpenDetail={(id) => void openDetail(id)}
          />
        </aside>

        {/* Mobile Tree Drawer */}
        {mobileTreeOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="w-72 border-r border-main surface-card shadow-2xl">
              <div className="flex justify-end px-3 pt-3">
                <button
                  type="button"
                  onClick={() => setMobileTreeOpen(false)}
                  aria-label="Cerrar explorador"
                  className="rounded-lg p-1.5 text-muted-main hover:text-main"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <TreeSidebar
                roots={fullTreeRoots}
                selectedRootId={selectedRootId}
                onSelectRoot={(id) => {
                  setSelectedRootId(id);
                  setMobileTreeOpen(false);
                }}
                onAddSubtopic={(parentId, parentTitle) => {
                  setMobileTreeOpen(false);
                  setModalTarget({ open: true, parentId, parentTitle });
                }}
                onAddRootTopic={() => {
                  setMobileTreeOpen(false);
                  setModalTarget({ open: true, parentId: null, parentTitle: null });
                }}
                onOpenDetail={(id) => {
                  setMobileTreeOpen(false);
                  void openDetail(id);
                }}
              />
            </div>
            <div
              className="flex-1 bg-slate-950/50 backdrop-blur-xs"
              onClick={() => setMobileTreeOpen(false)}
            />
          </div>
        )}

        {/* Main Workspace */}
        <main className="scroller flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto p-4 lg:p-6">
          {/* Active scope banner */}
          {activeScopeNode && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-main surface-card px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedRootId(null)}
                  className="font-medium text-muted-main hover:text-indigo-500"
                >
                  Todo
                </button>
                <ChevronRight className="h-3.5 w-3.5 text-muted-main" />
                <span className="font-semibold text-main">{activeScopeNode.title}</span>
                <span className="rounded-full bg-indigo-500/12 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-indigo-500">
                  {activeScopeNode.learned_leaves}/{activeScopeNode.total_leaves} ({activeScopeNode.progress_pct}%)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void openDetail(activeScopeNode.id)}
                  className="rounded-lg border border-main px-2.5 py-1 text-xs font-medium text-main hover:border-indigo-500/50"
                >
                  Ver detalle
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setModalTarget({
                      open: true,
                      parentId: activeScopeNode.id,
                      parentTitle: activeScopeNode.title,
                    })
                  }
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  + Subtema
                </button>
              </div>
            </div>
          )}

          {viewMode === "today" ? (
            <TodayView
              items={todayItems}
              onOpenDetail={(id) => void openDetail(id)}
              onToggleDailyFocus={(id, nextVal) =>
                void handleUpdateTopic(id, { is_daily_focus: nextVal })
              }
              onStudyCheckin={(id) => void handleStudyCheckin(id)}
              onSwitchToKanban={() => setViewMode("kanban")}
            />
          ) : viewMode === "kanban" ? (
            <KanbanBoard
              cards={cards}
              leavesOnly={leavesOnly}
              onToggleLeavesOnly={setLeavesOnly}
              onStatusChange={(id, status) => void handleStatusChange(id, status)}
              onOpenDetail={(id) => void openDetail(id)}
              onAddSubtopic={(parentId, parentTitle) =>
                setModalTarget({ open: true, parentId, parentTitle })
              }
            />
          ) : (
            <CanvasMapView
              roots={treeRoots}
              onOpenDetail={(id) => void openDetail(id)}
              onAddSubtopic={(parentId, parentTitle) =>
                setModalTarget({ open: true, parentId, parentTitle })
              }
              onAddRootTopic={() =>
                setModalTarget({ open: true, parentId: null, parentTitle: null })
              }
              onStatusChange={(id, status) => void handleStatusChange(id, status)}
            />
          )}
        </main>
      </div>

      <TopicModal
        open={modalTarget.open}
        parentTitle={modalTarget.parentTitle}
        onClose={() => setModalTarget({ open: false, parentId: null, parentTitle: null })}
        onSubmit={handleCreateTopic}
      />

      <TopicDetailDrawer
        topic={detailTopic}
        loading={detailLoading}
        onClose={() => setDetailTopic(null)}
        onSelectTopic={(id) => void openDetail(id)}
        onUpdateTopic={handleUpdateTopic}
        onStudyCheckin={handleStudyCheckin}
        onCreateChild={handleCreateChildFromDrawer}
        onAddReference={handleAddReference}
        onUpdateReference={handleUpdateReference}
        onDeleteReference={handleDeleteReference}
        onRequestDelete={(topic) => setDeleteTarget(topic)}
      />

      <AuthTokenModal
        open={authModalOpen}
        initialToken={getStoredApiToken()}
        errorMessage={authError}
        onClose={() => setAuthModalOpen(false)}
        onSaveToken={async (token) => {
          if (token.trim()) {
            await api.verifyToken(token);
          }
          setStoredApiToken(token);
          setAuthError(null);
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="¿Eliminar tema?"
        message={
          deleteTarget && deleteTarget.descendants_count > 0
            ? `Se eliminará "${deleteTarget.title}" junto con sus ${deleteTarget.descendants_count} subtemas y todas sus referencias. Esta acción no se puede deshacer.`
            : `Se eliminará "${deleteTarget?.title ?? ""}" y sus referencias. Esta acción no se puede deshacer.`
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

export default App;
