from datetime import datetime, timezone
import sqlite3
import uuid
from typing import Optional

from .schemas import (
    BreadcrumbItem,
    KanbanCard,
    ReferenceBatchCreate,
    ReferenceBatchResult,
    ReferenceCreate,
    ReferenceOut,
    ReferenceType,
    ReferenceUpdate,
    StudyCheckinRequest,
    TopicCreate,
    TopicDetail,
    TopicSearchHit,
    TopicStatus,
    TopicSummary,
    TopicTreeNode,
    TopicUpdate,
    _validate_reference_location,
)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _new_id() -> str:
    return uuid.uuid4().hex[:12]


class TopicRepository:
    def __init__(self, conn: sqlite3.Connection) -> None:
        self.conn = conn

    def _fetch_all_rows(self) -> tuple[list[sqlite3.Row], dict[str, tuple[int, int]]]:
        topics = self.conn.execute(
            """
            SELECT id, parent_id, title, description, status, cheat_sheet, position,
                   is_daily_focus, last_studied_at, study_count, created_at, updated_at
            FROM topics
            ORDER BY position ASC, created_at ASC
            """
        ).fetchall()
        ref_rows = self.conn.execute(
            """
            SELECT topic_id,
                   COUNT(*) AS cnt,
                   COALESCE(SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END), 0) AS completed_cnt
            FROM topic_references
            GROUP BY topic_id
            """
        ).fetchall()
        ref_stats = {
            row["topic_id"]: (int(row["cnt"]), int(row["completed_cnt"]))
            for row in ref_rows
        }
        return topics, ref_stats

    def _build_node_map(self) -> tuple[dict[str, TopicTreeNode], list[TopicTreeNode]]:
        rows, ref_stats = self._fetch_all_rows()
        children_by_parent: dict[Optional[str], list[sqlite3.Row]] = {}
        for row in rows:
            children_by_parent.setdefault(row["parent_id"], []).append(row)

        nodes: dict[str, TopicTreeNode] = {}

        def build(row: sqlite3.Row) -> TopicTreeNode:
            child_rows = children_by_parent.get(row["id"], [])
            built_children = [build(child) for child in child_rows]

            if not built_children:
                total_leaves = 1
                learned_leaves = 1 if row["status"] == TopicStatus.LEARNED.value else 0
                learning_leaves = 1 if row["status"] == TopicStatus.LEARNING.value else 0
            else:
                total_leaves = sum(c.total_leaves for c in built_children)
                learned_leaves = sum(c.learned_leaves for c in built_children)
                learning_leaves = sum(c.learning_leaves for c in built_children)

            progress_pct = round((learned_leaves / total_leaves) * 100) if total_leaves else 0
            ref_count, completed_ref_count = ref_stats.get(row["id"], (0, 0))
            node = TopicTreeNode(
                id=row["id"],
                parent_id=row["parent_id"],
                title=row["title"],
                description=row["description"],
                status=TopicStatus(row["status"]),
                position=row["position"],
                is_daily_focus=bool(row["is_daily_focus"]),
                last_studied_at=row["last_studied_at"],
                study_count=int(row["study_count"]),
                children_count=len(built_children),
                references_count=ref_count,
                completed_references_count=completed_ref_count,
                has_cheat_sheet=bool(row["cheat_sheet"].strip()),
                total_leaves=total_leaves,
                learned_leaves=learned_leaves,
                learning_leaves=learning_leaves,
                progress_pct=progress_pct,
                created_at=row["created_at"],
                updated_at=row["updated_at"],
                children=built_children,
            )
            nodes[node.id] = node
            return node

        roots = [build(r) for r in children_by_parent.get(None, [])]
        return nodes, roots

    def get_tree(self, root_id: Optional[str] = None) -> list[TopicTreeNode]:
        nodes, roots = self._build_node_map()
        if root_id is None:
            return roots
        target = nodes.get(root_id)
        if not target:
            raise KeyError("Tema no encontrado")
        return [target]

    def _get_breadcrumb(self, topic_id: str, nodes: dict[str, TopicTreeNode]) -> list[BreadcrumbItem]:
        trail: list[BreadcrumbItem] = []
        current_id = nodes[topic_id].parent_id if topic_id in nodes else None
        visited: set[str] = set()
        while current_id and current_id in nodes and current_id not in visited:
            visited.add(current_id)
            parent = nodes[current_id]
            trail.append(BreadcrumbItem(id=parent.id, title=parent.title))
            current_id = parent.parent_id
        trail.reverse()
        return trail

    def get_kanban(
        self,
        root_id: Optional[str] = None,
        leaves_only: bool = True,
        query: Optional[str] = None,
    ) -> list[KanbanCard]:
        nodes, roots = self._build_node_map()
        if root_id is not None and root_id not in nodes:
            raise KeyError("Tema raíz no encontrado")

        scoped_nodes: list[TopicTreeNode] = []

        def collect(node: TopicTreeNode) -> None:
            scoped_nodes.append(node)
            for child in node.children:
                collect(child)

        if root_id is not None:
            collect(nodes[root_id])
        else:
            for root in roots:
                collect(root)

        needle = query.strip().lower() if query else ""
        cards: list[KanbanCard] = []
        for node in scoped_nodes:
            if leaves_only and node.children_count > 0:
                continue
            breadcrumb = self._get_breadcrumb(node.id, nodes)
            if needle:
                haystack = " ".join(
                    [node.title, node.description, *(b.title for b in breadcrumb)]
                ).lower()
                if needle not in haystack:
                    continue
            cards.append(
                KanbanCard(
                    **node.model_dump(exclude={"children"}),
                    breadcrumb=breadcrumb,
                )
            )
        return cards

    def search_topics(self, query: str = "", limit: int = 25) -> list[TopicSearchHit]:
        nodes, _ = self._build_node_map()
        needle = query.strip().lower()
        hits: list[TopicSearchHit] = []
        for node in nodes.values():
            breadcrumb = self._get_breadcrumb(node.id, nodes)
            if needle:
                haystack = " ".join(
                    [node.title, node.description, *(b.title for b in breadcrumb)]
                ).lower()
                if needle not in haystack:
                    continue
            hits.append(
                TopicSearchHit(
                    id=node.id,
                    parent_id=node.parent_id,
                    title=node.title,
                    description=node.description,
                    status=node.status,
                    is_daily_focus=node.is_daily_focus,
                    references_count=node.references_count,
                    completed_references_count=node.completed_references_count,
                    breadcrumb=breadcrumb,
                )
            )
        hits.sort(
            key=lambda h: (
                0 if needle and needle == h.title.lower() else 1,
                0 if h.is_daily_focus else 1,
                h.title.lower(),
            )
        )
        return hits[:limit]

    def get_study_today(self) -> list[KanbanCard]:
        nodes, _ = self._build_node_map()
        selected: list[KanbanCard] = []
        for node in nodes.values():
            is_active_leaf = node.children_count == 0 and node.status == TopicStatus.LEARNING
            if node.is_daily_focus or is_active_leaf:
                selected.append(
                    KanbanCard(
                        **node.model_dump(exclude={"children"}),
                        breadcrumb=self._get_breadcrumb(node.id, nodes),
                    )
                )
        selected.sort(
            key=lambda c: (
                0 if c.is_daily_focus else 1,
                0 if c.last_studied_at is None else 1,
                c.last_studied_at or "",
                c.position,
            )
        )
        return selected

    def get_topic_detail(self, topic_id: str) -> TopicDetail:
        row = self.conn.execute(
            "SELECT * FROM topics WHERE id = ?", (topic_id,)
        ).fetchone()
        if not row:
            raise KeyError("Tema no encontrado")

        nodes, _ = self._build_node_map()
        node = nodes[topic_id]
        breadcrumb = self._get_breadcrumb(topic_id, nodes)

        ref_rows = self.conn.execute(
            """
            SELECT id, topic_id, title, url, ref_type, note, is_completed, created_at
            FROM topic_references
            WHERE topic_id = ?
            ORDER BY is_completed ASC, created_at DESC
            """,
            (topic_id,),
        ).fetchall()
        references = [
            ReferenceOut(
                id=r["id"],
                topic_id=r["topic_id"],
                title=r["title"],
                url=r["url"],
                ref_type=ReferenceType(r["ref_type"]),
                note=r["note"],
                is_completed=bool(r["is_completed"]),
                created_at=r["created_at"],
            )
            for r in ref_rows
        ]

        def count_descendants(n: TopicTreeNode) -> int:
            return sum(1 + count_descendants(c) for c in n.children)

        children_summary = [
            TopicSummary(**c.model_dump(exclude={"children"})) for c in node.children
        ]

        return TopicDetail(
            **node.model_dump(exclude={"children"}),
            cheat_sheet=row["cheat_sheet"],
            breadcrumb=breadcrumb,
            children=children_summary,
            references=references,
            descendants_count=count_descendants(node),
        )

    def create_topic(self, payload: TopicCreate) -> TopicDetail:
        if payload.parent_id is not None:
            parent_exists = self.conn.execute(
                "SELECT 1 FROM topics WHERE id = ?", (payload.parent_id,)
            ).fetchone()
            if not parent_exists:
                raise KeyError("El tema padre especificado no existe")

        max_pos_row = self.conn.execute(
            "SELECT COALESCE(MAX(position), -1) AS max_pos FROM topics WHERE parent_id IS ?",
            (payload.parent_id,),
        ).fetchone()
        next_pos = int(max_pos_row["max_pos"]) + 1

        topic_id = _new_id()
        now = _now_iso()
        self.conn.execute(
            """
            INSERT INTO topics (
                id, parent_id, title, description, status, cheat_sheet,
                position, is_daily_focus, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                topic_id,
                payload.parent_id,
                payload.title,
                payload.description.strip(),
                payload.status.value,
                payload.cheat_sheet,
                next_pos,
                1 if payload.is_daily_focus else 0,
                now,
                now,
            ),
        )
        return self.get_topic_detail(topic_id)

    def _is_descendant(self, ancestor_id: str, candidate_id: str) -> bool:
        row = self.conn.execute(
            """
            WITH RECURSIVE descendants(id) AS (
                SELECT id FROM topics WHERE parent_id = ?
                UNION ALL
                SELECT t.id FROM topics t
                INNER JOIN descendants d ON t.parent_id = d.id
            )
            SELECT 1 FROM descendants WHERE id = ? LIMIT 1
            """,
            (ancestor_id, candidate_id),
        ).fetchone()
        return row is not None

    def update_topic(self, topic_id: str, payload: TopicUpdate) -> TopicDetail:
        existing = self.conn.execute(
            "SELECT * FROM topics WHERE id = ?", (topic_id,)
        ).fetchone()
        if not existing:
            raise KeyError("Tema no encontrado")

        updates: dict[str, object] = {}
        if payload.update_parent:
            new_parent = payload.parent_id
            if new_parent == topic_id:
                raise ValueError("Un tema no puede ser padre de sí mismo")
            if new_parent is not None:
                parent_exists = self.conn.execute(
                    "SELECT 1 FROM topics WHERE id = ?", (new_parent,)
                ).fetchone()
                if not parent_exists:
                    raise KeyError("El tema padre destino no existe")
                if self._is_descendant(topic_id, new_parent):
                    raise ValueError("No se puede mover un tema dentro de uno de sus subtemas")
            updates["parent_id"] = new_parent

        if payload.title is not None:
            updates["title"] = payload.title
        if payload.description is not None:
            updates["description"] = payload.description.strip()
        if payload.status is not None:
            updates["status"] = payload.status.value
        if payload.cheat_sheet is not None:
            updates["cheat_sheet"] = payload.cheat_sheet
        if payload.position is not None:
            updates["position"] = payload.position
        if payload.is_daily_focus is not None:
            updates["is_daily_focus"] = 1 if payload.is_daily_focus else 0

        if updates:
            updates["updated_at"] = _now_iso()
            set_clause = ", ".join(f"{col} = ?" for col in updates.keys())
            values = [*updates.values(), topic_id]
            self.conn.execute(
                f"UPDATE topics SET {set_clause} WHERE id = ?",
                values,
            )

        return self.get_topic_detail(topic_id)

    def study_checkin(self, topic_id: str, payload: StudyCheckinRequest) -> TopicDetail:
        existing = self.conn.execute(
            "SELECT status, study_count, is_daily_focus FROM topics WHERE id = ?",
            (topic_id,),
        ).fetchone()
        if not existing:
            raise KeyError("Tema no encontrado")

        now = _now_iso()
        new_status = existing["status"]
        if payload.mark_learning and existing["status"] == TopicStatus.TO_LEARN.value:
            new_status = TopicStatus.LEARNING.value
        new_focus = (
            (1 if payload.keep_daily_focus else 0)
            if payload.keep_daily_focus is not None
            else existing["is_daily_focus"]
        )
        self.conn.execute(
            """
            UPDATE topics
            SET last_studied_at = ?,
                study_count = ?,
                status = ?,
                is_daily_focus = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (
                now,
                int(existing["study_count"]) + 1,
                new_status,
                new_focus,
                now,
                topic_id,
            ),
        )
        return self.get_topic_detail(topic_id)

    def delete_topic(self, topic_id: str) -> None:
        cur = self.conn.execute("DELETE FROM topics WHERE id = ?", (topic_id,))
        if cur.rowcount == 0:
            raise KeyError("Tema no encontrado")

    def _insert_reference_row(self, topic_id: str, payload: ReferenceCreate) -> ReferenceOut:
        ref_id = _new_id()
        now = _now_iso()
        self.conn.execute(
            """
            INSERT INTO topic_references (id, topic_id, title, url, ref_type, note, is_completed, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                ref_id,
                topic_id,
                payload.title,
                payload.url,
                payload.ref_type.value,
                payload.note,
                1 if payload.is_completed else 0,
                now,
            ),
        )
        return ReferenceOut(
            id=ref_id,
            topic_id=topic_id,
            title=payload.title,
            url=payload.url,
            ref_type=payload.ref_type,
            note=payload.note,
            is_completed=payload.is_completed,
            created_at=now,
        )

    def add_reference(self, topic_id: str, payload: ReferenceCreate) -> ReferenceOut:
        exists = self.conn.execute(
            "SELECT 1 FROM topics WHERE id = ?", (topic_id,)
        ).fetchone()
        if not exists:
            raise KeyError("Tema no encontrado")

        dup = self.conn.execute(
            "SELECT 1 FROM topic_references WHERE topic_id = ? AND LOWER(url) = LOWER(?)",
            (topic_id, payload.url),
        ).fetchone()
        if dup:
            raise ValueError("Ya existe una referencia con esa URL o nombre en este tema")

        return self._insert_reference_row(topic_id, payload)

    def add_references_batch(
        self, topic_id: str, payload: ReferenceBatchCreate
    ) -> ReferenceBatchResult:
        exists = self.conn.execute(
            "SELECT 1 FROM topics WHERE id = ?", (topic_id,)
        ).fetchone()
        if not exists:
            raise KeyError("Tema no encontrado")

        existing_rows = self.conn.execute(
            "SELECT LOWER(url) AS lower_url FROM topic_references WHERE topic_id = ?",
            (topic_id,),
        ).fetchall()
        seen_urls = {r["lower_url"] for r in existing_rows}

        added: list[ReferenceOut] = []
        skipped: list[str] = []
        for item in payload.references:
            key = item.url.lower()
            if key in seen_urls:
                skipped.append(item.url)
                continue
            seen_urls.add(key)
            added.append(self._insert_reference_row(topic_id, item))

        return ReferenceBatchResult(added=added, skipped_urls=skipped)

    def update_reference(self, ref_id: str, payload: ReferenceUpdate) -> ReferenceOut:
        existing = self.conn.execute(
            "SELECT * FROM topic_references WHERE id = ?", (ref_id,)
        ).fetchone()
        if not existing:
            raise KeyError("Referencia no encontrada")

        next_type = payload.ref_type or ReferenceType(existing["ref_type"])
        next_url = payload.url if payload.url is not None else existing["url"]
        validated_url = _validate_reference_location(next_url, next_type)

        updates: dict[str, object] = {}
        if payload.title is not None:
            updates["title"] = payload.title
        if payload.url is not None:
            updates["url"] = validated_url
        if payload.ref_type is not None:
            updates["ref_type"] = payload.ref_type.value
        if payload.note is not None:
            updates["note"] = payload.note.strip()
        if payload.is_completed is not None:
            updates["is_completed"] = 1 if payload.is_completed else 0

        if updates:
            set_clause = ", ".join(f"{col} = ?" for col in updates.keys())
            self.conn.execute(
                f"UPDATE topic_references SET {set_clause} WHERE id = ?",
                [*updates.values(), ref_id],
            )

        updated = self.conn.execute(
            "SELECT * FROM topic_references WHERE id = ?", (ref_id,)
        ).fetchone()
        return ReferenceOut(
            id=updated["id"],
            topic_id=updated["topic_id"],
            title=updated["title"],
            url=updated["url"],
            ref_type=ReferenceType(updated["ref_type"]),
            note=updated["note"],
            is_completed=bool(updated["is_completed"]),
            created_at=updated["created_at"],
        )

    def delete_reference(self, ref_id: str) -> None:
        cur = self.conn.execute("DELETE FROM topic_references WHERE id = ?", (ref_id,))
        if cur.rowcount == 0:
            raise KeyError("Referencia no encontrada")

    def count_topics(self) -> int:
        row = self.conn.execute("SELECT COUNT(*) AS cnt FROM topics").fetchone()
        return int(row["cnt"])

    def export_all(self) -> dict[str, object]:
        topics = [
            dict(r)
            for r in self.conn.execute(
                "SELECT * FROM topics ORDER BY position ASC, created_at ASC"
            ).fetchall()
        ]
        references = [
            dict(r)
            for r in self.conn.execute(
                "SELECT * FROM topic_references ORDER BY created_at ASC"
            ).fetchall()
        ]
        return {
            "exported_at": _now_iso(),
            "topics": topics,
            "references": references,
        }
