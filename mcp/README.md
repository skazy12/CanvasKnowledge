# CanvasKnowledge MCP (Curador de Fuentes por Lenguaje Natural)

Servidor MCP ligero (`stdio`) en Python que conecta **Antigravity** o **Codex** con tu instancia de `CanvasKnowledge` en Fedora (o local), sin añadir contenedores ni bases de datos extra.

## 1. Instalación rápida (en tu PC Windows)

```powershell
cd d:\server_fedora\projects\CanvasKnowledge\mcp
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

## 2. Configuración en Antigravity (`mcp_config.json`)

Agrega esta entrada en la configuración de servidores MCP de Antigravity (reemplazando `<IP_DEL_SERVIDOR_FEDORA>` y tu token si activaste `CANVAS_API_TOKEN`):

```json
{
  "mcpServers": {
    "canvasknowledge": {
      "command": "D:\\server_fedora\\projects\\CanvasKnowledge\\mcp\\.venv\\Scripts\\python.exe",
      "args": [
        "D:\\server_fedora\\projects\\CanvasKnowledge\\mcp\\server.py"
      ],
      "env": {
        "CANVAS_API_URL": "http://<IP_DEL_SERVIDOR_FEDORA>:8080",
        "CANVAS_API_TOKEN": "tu_token_seguro_aqui"
      }
    }
  }
}
```

## 3. Configuración en Codex CLI

```powershell
codex mcp add canvasknowledge `
  --env CANVAS_API_URL=http://<IP_DEL_SERVIDOR_FEDORA>:8080 `
  --env CANVAS_API_TOKEN=tu_token_seguro_aqui `
  -- D:\server_fedora\projects\CanvasKnowledge\mcp\.venv\Scripts\python.exe D:\server_fedora\projects\CanvasKnowledge\mcp\server.py
```

## 4. Herramientas disponibles (control total)

- **Temas y subtemas:** `list_curriculum_tree`, `search_topics`, `get_topic_details`, `create_topic`, `update_topic` (editar, cambiar estado o mover de rama), `delete_topic` (requiere `confirm=True`).
- **Chuletas Markdown:** `update_cheat_sheet` (modos `append` para añadir sin borrar tus notas manuales, o `replace`).
- **Fuentes / Referencias:** `add_references` (en lote con deduplicación), `update_reference`, `mark_reference_progress`, `delete_reference`.
- **Estudio diario y tablero:** `get_study_today`, `log_study_session`, `get_kanban_board`.
- **Respaldo y salud:** `export_curriculum`, `health_check`.

## 5. Ejemplos de uso en lenguaje natural

- *"Revisa mi árbol en CanvasKnowledge, busca 2 videos de YouTube y la documentación oficial sobre particionamiento en Kafka y agrégalos al subtema correspondiente."*
- *"Guarda este chat de DeepSeek en mi tema de Window Functions: `https://chat.deepseek.com/...`"*
- *"Agrega el PDF `ddia-cap11-streaming.pdf` como referencia de lectura en el tema de Streaming."*
- *"Registra que hoy estudié el tema de EC2 y marca como visto el video introductorio."*
