# CanvasKnowledge (v0.2)

Herramienta personal ligera para organizar temarios de estudio extensos (AWS, Ingeniería de Datos, Arquitectura de Software, Inglés C1, etc.) mediante un **árbol jerárquico infinito** conectado a una cola diaria **"Hoy"**, un **tablero Kanban** (`Por aprender` | `Aprendiendo` | `Aprendido`) y una **vista Canvas**.

## Características v0.2

- **Cola diaria "Hoy" + Check-in de estudio:** Marca temas en foco diario y registra sesiones de estudio para saber qué retomar cada día.
- **Subtemas infinitos (recursivos):** Divide cualquier tema en subtemas hasta llegar a unidades atómicas. El progreso (`%`) de las ramas padres se calcula automáticamente desde los nodos hoja.
- **Tablero Kanban + Mapa Canvas:** Arrastra tarjetas entre columnas, filtra por rama del temario o enfoca únicamente en temas finales (hojas).
- **Referencias multi-fuente con progreso:** Guarda enlaces a YouTube, chats de LLMs (ChatGPT/DeepSeek), webs, documentación, cursos o nombres de PDFs locales, con checkbox de completado y nota corta de 1 línea.
- **Chuleta rápida en Markdown:** Resumen corto y práctico editable manualmente conforme ganas dominio de cada tema.
- **MCP ligero para Antigravity / Codex:** Servidor `stdio` en [`mcp/`](mcp/README.md) para buscar temas y añadir fuentes por lenguaje natural sin copiar enlaces manualmente.
- **Token opcional (`CANVAS_API_TOKEN`):** Protege escrituras y respaldos cuando expones la app en tu red local.
- **Respaldo portátil:** Base de datos SQLite en modo `WAL` + exportación completa a JSON.

## Stack

- **Backend:** Python 3.12 + FastAPI + SQLite (`WITH RECURSIVE`)
- **Frontend:** React + TypeScript + Tailwind CSS v4 (Vite)
- **Contenedor:** Docker multi-stage (`~150 MB`, límite de RAM `256 MB`)

## Ejecución rápida con Docker

```bash
docker compose up -d --build
```

Accede en `http://localhost:8080` (o `http://<IP_DEL_SERVIDOR>:8080` en tu red local).
Ver guía completa de Fedora en [`deploy/fedora-docker-deploy.md`](deploy/fedora-docker-deploy.md).
