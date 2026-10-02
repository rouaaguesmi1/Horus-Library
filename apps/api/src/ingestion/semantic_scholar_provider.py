import os
import httpx
from typing import List, Optional
from .base import BasePaperProvider, RawPaper

class SemanticScholarProvider(BasePaperProvider):
    """
    Semantic Scholar Academic Graph Provider.
    Supports API keys via SEMANTIC_SCHOLAR_API_KEY environment variable.
    """
    BASE_URL = "https://api.semanticscholar.org/graph/v1"

    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("SEMANTIC_SCHOLAR_API_KEY", "")

    async def search(self, query: str, limit: int = 10) -> List[RawPaper]:
        url = f"{self.BASE_URL}/paper/search"
        params = {
            "query": query,
            "limit": limit,
            "fields": "title,authors,year,abstract,citationCount,references,externalIds"
        }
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
            "fields": "title,authors,year,abstract,citationCount,references,externalIds"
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
            authors = [a.get("name", "Unknown") for a in item.get("authors", [])]
            year = item.get("year")
            abstract = item.get("abstract") or ""
            citation_count = item.get("citationCount", 0)

            ext_ids = item.get("externalIds") or {}
            doi = ext_ids.get("DOI")
            arxiv_id = ext_ids.get("ArXiv")

            references = [
                r.get("paperId") for r in item.get("references", [])
                if r.get("paperId")
            ]

            return RawPaper(
                title=title,
                authors=authors,
                year=year,
                abstract=abstract,
                doi=doi,
                arxiv_id=arxiv_id,
                citation_count=citation_count,
                references=references,
                metadata={"s2_paper_id": item.get("paperId")}
            )
        except Exception as e:
            print(f"[SemanticScholarProvider] Map error: {e}")
            return None
