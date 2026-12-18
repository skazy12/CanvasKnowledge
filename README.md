# CanvasKnowledge (v0.1)

Herramienta personal ligera para organizar temarios de estudio extensos (AWS, Ingeniería de Datos, Arquitectura de Software, Inglés C1, etc.) mediante un **árbol jerárquico infinito** conectado a un **tablero Kanban** (`Por aprender` | `Aprendiendo` | `Aprendido`) y una **vista Canvas**.

## Características v0.1

- **Subtemas infinitos (recursivos):** Divide cualquier tema en subtemas hasta llegar a unidades atómicas. El progreso (`%`) de las ramas padres se calcula automáticamente desde los nodos hoja.
- **Tablero Kanban + Mapa Canvas:** Arrastra tarjetas entre columnas, filtra por rama del temario o enfoca únicamente en temas finales (hojas).
- **Referencias concretas:** Guarda enlaces a documentación, videos, libros o cursos en cada nodo.
- **Chuleta rápida en Markdown:** Resumen corto y práctico por tema con vista previa y edición directa.
- **Respaldo portátil:** Base de datos SQLite en modo `WAL` + botón de exportación completa a JSON.
- **Preparado para v0.2:** Modelo limpio pensado para exponer un servidor **MCP** y una **bitácora de proyectos** en la siguiente versión.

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
