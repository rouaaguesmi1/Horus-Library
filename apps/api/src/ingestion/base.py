import re
import unicodedata
from abc import ABC, abstractmethod
from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field, model_validator


class RawPaper(BaseModel):
    title: str
    authors: List[str]
    year: Optional[int] = None
    abstract: str
    doi: Optional[str] = None
    arxiv_id: Optional[str] = None
    url: Optional[str] = None
    venue_or_journal: Optional[str] = None
    citation_count: int = 0
    # arXiv and PubMed publish no citation counts; their 0 means "unknown", not "uncited"
    citation_count_known: bool = True
    references: List[str] = []
    metadata: Dict[str, Any] = {}


WorkType = Literal["article", "review", "preprint"]


def _fold(text: str) -> str:
    """Lowercase and strip accents so 'Schmidhuber' matches 'schmidhüber'."""
    return "".join(c for c in unicodedata.normalize("NFKD", text.lower()) if not unicodedata.combining(c))


class SearchFilters(BaseModel):
    """Refinements a harvest can ask of every literature source."""
    year_from: Optional[int] = Field(default=None, ge=1500, le=2100)
    year_to: Optional[int] = Field(default=None, ge=1500, le=2100)
    min_citations: int = Field(default=0, ge=0)
    open_access: bool = False
    author: Optional[str] = Field(default=None, max_length=120)
    subject: Optional[str] = Field(default=None, max_length=120)
    work_type: Optional[WorkType] = None

    @model_validator(mode="after")
    def _clean(self):
        self.author = (self.author or "").strip() or None
        self.subject = (self.subject or "").strip() or None
        if self.year_from and self.year_to and self.year_from > self.year_to:
            self.year_from, self.year_to = self.year_to, self.year_from
        return self

    def is_active(self) -> bool:
        return any([self.year_from, self.year_to, self.min_citations, self.open_access,
                    self.author, self.subject, self.work_type])

    def describe(self) -> str:
        parts = []
        if self.year_from or self.year_to:
            parts.append(f"{self.year_from or '…'}–{self.year_to or '…'}")
        if self.min_citations:
            parts.append(f"≥{self.min_citations} citations")
        if self.open_access:
            parts.append("open access")
        if self.author:
            parts.append(f"author '{self.author}'")
        if self.subject:
            parts.append(f"subject '{self.subject}'")
        if self.work_type:
            parts.append(f"{self.work_type}s")
        return ", ".join(parts)

    def accepts(self, paper: RawPaper) -> bool:
        """Final check applied to every result, whatever the source managed to filter itself."""
        if self.year_from or self.year_to:
            if paper.year is None:
                return False
            if self.year_from and paper.year < self.year_from:
                return False
            if self.year_to and paper.year > self.year_to:
                return False
        if self.min_citations and paper.citation_count_known and paper.citation_count < self.min_citations:
            return False
        if self.open_access and paper.metadata.get("is_oa") is False:
            return False
        if self.author:
            wanted = [t for t in re.findall(r"\w+", _fold(self.author)) if len(t) > 1]
            names = _fold(" ".join(paper.authors))
            if wanted and not all(t in names for t in wanted):
                return False
        if self.work_type and paper.metadata.get("work_type") and paper.metadata["work_type"] != self.work_type:
            return False
        return True


class BasePaperProvider(ABC):
    name: str = "provider"

    def cannot_honor(self, filters: Optional[SearchFilters]) -> Optional[str]:
        """Why this source cannot serve these filters at all (it is then skipped), or None."""
        return None

    @abstractmethod
    async def search(self, query: str, limit: int = 10, filters: Optional[SearchFilters] = None) -> List[RawPaper]:
        """Search papers from the provider."""
        pass

    @abstractmethod
    async def fetch_by_id(self, paper_id: str) -> Optional[RawPaper]:
        """Retrieve a specific paper by its provider-specific ID (DOI, arXiv ID, OpenAlex ID, PMID)."""
        pass
