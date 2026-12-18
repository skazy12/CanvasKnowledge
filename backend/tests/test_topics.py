from pathlib import Path
from fastapi.testclient import TestClient

from app.main import create_app


def make_client(tmp_path: Path) -> TestClient:
    db_file = tmp_path / "test_canvas.db"
    app = create_app(db_path=db_file, static_dir=tmp_path / "no_static")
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
