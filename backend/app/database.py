import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from .config import DB_PATH


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS topics (
    id TEXT PRIMARY KEY,
    parent_id TEXT NULL REFERENCES topics(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'TO_LEARN' CHECK (status IN ('TO_LEARN', 'LEARNING', 'LEARNED')),
    cheat_sheet TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    is_daily_focus INTEGER NOT NULL DEFAULT 0,
    last_studied_at TEXT NULL,
    study_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_topics_parent_id ON topics(parent_id);
CREATE INDEX IF NOT EXISTS idx_topics_status ON topics(status);

CREATE TABLE IF NOT EXISTS topic_references (
    id TEXT PRIMARY KEY,
    topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    ref_type TEXT NOT NULL DEFAULT 'DOC' CHECK (
        ref_type IN ('DOC', 'VIDEO', 'YOUTUBE', 'LLM_CHAT', 'PDF', 'WEB', 'BOOK', 'COURSE', 'OTHER')
    ),
    note TEXT NOT NULL DEFAULT '',
    is_completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_references_topic_id ON topic_references(topic_id);
"""


def _migrate_schema(conn: sqlite3.Connection) -> None:
    topic_cols = {
        row["name"] for row in conn.execute("PRAGMA table_info(topics)").fetchall()
    }
    if "is_daily_focus" not in topic_cols:
        conn.execute("ALTER TABLE topics ADD COLUMN is_daily_focus INTEGER NOT NULL DEFAULT 0")
    if "last_studied_at" not in topic_cols:
        conn.execute("ALTER TABLE topics ADD COLUMN last_studied_at TEXT NULL")
    if "study_count" not in topic_cols:
        conn.execute("ALTER TABLE topics ADD COLUMN study_count INTEGER NOT NULL DEFAULT 0")

    ref_table_row = conn.execute(
        "SELECT sql FROM sqlite_master WHERE type='table' AND name='topic_references'"
    ).fetchone()
    ref_cols = {
        row["name"] for row in conn.execute("PRAGMA table_info(topic_references)").fetchall()
    }
    needs_ref_rebuild = ref_table_row is not None and "'LLM_CHAT'" not in (ref_table_row["sql"] or "")

    if needs_ref_rebuild:
        has_note = "note" in ref_cols
        has_completed = "is_completed" in ref_cols
        note_expr = "note" if has_note else "''"
        completed_expr = "is_completed" if has_completed else "0"
        conn.executescript(
            f"""
            CREATE TABLE topic_references_new (
                id TEXT PRIMARY KEY,
                topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                url TEXT NOT NULL,
                ref_type TEXT NOT NULL DEFAULT 'DOC' CHECK (
                    ref_type IN ('DOC', 'VIDEO', 'YOUTUBE', 'LLM_CHAT', 'PDF', 'WEB', 'BOOK', 'COURSE', 'OTHER')
                ),
                note TEXT NOT NULL DEFAULT '',
                is_completed INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );
            INSERT INTO topic_references_new (id, topic_id, title, url, ref_type, note, is_completed, created_at)
            SELECT id, topic_id, title, url, ref_type, {note_expr}, {completed_expr}, created_at
            FROM topic_references;
            DROP TABLE topic_references;
            ALTER TABLE topic_references_new RENAME TO topic_references;
            CREATE INDEX IF NOT EXISTS idx_references_topic_id ON topic_references(topic_id);
            """
        )
    else:
        if "note" not in ref_cols:
            conn.execute("ALTER TABLE topic_references ADD COLUMN note TEXT NOT NULL DEFAULT ''")
        if "is_completed" not in ref_cols:
            conn.execute(
                "ALTER TABLE topic_references ADD COLUMN is_completed INTEGER NOT NULL DEFAULT 0"
            )


def get_connection(db_path: Path | None = None) -> sqlite3.Connection:
    target = db_path or DB_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA synchronous = NORMAL;")
    return conn


def init_db(db_path: Path | None = None) -> None:
    conn = get_connection(db_path)
    try:
        conn.executescript(SCHEMA_SQL)
        _migrate_schema(conn)
        conn.commit()
    finally:
        conn.close()


@contextmanager
def db_session(db_path: Path | None = None) -> Iterator[sqlite3.Connection]:
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
