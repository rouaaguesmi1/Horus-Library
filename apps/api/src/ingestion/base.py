from abc import ABC, abstractmethod
from typing import List, Optional, Dict, Any
from pydantic import BaseModel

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
    references: List[str] = []
    metadata: Dict[str, Any] = {}

class BasePaperProvider(ABC):
    @abstractmethod
    async def search(self, query: str, limit: int = 10) -> List[RawPaper]:
        """Search papers from the provider."""
        pass

    @abstractmethod
    async def fetch_by_id(self, paper_id: str) -> Optional[RawPaper]:
        """Retrieve a specific paper by its provider-specific ID (DOI, arXiv ID, OpenAlex ID)."""
        pass
