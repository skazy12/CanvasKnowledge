import sqlite3

from .repository import TopicRepository
from .schemas import ReferenceCreate, ReferenceType, TopicCreate, TopicStatus


def seed_sample_curriculum(conn: sqlite3.Connection) -> int:
    """Inserta un temario inicial realista solo si la base de datos está vacía."""
    repo = TopicRepository(conn)
    if repo.count_topics() > 0:
        return 0

    def add(
        title: str,
        parent_id: str | None = None,
        description: str = "",
        status: TopicStatus = TopicStatus.TO_LEARN,
        cheat_sheet: str = "",
        refs: list[tuple[str, str, ReferenceType]] | None = None,
    ) -> str:
        created = repo.create_topic(
            TopicCreate(
                parent_id=parent_id,
                title=title,
                description=description,
                status=status,
                cheat_sheet=cheat_sheet,
            )
        )
        for ref_title, ref_url, ref_type in refs or []:
            repo.add_reference(
                created.id,
                ReferenceCreate(title=ref_title, url=ref_url, ref_type=ref_type),
            )
        return created.id

    # 1. AWS Cloud
    aws = add(
        "AWS Cloud",
        description="Fundamentos de arquitectura cloud, seguridad, cómputo y almacenamiento.",
    )
    aws_sec = add("Identidad y Seguridad", parent_id=aws)
    add(
        "IAM: Roles vs Políticas",
        parent_id=aws_sec,
        description="Principio de menor privilegio y credenciales temporales.",
        status=TopicStatus.LEARNED,
        cheat_sheet=(
            "- **Usuario / Grupo:** Identidad humana permanente.\n"
            "- **Rol (STS):** Identidad temporal asumible por EC2, Lambda o usuarios.\n"
            "- **Regla de oro:** Explicit `Deny` siempre gana a `Allow`."
        ),
        refs=[
            (
                "AWS IAM User Guide",
                "https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html",
                ReferenceType.DOC,
            )
        ],
    )
    add(
        "VPC, Subredes y Security Groups",
        parent_id=aws_sec,
        description="Aislamiento de red, NAT Gateway y firewalls con estado.",
        status=TopicStatus.LEARNING,
        cheat_sheet=(
            "- **Security Group:** Stateful (permitir entrada permite respuesta).\n"
            "- **NACL:** Stateless (evalúa entrada y salida por separado)."
        ),
        refs=[
            (
                "AWS VPC Documentation",
                "https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html",
                ReferenceType.DOC,
            )
        ],
    )
    aws_storage = add("Almacenamiento", parent_id=aws)
    add(
        "S3: Clases de Almacenamiento y Lifecycle",
        parent_id=aws_storage,
        description="Standard, IA, Glacier y reglas automáticas de expiración.",
        status=TopicStatus.TO_LEARN,
        refs=[
            (
                "Amazon S3 Storage Classes",
                "https://aws.amazon.com/s3/storage-classes/",
                ReferenceType.DOC,
            )
        ],
    )

    # 2. Ingeniería de Datos
    data = add(
        "Ingeniería de Datos",
        description="Pipelines ETL/ELT, modelado analítico y calidad de datos.",
    )
    data_sql = add("SQL Analítico y Modelado", parent_id=data)
    add(
        "Window Functions (OVER, PARTITION BY)",
        parent_id=data_sql,
        description="Rankings, acumulados y análisis de cohortes sin colapsar filas.",
        status=TopicStatus.LEARNED,
        cheat_sheet=(
            "- `ROW_NUMBER()` vs `RANK()` vs `DENSE_RANK()`.\n"
            "- `LAG() / LEAD()` para comparar contra fila anterior o siguiente."
        ),
        refs=[
            (
                "PostgreSQL Window Functions",
                "https://www.postgresql.org/docs/current/tutorial-window.html",
                ReferenceType.DOC,
            )
        ],
    )
    add(
        "Esquema Estrella y SCD Tipo 2",
        parent_id=data_sql,
        description="Tablas de hechos, dimensiones e historial de cambios.",
        status=TopicStatus.LEARNING,
        cheat_sheet=(
            "- **Fact Table:** Métricas cuantitativas y FKs.\n"
            "- **SCD Tipo 2:** `valid_from`, `valid_to`, `is_current` para conservar histórico."
        ),
    )
    add(
        "Contratos de Datos y Validación (Data Quality)",
        parent_id=data,
        description="Validar nulos, esquemas y unicidad antes de publicar.",
        status=TopicStatus.TO_LEARN,
    )

    # 3. Arquitectura de Software
    arch = add(
        "Arquitectura de Software",
        description="Patrones de diseño, desacoplamiento y escalabilidad.",
    )
    arch_pat = add("Patrones de Diseño", parent_id=arch)
    add(
        "Repository Pattern y Dependency Injection",
        parent_id=arch_pat,
        description="Separar lógica de negocio de la persistencia para facilitar pruebas.",
        status=TopicStatus.LEARNING,
        cheat_sheet=(
            "- El dominio define qué necesita.\n"
            "- La infraestructura implementa el acceso a SQLite/Postgres."
        ),
        refs=[
            (
                "Refactoring Guru — Patrones",
                "https://refactoring.guru/es/design-patterns",
                ReferenceType.DOC,
            )
        ],
    )
    add(
        "Idempotencia y Colas de Mensajes",
        parent_id=arch,
        description="Evitar efectos duplicados ante reintentos de red.",
        status=TopicStatus.TO_LEARN,
    )

    # 4. Inglés C1
    eng = add(
        "Inglés C1",
        description="Fluidez técnica, phrasal verbs profesionales y comprensión auditiva.",
    )
    add(
        "Phrasal Verbs para Reuniones Técnicas",
        parent_id=eng,
        description="Follow up, roll out, narrow down, iron out, wrap up.",
        status=TopicStatus.LEARNING,
        cheat_sheet=(
            "- **Narrow down:** Acotar la causa de un bug.\n"
            "- **Roll out:** Desplegar gradualmente a producción.\n"
            "- **Follow up:** Hacer seguimiento tras una reunión."
        ),
    )
    add(
        "Condicionales Mixtos y Discurso Indirecto",
        parent_id=eng,
        description="Explicar causas pasadas con impacto actual en arquitectura.",
        status=TopicStatus.TO_LEARN,
    )

    return repo.count_topics()
