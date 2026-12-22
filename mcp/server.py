import os
from typing import Any, Literal, Optional

import httpx
from mcp.server.fastmcp import FastMCP

API_URL = os.getenv("CANVAS_API_URL", "http://127.0.0.1:8080").rstrip("/")
API_TOKEN = os.getenv("CANVAS_API_TOKEN", "").strip()

mcp = FastMCP(
    "CanvasKnowledge",
    instructions=(
        "Servidor MCP con control completo sobre CanvasKnowledge: temas, subtemas, "
        "chuletas Markdown, referencias/fuentes (YouTube, chats de LLMs, webs, docs y nombres de PDFs), "
        "tablero Kanban, cola diaria de estudio y respaldos JSON. "
        "Antes de crear un tema, busca si ya existe con search_topics o list_curriculum_tree. "
        "Al editar chuletas existentes, prefiere update_cheat_sheet con mode='append' salvo que el usuario pida reemplazarla. "
        "Pide confirmación explícita antes de llamar delete_topic con confirm=True."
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
def health_check() -> dict[str, Any]:
    """Verifica conectividad, versión y estado de la base de datos de CanvasKnowledge."""
    return _request("GET", "/health")


@mcp.tool()
def list_curriculum_tree(root_id: Optional[str] = None) -> list[dict[str, Any]]:
    """Lista el árbol jerárquico completo de temas (o desde un root_id específico)."""
    params = {"root_id": root_id} if root_id else None
    return _request("GET", "/topics/tree", params=params)


@mcp.tool()
def get_kanban_board(
    root_id: Optional[str] = None,
    leaves_only: bool = True,
    query: Optional[str] = None,
) -> list[dict[str, Any]]:
    """Lista las tarjetas del tablero Kanban, opcionalmente filtradas por rama, hojas o texto."""
    params: dict[str, Any] = {"leaves_only": leaves_only}
    if root_id:
        params["root_id"] = root_id
    if query and query.strip():
        params["q"] = query.strip()
    return _request("GET", "/kanban", params=params)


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
    """Obtiene el detalle completo de un tema, su chuleta, subtemas y referencias actuales."""
    return _request("GET", f"/topics/{topic_id}")


@mcp.tool()
def create_topic(
    title: str,
    parent_id: Optional[str] = None,
    description: str = "",
    status: str = "TO_LEARN",
    cheat_sheet: str = "",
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
            "cheat_sheet": cheat_sheet,
            "is_daily_focus": is_daily_focus,
        },
    )


@mcp.tool()
def update_topic(
    topic_id: str,
    title: Optional[str] = None,
    description: Optional[str] = None,
    status: Optional[str] = None,
    cheat_sheet: Optional[str] = None,
    is_daily_focus: Optional[bool] = None,
    position: Optional[int] = None,
    parent_id: Optional[str] = None,
    move_to_root: bool = False,
) -> dict[str, Any]:
    """Actualiza propiedades de un tema o lo mueve de rama.

    - status: TO_LEARN | LEARNING | LEARNED
    - parent_id: mueve el tema bajo otro padre (o usa move_to_root=True para moverlo a raíz)
    """
    body: dict[str, Any] = {}
    if title is not None:
        body["title"] = title
    if description is not None:
        body["description"] = description
    if status is not None:
        body["status"] = status
    if cheat_sheet is not None:
        body["cheat_sheet"] = cheat_sheet
    if is_daily_focus is not None:
        body["is_daily_focus"] = is_daily_focus
    if position is not None:
        body["position"] = position
    if move_to_root:
        body["update_parent"] = True
        body["parent_id"] = None
    elif parent_id is not None:
        body["update_parent"] = True
        body["parent_id"] = parent_id
    return _request("PATCH", f"/topics/{topic_id}", json_body=body)


@mcp.tool()
def update_cheat_sheet(
    topic_id: str,
    content: str,
    mode: Literal["append", "replace"] = "append",
) -> dict[str, Any]:
    """Actualiza la chuleta rápida Markdown de un tema.

    - mode='append' (por defecto): conserva lo que ya existe y añade `content` al final.
    - mode='replace': reemplaza toda la chuleta con `content`.
    """
    final_content = content
    if mode == "append":
        detail = _request("GET", f"/topics/{topic_id}")
        existing = (detail.get("cheat_sheet") or "").rstrip()
        addition = content.strip()
        if existing and addition:
            final_content = f"{existing}\n\n{addition}"
        elif existing:
            final_content = existing
        else:
            final_content = addition
    return _request(
        "PATCH",
        f"/topics/{topic_id}",
        json_body={"cheat_sheet": final_content},
    )


@mcp.tool()
def delete_topic(topic_id: str, confirm: bool = False) -> dict[str, Any]:
    """Elimina un tema y todos sus subtemas/referencias en cascada. Requiere confirm=True."""
    if not confirm:
        raise ValueError(
            "Operación destructiva: confirma explícitamente pasando confirm=True para eliminar el tema y sus subtemas."
        )
    return _request("DELETE", f"/topics/{topic_id}")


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
def update_reference(
    ref_id: str,
    title: Optional[str] = None,
    url: Optional[str] = None,
    ref_type: Optional[str] = None,
    note: Optional[str] = None,
    is_completed: Optional[bool] = None,
) -> dict[str, Any]:
    """Actualiza cualquier campo de una referencia existente (título, URL/nombre, tipo, nota o completado)."""
    body: dict[str, Any] = {}
    if title is not None:
        body["title"] = title
    if url is not None:
        body["url"] = url
    if ref_type is not None:
        body["ref_type"] = ref_type
    if note is not None:
        body["note"] = note
    if is_completed is not None:
        body["is_completed"] = is_completed
    return _request("PATCH", f"/references/{ref_id}", json_body=body)


@mcp.tool()
def mark_reference_progress(
    ref_id: str,
    is_completed: Optional[bool] = None,
    note: Optional[str] = None,
) -> dict[str, Any]:
    """Atajo para marcar una referencia como completada/pendiente o actualizar su nota corta."""
    return update_reference(ref_id=ref_id, is_completed=is_completed, note=note)


@mcp.tool()
def delete_reference(ref_id: str) -> dict[str, Any]:
    """Elimina una referencia específica por su ref_id."""
    return _request("DELETE", f"/references/{ref_id}")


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


@mcp.tool()
def export_curriculum() -> dict[str, Any]:
    """Exporta todo el temario y sus referencias en formato JSON (respaldo completo)."""
    return _request("GET", "/export")


if __name__ == "__main__":
    mcp.run(transport="stdio")
