from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import APP_VERSION, DB_PATH, STATIC_DIR
from .database import db_session, init_db
from .repository import TopicRepository
from .schemas import (
    KanbanCard,
    ReferenceCreate,
    ReferenceOut,
    TopicCreate,
    TopicDetail,
    TopicTreeNode,
    TopicUpdate,
)
from .seed import seed_sample_curriculum


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db(DB_PATH)
    yield


def create_app(db_path: Optional[Path] = None, static_dir: Optional[Path] = None) -> FastAPI:
    target_db = db_path or DB_PATH
    target_static = static_dir or STATIC_DIR

    if db_path is not None:
        init_db(target_db)

    app = FastAPI(
        title="CanvasKnowledge API",
        version=APP_VERSION,
        description="Gestor jerárquico infinito de temarios de estudio y tablero Kanban.",
        lifespan=lifespan if db_path is None else None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/api/v1/health")
    def health() -> dict[str, object]:
        with db_session(target_db) as conn:
            repo = TopicRepository(conn)
            total = repo.count_topics()
        return {
            "status": "ok",
            "version": APP_VERSION,
            "db_ok": True,
            "total_topics": total,
        }

    @app.get("/api/v1/topics/tree", response_model=list[TopicTreeNode])
    def get_topics_tree(root_id: Optional[str] = Query(default=None)):
        with db_session(target_db) as conn:
            repo = TopicRepository(conn)
            try:
                return repo.get_tree(root_id=root_id)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.get("/api/v1/kanban", response_model=list[KanbanCard])
    def get_kanban(
        root_id: Optional[str] = Query(default=None),
        leaves_only: bool = Query(default=True),
        q: Optional[str] = Query(default=None),
    ):
        with db_session(target_db) as conn:
            repo = TopicRepository(conn)
            try:
                return repo.get_kanban(root_id=root_id, leaves_only=leaves_only, query=q)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.get("/api/v1/topics/{topic_id}", response_model=TopicDetail)
    def get_topic(topic_id: str):
        with db_session(target_db) as conn:
            repo = TopicRepository(conn)
            try:
                return repo.get_topic_detail(topic_id)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.post("/api/v1/topics", response_model=TopicDetail, status_code=201)
    def create_topic(payload: TopicCreate):
        with db_session(target_db) as conn:
            repo = TopicRepository(conn)
            try:
                return repo.create_topic(payload)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.patch("/api/v1/topics/{topic_id}", response_model=TopicDetail)
    def update_topic(topic_id: str, payload: TopicUpdate):
        with db_session(target_db) as conn:
            repo = TopicRepository(conn)
            try:
                return repo.update_topic(topic_id, payload)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc)) from exc
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.delete("/api/v1/topics/{topic_id}", status_code=204)
    def delete_topic(topic_id: str):
        with db_session(target_db) as conn:
            repo = TopicRepository(conn)
            try:
                repo.delete_topic(topic_id)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.post("/api/v1/topics/{topic_id}/references", response_model=ReferenceOut, status_code=201)
    def add_reference(topic_id: str, payload: ReferenceCreate):
        with db_session(target_db) as conn:
            repo = TopicRepository(conn)
            try:
                return repo.add_reference(topic_id, payload)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.delete("/api/v1/references/{ref_id}", status_code=204)
    def delete_reference(ref_id: str):
        with db_session(target_db) as conn:
            repo = TopicRepository(conn)
            try:
                repo.delete_reference(ref_id)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.post("/api/v1/seed")
    def seed_data() -> dict[str, int]:
        with db_session(target_db) as conn:
            inserted = seed_sample_curriculum(conn)
        return {"inserted_topics": inserted}

    @app.get("/api/v1/export")
    def export_curriculum() -> dict[str, object]:
        with db_session(target_db) as conn:
            repo = TopicRepository(conn)
            return repo.export_all()

    if target_static.exists() and (target_static / "index.html").exists():
        assets_dir = target_static / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str):
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="Endpoint no encontrado")
            candidate = (target_static / full_path).resolve()
            if full_path and candidate.is_file() and candidate.is_relative_to(target_static.resolve()):
                return FileResponse(str(candidate))
            return FileResponse(str(target_static / "index.html"))

    return app


app = create_app()
