# Despliegue en Fedora Linux (Contenedor Docker en Red Local)

Esta guía sigue el protocolo de seguridad del HomeLab:
- **Sin exponer a Internet** (solo accesible en tu red local LAN).
- **SELinux activo en modo `Enforcing`** (usando volumen nombrado de Docker para evitar conflictos de etiquetas).
- **`firewalld` endurecido en zona `public`** abriendo únicamente `8080/tcp`.
- **Consumo acotado** (`mem_limit: 256m` dentro de los 8 GB de RAM del ASUS K541U).

---

## 1. Preparar Docker en Fedora (si aún no está instalado)

En **sesión SSH en Fedora**:

```bash
# Verificar si Docker ya está instalado
docker --version
docker compose version
```

Si no está instalado, instala el motor oficial de Docker en Fedora:

```bash
sudo dnf -y install dnf-plugins-core
sudo dnf-3 config-manager --add-repo https://download.docker.com/linux/fedora/docker-ce.repo
sudo dnf -y install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
```

> Cierra la sesión SSH y vuelve a entrar para que el grupo `docker` aplique sin usar `sudo`.

---

## 2. Clonar el proyecto desde GitHub

En **sesión SSH en Fedora** (usando `/srv/homelab` o tu carpeta de trabajo aprobada):

```bash
sudo mkdir -p /srv/homelab
sudo chown -R $USER:$USER /srv/homelab
cd /srv/homelab
git clone https://github.com/skazy12/CanvasKnowledge.git
cd CanvasKnowledge
```

---

## 3. Configurar token opcional y levantar el contenedor

*(Opcional pero recomendado en LAN)* Crea un archivo `.env` en `/srv/homelab/CanvasKnowledge` a partir de `.env.example` para proteger las escrituras con Bearer token:

```bash
cp .env.example .env
# Edita .env y asigna un valor seguro a CANVAS_API_TOKEN
```

Construye y levanta el contenedor:

```bash
docker compose up -d --build
```

Validar estado, salud y consumo de memoria:

```bash
docker ps
docker stats --no-stream canvas-knowledge
curl -s http://127.0.0.1:8080/api/v1/health
```

---

## 4. Abrir el puerto 8080 solo en `firewalld` (para entrar desde tu laptop Windows)

```bash
sudo firewall-cmd --zone=public --add-port=8080/tcp --permanent
sudo firewall-cmd --reload
sudo firewall-cmd --zone=public --list-ports
```

---

## 5. Acceder desde Windows

En el navegador de tu laptop Windows, abre:

`http://<IP_DEL_SERVIDOR_FEDORA>:8080`

*(Si quieres cargar el temario guía inicial de AWS, Ingeniería de Datos, Arquitectura e Inglés C1, pulsa **"Cargar guía"** en la barra superior).*

---

## 6. Actualizar desde GitHub cuando hagas mejoras

```bash
cd /srv/homelab/CanvasKnowledge
git pull
docker compose up -d --build
```

## 7. Respaldo y reversión

- **Respaldo rápido desde la UI:** Botón de descarga JSON en la barra superior.
- **Respaldo de volumen SQLite:** `docker run --rm -v canvasknowledge_canvas_knowledge_data:/data -v $(pwd):/backup alpine tar czf /backup/canvas-db-backup.tar.gz -C /data .`
- **Revertir apertura de firewall:** `sudo firewall-cmd --zone=public --remove-port=8080/tcp --permanent && sudo firewall-cmd --reload`
- **Detener app sin borrar datos:** `docker compose down`
