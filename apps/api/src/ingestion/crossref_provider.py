import httpx
from typing import List, Optional
from .base import BasePaperProvider, RawPaper

class CrossrefProvider(BasePaperProvider):
    """Crossref API Provider for scholarly metadata and DOI resolution."""
    BASE_URL = "https://api.crossref.org/works"

    async def search(self, query: str, limit: int = 10) -> List[RawPaper]:
        params = {
            "query": query,
            "rows": limit,
            "sort": "relevance"
        }
        headers = {"User-Agent": "HorusLibrary/1.0 (mailto:researcher@horus-knowledge.org)"}
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            try:
                response = await client.get(self.BASE_URL, params=params, headers=headers)
                if response.status_code == 200:
                    data = response.json()
                    papers = []
                    for item in data.get("message", {}).get("items", []):
                        p = self._map_item(item)
                        if p:
                            papers.append(p)
                    return papers
            except Exception as e:
                print(f"[CrossrefProvider] Search error: {e}")
        return []

    async def fetch_by_id(self, doi: str) -> Optional[RawPaper]:
        clean_doi = doi.replace("doi:", "").replace("https://doi.org/", "").strip()
        url = f"{self.BASE_URL}/{clean_doi}"
        headers = {"User-Agent": "HorusLibrary/1.0 (mailto:researcher@horus-knowledge.org)"}
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            try:
                response = await client.get(url, headers=headers)
                if response.status_code == 200:
                    return self._map_item(response.json().get("message", {}))
            except Exception as e:
                print(f"[CrossrefProvider] Fetch error: {e}")
        return None

    def _map_item(self, item: dict) -> Optional[RawPaper]:
        try:
            titles = item.get("title", [])
            title = titles[0] if titles else "Untitled Work"

            authors = []
            for a in item.get("author", []):
                given = a.get("given", "")
                family = a.get("family", "")
                full = f"{given} {family}".strip()
                if full:
                    authors.append(full)

            # Year published
            issued = item.get("issued", {}).get("date-parts", [[]])[0]
            year = issued[0] if issued else None

            doi = item.get("DOI")
            url = item.get("URL")
            venue = item.get("container-title", [None])[0]
            citation_count = item.get("is-referenced-by-count", 0)

            abstract = item.get("abstract", "").replace("<jats:p>", "").replace("</jats:p>", "")

            return RawPaper(
                title=title,
                authors=authors,
                year=year,
                abstract=abstract,
                doi=doi,
                url=url,
                venue_or_journal=venue,
                citation_count=citation_count,
                metadata={"crossref_prefix": item.get("prefix")}
            )
        except Exception as e:
            print(f"[CrossrefProvider] Map error: {e}")
            return None
