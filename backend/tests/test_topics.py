from pathlib import Path
from fastapi.testclient import TestClient

from app.main import create_app


def make_client(tmp_path: Path, api_token: str = "") -> TestClient:
    db_file = tmp_path / "test_canvas.db"
    app = create_app(
        db_path=db_file,
        static_dir=tmp_path / "no_static",
        api_token=api_token,
    )
    return TestClient(app)


def test_recursive_tree_and_progress_calculation(tmp_path: Path):
    client = make_client(tmp_path)

    # Create 4-level hierarchy: AWS -> Compute -> EC2 -> [Instances, Security Groups]
    aws = client.post("/api/v1/topics", json={"title": "AWS"}).json()
    compute = client.post(
        "/api/v1/topics", json={"title": "Cómputo", "parent_id": aws["id"]}
    ).json()
    ec2 = client.post(
        "/api/v1/topics", json={"title": "EC2", "parent_id": compute["id"]}
    ).json()
    inst = client.post(
        "/api/v1/topics",
        json={"title": "Tipos de Instancias", "parent_id": ec2["id"], "status": "LEARNED"},
    ).json()
    sg = client.post(
        "/api/v1/topics",
        json={"title": "Security Groups", "parent_id": ec2["id"], "status": "TO_LEARN"},
    ).json()

    tree = client.get("/api/v1/topics/tree").json()
    assert len(tree) == 1
    assert tree[0]["total_leaves"] == 2
    assert tree[0]["learned_leaves"] == 1
    assert tree[0]["progress_pct"] == 50

    # Mark second leaf as LEARNED -> parent progress becomes 100%
    res = client.patch(f"/api/v1/topics/{sg['id']}", json={"status": "LEARNED"})
    assert res.status_code == 200
    tree = client.get("/api/v1/topics/tree").json()
    assert tree[0]["progress_pct"] == 100

    # Kanban returns only leaves by default with full breadcrumb
    cards = client.get("/api/v1/kanban?leaves_only=true").json()
    assert len(cards) == 2
    titles = {c["title"] for c in cards}
    assert titles == {"Tipos de Instancias", "Security Groups"}
    assert [b["title"] for b in cards[0]["breadcrumb"]] == ["AWS", "Cómputo", "EC2"]
    assert inst["id"] != sg["id"]


def test_cycle_prevention_and_references_and_cascade_delete(tmp_path: Path):
    client = make_client(tmp_path)

    root = client.post("/api/v1/topics", json={"title": "Ingeniería de Datos"}).json()
    child = client.post(
        "/api/v1/topics", json={"title": "Pipelines", "parent_id": root["id"]}
    ).json()
    grandchild = client.post(
        "/api/v1/topics", json={"title": "Idempotencia", "parent_id": child["id"]}
    ).json()

    # Cannot move root under its own grandchild
    bad_move = client.patch(
        f"/api/v1/topics/{root['id']}",
        json={"update_parent": True, "parent_id": grandchild["id"]},
    )
    assert bad_move.status_code == 400

    # Add reference + cheat sheet
    ref_res = client.post(
        f"/api/v1/topics/{grandchild['id']}/references",
        json={
            "title": "Documentación Oficial",
            "url": "https://example.com/docs",
            "ref_type": "DOC",
        },
    )
    assert ref_res.status_code == 201
    ref_id = ref_res.json()["id"]

    client.patch(
        f"/api/v1/topics/{grandchild['id']}",
        json={"cheat_sheet": "- Clave idempotente en cada batch"},
    )
    detail = client.get(f"/api/v1/topics/{grandchild['id']}").json()
    assert len(detail["references"]) == 1
    assert "Clave idempotente" in detail["cheat_sheet"]

    # Delete reference
    del_ref = client.delete(f"/api/v1/references/{ref_id}")
    assert del_ref.status_code == 204

    # Cascade delete root removes entire subtree
    del_root = client.delete(f"/api/v1/topics/{root['id']}")
    assert del_root.status_code == 204
    assert client.get("/api/v1/topics/tree").json() == []


def test_seed_and_export(tmp_path: Path):
    client = make_client(tmp_path)
    seed_res = client.post("/api/v1/seed").json()
    assert seed_res["inserted_topics"] > 0

    # Second seed does nothing because DB is not empty
    seed_again = client.post("/api/v1/seed").json()
    assert seed_again["inserted_topics"] == 0

    exported = client.get("/api/v1/export").json()
    assert len(exported["topics"]) == seed_res["inserted_topics"]
    assert len(exported["references"]) >= 1


def test_study_focus_batch_refs_pdf_and_token_auth(tmp_path: Path):
    client = make_client(tmp_path, api_token="secret-homelab-token")

    assert client.get("/api/v1/health").json()["auth_required"] is True
    assert client.get("/api/v1/auth/status").json() == {"auth_required": True}
    unauth = client.post("/api/v1/topics", json={"title": "Kafka"})
    assert unauth.status_code == 401

    headers = {"Authorization": "Bearer secret-homelab-token"}
    assert client.post("/api/v1/auth/verify", headers=headers).status_code == 200

    kafka = client.post(
        "/api/v1/topics",
        json={"title": "Kafka", "is_daily_focus": True},
        headers=headers,
    ).json()
    part = client.post(
        "/api/v1/topics",
        json={"title": "Particionamiento", "parent_id": kafka["id"]},
        headers=headers,
    ).json()

    hits = client.get("/api/v1/topics/search?q=Particion").json()
    assert len(hits) == 1
    assert hits[0]["id"] == part["id"]
    assert [b["title"] for b in hits[0]["breadcrumb"]] == ["Kafka"]

    batch = client.post(
        f"/api/v1/topics/{part['id']}/references/batch",
        json={
            "references": [
                {
                    "title": "Designing Data-Intensive Applications",
                    "url": "ddia-cap11-streaming.pdf",
                    "ref_type": "PDF",
                    "note": "Cap 11: particiones y logs",
                },
                {
                    "title": "Chat DeepSeek sobre Kafka",
                    "url": "https://chat.deepseek.com/a/chat/s/123",
                    "ref_type": "LLM_CHAT",
                },
                {
                    "title": "Duplicado PDF",
                    "url": "ddia-cap11-streaming.pdf",
                    "ref_type": "PDF",
                },
            ]
        },
        headers=headers,
    )
    assert batch.status_code == 201
    batch_data = batch.json()
    assert len(batch_data["added"]) == 2
    assert batch_data["skipped_urls"] == ["ddia-cap11-streaming.pdf"]

    ref_id = batch_data["added"][0]["id"]
    updated_ref = client.patch(
        f"/api/v1/references/{ref_id}",
        json={"is_completed": True, "note": "Leído hasta pág 420"},
        headers=headers,
    )
    assert updated_ref.status_code == 200
    assert updated_ref.json()["is_completed"] is True
    assert updated_ref.json()["note"] == "Leído hasta pág 420"

    checkin = client.post(
        f"/api/v1/topics/{part['id']}/study-checkin",
        json={"mark_learning": True},
        headers=headers,
    )
    assert checkin.status_code == 200
    checkin_data = checkin.json()
    assert checkin_data["status"] == "LEARNING"
    assert checkin_data["study_count"] == 1
    assert checkin_data["completed_references_count"] == 1

    today = client.get("/api/v1/study/today").json()
    today_ids = {t["id"] for t in today}
    assert kafka["id"] in today_ids
    assert part["id"] in today_ids
