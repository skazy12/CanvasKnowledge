from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field, field_validator, model_validator


class TopicStatus(str, Enum):
    TO_LEARN = "TO_LEARN"
    LEARNING = "LEARNING"
    LEARNED = "LEARNED"


class ReferenceType(str, Enum):
    DOC = "DOC"
    VIDEO = "VIDEO"
    YOUTUBE = "YOUTUBE"
    LLM_CHAT = "LLM_CHAT"
    PDF = "PDF"
    WEB = "WEB"
    BOOK = "BOOK"
    COURSE = "COURSE"
    OTHER = "OTHER"


def _validate_reference_location(value: str, ref_type: Optional[ReferenceType]) -> str:
    lower = value.lower()
    if lower.startswith(("javascript:", "data:", "vbscript:")):
        raise ValueError("Esquema no permitido en la referencia")
    if ref_type == ReferenceType.PDF:
        return value
    if lower.startswith(("http://", "https://", "/")):
        return value
    raise ValueError("La URL debe iniciar con http://, https:// o / (para PDFs puedes escribir el nombre del archivo)")


class TopicCreate(BaseModel):
    parent_id: Optional[str] = None
    title: str = Field(..., min_length=1, max_length=140)
    description: str = Field(default="", max_length=400)
    status: TopicStatus = TopicStatus.TO_LEARN
    cheat_sheet: str = Field(default="", max_length=8000)
    is_daily_focus: bool = False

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
    is_daily_focus: Optional[bool] = None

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
    note: str = Field(default="", max_length=280)
    is_completed: bool = False

    @field_validator("title", "url")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El campo no puede estar vacío")
        return cleaned

    @model_validator(mode="after")
    def validate_location(self) -> "ReferenceCreate":
        self.url = _validate_reference_location(self.url, self.ref_type)
        self.note = self.note.strip()
        return self


class ReferenceUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    url: Optional[str] = Field(default=None, min_length=1, max_length=1000)
    ref_type: Optional[ReferenceType] = None
    note: Optional[str] = Field(default=None, max_length=280)
    is_completed: Optional[bool] = None

    @field_validator("title", "url")
    @classmethod
    def strip_optional_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El campo no puede estar vacío")
        return cleaned


class ReferenceBatchCreate(BaseModel):
    references: list[ReferenceCreate] = Field(..., min_length=1, max_length=50)


class ReferenceOut(BaseModel):
    id: str
    topic_id: str
    title: str
    url: str
    ref_type: ReferenceType
    note: str = ""
    is_completed: bool = False
    created_at: str


class ReferenceBatchResult(BaseModel):
    added: list[ReferenceOut] = Field(default_factory=list)
    skipped_urls: list[str] = Field(default_factory=list)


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
    is_daily_focus: bool = False
    last_studied_at: Optional[str] = None
    study_count: int = 0
    children_count: int
    references_count: int
    completed_references_count: int = 0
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


class TopicSearchHit(BaseModel):
    id: str
    parent_id: Optional[str]
    title: str
    description: str
    status: TopicStatus
    is_daily_focus: bool
    references_count: int
    completed_references_count: int
    breadcrumb: list[BreadcrumbItem] = Field(default_factory=list)


class StudyCheckinRequest(BaseModel):
    mark_learning: bool = True
    keep_daily_focus: Optional[bool] = None


class TopicDetail(TopicSummary):
    cheat_sheet: str
    breadcrumb: list[BreadcrumbItem] = Field(default_factory=list)
    children: list[TopicSummary] = Field(default_factory=list)
    references: list[ReferenceOut] = Field(default_factory=list)
    descendants_count: int = 0
