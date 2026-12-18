from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field, field_validator


class TopicStatus(str, Enum):
    TO_LEARN = "TO_LEARN"
    LEARNING = "LEARNING"
    LEARNED = "LEARNED"


class ReferenceType(str, Enum):
    DOC = "DOC"
    VIDEO = "VIDEO"
    BOOK = "BOOK"
    COURSE = "COURSE"
    OTHER = "OTHER"


class TopicCreate(BaseModel):
    parent_id: Optional[str] = None
    title: str = Field(..., min_length=1, max_length=140)
    description: str = Field(default="", max_length=400)
    status: TopicStatus = TopicStatus.TO_LEARN
    cheat_sheet: str = Field(default="", max_length=8000)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El título no puede estar vacío")
        return cleaned


class TopicUpdate(BaseModel):
    parent_id: Optional[str] = None
    update_parent: bool = False
    title: Optional[str] = Field(default=None, min_length=1, max_length=140)
    description: Optional[str] = Field(default=None, max_length=400)
    status: Optional[TopicStatus] = None
    cheat_sheet: Optional[str] = Field(default=None, max_length=8000)
    position: Optional[int] = Field(default=None, ge=0)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El título no puede estar vacío")
        return cleaned


class ReferenceCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    url: str = Field(..., min_length=1, max_length=1000)
    ref_type: ReferenceType = ReferenceType.DOC

    @field_validator("title", "url")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El campo no puede estar vacío")
        return cleaned

    @field_validator("url")
    @classmethod
    def validate_safe_url(cls, value: str) -> str:
        lower = value.lower()
        if lower.startswith(("http://", "https://", "/")):
            return value
        raise ValueError("La URL debe iniciar con http://, https:// o /")


class ReferenceOut(BaseModel):
    id: str
    topic_id: str
    title: str
    url: str
    ref_type: ReferenceType
    created_at: str


class BreadcrumbItem(BaseModel):
    id: str
    title: str


class TopicSummary(BaseModel):
    id: str
    parent_id: Optional[str]
    title: str
    description: str
    status: TopicStatus
    position: int
    children_count: int
    references_count: int
    has_cheat_sheet: bool
    total_leaves: int
    learned_leaves: int
    learning_leaves: int
    progress_pct: int
    created_at: str
    updated_at: str


class TopicTreeNode(TopicSummary):
    children: list["TopicTreeNode"] = Field(default_factory=list)


class KanbanCard(TopicSummary):
    breadcrumb: list[BreadcrumbItem] = Field(default_factory=list)


class TopicDetail(TopicSummary):
    cheat_sheet: str
    breadcrumb: list[BreadcrumbItem] = Field(default_factory=list)
    children: list[TopicSummary] = Field(default_factory=list)
    references: list[ReferenceOut] = Field(default_factory=list)
    descendants_count: int = 0
