import os
import httpx
from typing import List, Optional, Dict, Any
from .base import BasePaperProvider, RawPaper, SearchFilters

# Semantic Scholar's own fields of study; a subject naming one becomes a native filter
S2_FIELDS = [
    "Computer Science", "Medicine", "Chemistry", "Biology", "Materials Science", "Physics", "Geology",
    "Psychology", "Art", "History", "Geography", "Sociology", "Business", "Political Science", "Economics",
    "Philosophy", "Mathematics", "Engineering", "Environmental Science", "Agricultural and Food Sciences",
    "Education", "Law", "Linguistics",
]
_SEARCH_FIELDS = "title,authors,year,abstract,citationCount,externalIds,url,publicationTypes,isOpenAccess,venue"
from ..core.config import settings

class SemanticScholarProvider(BasePaperProvider):
    """
    Semantic Scholar Academic Graph Provider.
    Supports API keys via SEMANTIC_SCHOLAR_API_KEY environment variable.
    """
    BASE_URL = "https://api.semanticscholar.org/graph/v1"

    def __init__(self, api_key: Optional[str] = None):
        # settings reads .env; os.getenv alone would miss keys defined there
        self.api_key = api_key or settings.SEMANTIC_SCHOLAR_API_KEY or os.getenv("SEMANTIC_SCHOLAR_API_KEY", "")

    name = "Semantic Scholar"

    def cannot_honor(self, filters: Optional[SearchFilters]) -> Optional[str]:
        if filters and filters.work_type == "preprint":
            return "Semantic Scholar cannot select preprints"
        return None

    @staticmethod
    def build_params(query: str, limit: int, filters: Optional[SearchFilters]) -> Dict[str, Any]:
        params: Dict[str, Any] = {"query": query, "limit": min(max(limit, 1), 100), "fields": _SEARCH_FIELDS}
        if filters:
            if filters.year_from or filters.year_to:
                params["year"] = f"{filters.year_from or ''}-{filters.year_to or ''}"
            if filters.min_citations:
                params["minCitationCount"] = filters.min_citations
            if filters.open_access:
                params["openAccessPdf"] = ""
            if filters.work_type == "review":
                params["publicationTypes"] = "Review"
            elif filters.work_type == "article":
                params["publicationTypes"] = "JournalArticle"
            if filters.subject:
                match = next((f for f in S2_FIELDS if f.lower() == filters.subject.strip().lower()), None)
                if match:
                    params["fieldsOfStudy"] = match
                else:
                    params["query"] = f"{query} {filters.subject}"
        return params

    async def search(self, query: str, limit: int = 10, filters: Optional[SearchFilters] = None) -> List[RawPaper]:
        if self.cannot_honor(filters):
            return []
        url = f"{self.BASE_URL}/paper/search"
        params = self.build_params(query, limit, filters)
        headers = {}
        if self.api_key:
            headers["x-api-key"] = self.api_key

        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            try:
                response = await client.get(url, params=params, headers=headers)
                if response.status_code == 200:
                    data = response.json()
                    papers = []
                    for item in data.get("data", []):
                        p = self._map_item(item)
                        if p:
                            papers.append(p)
                    return papers
                else:
                    print(f"[SemanticScholarProvider] Response code: {response.status_code}")
            except Exception as e:
                print(f"[SemanticScholarProvider] Search error: {e}")
        return []

    async def fetch_by_id(self, paper_id: str) -> Optional[RawPaper]:
        clean_id = paper_id.replace("s2:", "").strip()
        url = f"{self.BASE_URL}/paper/{clean_id}"
        params = {
            "fields": "title,authors,year,abstract,citationCount,references,externalIds,url"
        }
        headers = {}
        if self.api_key:
            headers["x-api-key"] = self.api_key

        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            try:
                response = await client.get(url, params=params, headers=headers)
                if response.status_code == 200:
                    return self._map_item(response.json())
            except Exception as e:
                print(f"[SemanticScholarProvider] Fetch error: {e}")
        return None

    def _map_item(self, item: dict) -> Optional[RawPaper]:
        try:
            title = item.get("title") or "Untitled Paper"
            authors = [a.get("name", "Unknown") for a in item.get("authors") or []]
            year = item.get("year")
            abstract = item.get("abstract") or ""
            citation_count = item.get("citationCount") or 0

            ext_ids = item.get("externalIds") or {}
            doi = ext_ids.get("DOI")
            arxiv_id = ext_ids.get("ArXiv")

            types = item.get("publicationTypes") or []
            references = [
                r.get("paperId") for r in item.get("references") or []
                if r.get("paperId")
            ]

            return RawPaper(
                title=title,
                authors=authors,
                year=year,
                abstract=abstract,
                doi=doi,
                arxiv_id=arxiv_id,
                url=item.get("url"),
                citation_count=citation_count,
                references=references,
                venue_or_journal=item.get("venue") or None,
                metadata={
                    "s2_paper_id": item.get("paperId"),
                    "provider": "semantic_scholar",
                    "is_oa": item.get("isOpenAccess") if "isOpenAccess" in item else None,
                    "work_type": "review" if "Review" in types else "article" if "JournalArticle" in types else None,
                }
            )
        except Exception as e:
            print(f"[SemanticScholarProvider] Map error: {e}")
            return None
