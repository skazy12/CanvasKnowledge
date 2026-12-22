import os
from typing import Any, Optional

import httpx
from mcp.server.fastmcp import FastMCP

API_URL = os.getenv("CANVAS_API_URL", "http://127.0.0.1:8080").rstrip("/")
API_TOKEN = os.getenv("CANVAS_API_TOKEN", "").strip()

mcp = FastMCP(
    "CanvasKnowledge",
    instructions=(
        "Servidor MCP ligero para gestionar temas de estudio y referencias "
        "(videos de YouTube, chats de LLMs, webs, docs y nombres de PDFs) en CanvasKnowledge. "
        "Antes de crear un tema, busca si ya existe con search_topics o list_curriculum_tree. "
        "Guarda solo referencias concretas y notas de 1 línea; no llenes la chuleta automática."
    ),
)


def _headers() -> dict[str, str]:
    headers = {"Content-Type": "application/json"}
    if API_TOKEN:
        headers["Authorization"] = f"Bearer {API_TOKEN}"
    return headers


def _request(
    method: str,
    path: str,
    *,
    params: Optional[dict[str, Any]] = None,
    json_body: Optional[dict[str, Any]] = None,
) -> Any:
    url = f"{API_URL}/api/v1{path}"
    with httpx.Client(timeout=15.0) as client:
        resp = client.request(
            method,
            url,
            headers=_headers(),
            params=params,
            json=json_body,
        )
        if resp.status_code >= 400:
            try:
                detail = resp.json().get("detail", resp.text)
            except Exception:
                detail = resp.text
            raise RuntimeError(f"CanvasKnowledge API ({resp.status_code}): {detail}")
        if resp.status_code == 204:
            return {"ok": True}
        return resp.json()


@mcp.tool()
def list_curriculum_tree(root_id: Optional[str] = None) -> list[dict[str, Any]]:
    """Lista el árbol jerárquico completo de temas (o desde un root_id específico)."""
    params = {"root_id": root_id} if root_id else None
    return _request("GET", "/topics/tree", params=params)


@mcp.tool()
def search_topics(query: str = "", limit: int = 20) -> list[dict[str, Any]]:
    """Busca temas existentes por título, descripción o ruta breadcrumb."""
    return _request("GET", "/topics/search", params={"q": query, "limit": limit})


@mcp.tool()
def get_study_today() -> list[dict[str, Any]]:
    """Obtiene la cola de temas marcados en foco hoy o actualmente en aprendizaje."""
    return _request("GET", "/study/today")


@mcp.tool()
def get_topic_details(topic_id: str) -> dict[str, Any]:
    """Obtiene el detalle completo de un tema, sus subtemas y sus referencias actuales."""
    return _request("GET", f"/topics/{topic_id}")


@mcp.tool()
def create_topic(
    title: str,
    parent_id: Optional[str] = None,
    description: str = "",
    status: str = "TO_LEARN",
    is_daily_focus: bool = False,
) -> dict[str, Any]:
    """Crea un nuevo tema o subtema dentro de la rama indicada por parent_id."""
    return _request(
        "POST",
        "/topics",
        json_body={
            "title": title,
            "parent_id": parent_id,
            "description": description,
            "status": status,
            "is_daily_focus": is_daily_focus,
        },
    )


@mcp.tool()
def add_references(
    topic_id: str,
    references: list[dict[str, Any]],
) -> dict[str, Any]:
    """Agrega una o varias fuentes de estudio a un tema (deduplicando por URL/nombre).

    Cada elemento en `references` acepta:
    - title (str, requerido): título corto de la fuente
    - url (str, requerido): URL (http/https) o nombre de archivo si ref_type == "PDF"
    - ref_type (str): YOUTUBE | LLM_CHAT | PDF | WEB | DOC | VIDEO | BOOK | COURSE | OTHER
    - note (str, opcional): pista de 1 línea (ej. "min 14:20", "prompt sobre índices")
    """
    return _request(
        "POST",
        f"/topics/{topic_id}/references/batch",
        json_body={"references": references},
    )


@mcp.tool()
def mark_reference_progress(
    ref_id: str,
    is_completed: Optional[bool] = None,
    note: Optional[str] = None,
) -> dict[str, Any]:
    """Marca una referencia como completada/pendiente o actualiza su nota corta."""
    body: dict[str, Any] = {}
    if is_completed is not None:
        body["is_completed"] = is_completed
    if note is not None:
        body["note"] = note
    return _request("PATCH", f"/references/{ref_id}", json_body=body)


@mcp.tool()
def log_study_session(
    topic_id: str,
    mark_learning: bool = True,
    keep_daily_focus: Optional[bool] = None,
) -> dict[str, Any]:
    """Registra una sesión de estudio hoy en el tema y opcionalmente lo pasa a LEARNING."""
    body: dict[str, Any] = {"mark_learning": mark_learning}
    if keep_daily_focus is not None:
        body["keep_daily_focus"] = keep_daily_focus
    return _request("POST", f"/topics/{topic_id}/study-checkin", json_body=body)


if __name__ == "__main__":
    mcp.run(transport="stdio")
