import httpx
from typing import List, Optional, Dict, Any
from .base import BasePaperProvider, RawPaper

class OpenAlexProvider(BasePaperProvider):
    """
    OpenAlex Provider: Access to 250M+ open scientific works,
    full citation graphs, concept tags, and author profiles.
    """
    BASE_URL = "https://api.openalex.org/works"

    async def search(self, query: str, limit: int = 15) -> List[RawPaper]:
        params = {
            "search": query,
            "per-page": limit,
            "sort": "relevance_score:desc"
        }
        headers = {"User-Agent": "HorusLibrary/1.0 (mailto:researcher@horus-knowledge.org)"}
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
            try:
                response = await client.get(self.BASE_URL, params=params, headers=headers)
                if response.status_code == 200:
                    data = response.json()
                    results = []
                    for item in data.get("results", []):
                        paper = self._map_item(item)
                        if paper:
                            results.append(paper)
                    return results
            except Exception as e:
                print(f"[OpenAlexProvider] Search error: {e}")
        return []

    async def fetch_by_id(self, paper_id: str) -> Optional[RawPaper]:
        clean_id = paper_id.replace("openalex:", "").strip()
        url = clean_id if clean_id.startswith("http") else f"{self.BASE_URL}/{clean_id}"
        headers = {"User-Agent": "HorusLibrary/1.0"}
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            try:
                response = await client.get(url, headers=headers)
                if response.status_code == 200:
                    return self._map_item(response.json())
            except Exception as e:
                print(f"[OpenAlexProvider] Fetch error: {e}")
        return None

    async def fetch_citing_works(self, openalex_id: str, limit: int = 10) -> List[RawPaper]:
        """Fetch papers that cite this work."""
        clean_id = openalex_id.replace("https://openalex.org/", "").strip()
        params = {
            "filter": f"cites:{clean_id}",
            "per-page": limit,
            "sort": "cited_by_count:desc"
        }
        headers = {"User-Agent": "HorusLibrary/1.0"}
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
            try:
                response = await client.get(self.BASE_URL, params=params, headers=headers)
                if response.status_code == 200:
                    data = response.json()
                    return [p for item in data.get("results", []) if (p := self._map_item(item))]
            except Exception as e:
                print(f"[OpenAlexProvider] fetch_citing_works error: {e}")
        return []

    async def fetch_referenced_works(self, openalex_id: str, limit: int = 10) -> List[RawPaper]:
        """Fetch papers that this work cites."""
        work = await self.fetch_by_id(openalex_id)
        if not work or not work.references:
            return []

        ref_ids = [ref.replace("https://openalex.org/", "") for ref in work.references[:limit]]
        if not ref_ids:
            return []

        params = {
            "filter": f"openalex_id:{'|'.join(ref_ids)}",
            "per-page": len(ref_ids)
        }
        headers = {"User-Agent": "HorusLibrary/1.0"}
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
            try:
                response = await client.get(self.BASE_URL, params=params, headers=headers)
                if response.status_code == 200:
                    data = response.json()
                    return [p for item in data.get("results", []) if (p := self._map_item(item))]
            except Exception as e:
                print(f"[OpenAlexProvider] fetch_referenced_works error: {e}")
        return []

    def _map_item(self, item: dict) -> Optional[RawPaper]:
        try:
            title = item.get("title") or "Untitled Paper"
            authors = [
                auth.get("author", {}).get("display_name", "Unknown")
                for auth in item.get("authorships", [])
            ]
            year = item.get("publication_year")
            doi = item.get("doi")
            citation_count = item.get("cited_by_count", 0)

            # Extract concept tags (e.g. "Transformer", "Attention", "Deep learning")
            concepts = [
                c.get("display_name")
                for c in item.get("concepts", [])
                if c.get("score", 0) > 0.35 and c.get("display_name")
            ]

            # Reconstruct abstract from inverted index if present
            abstract = ""
            inv = item.get("abstract_inverted_index")
            if inv:
                words = {}
                for word, indices in inv.items():
                    for idx in indices:
                        words[idx] = word
                abstract = " ".join(words[i] for i in sorted(words.keys()))

            references = [ref for ref in item.get("referenced_works", [])]

            primary_location = item.get("primary_location") or {}
            venue = primary_location.get("source", {}).get("display_name") if primary_location.get("source") else None

            return RawPaper(
                title=title,
                authors=authors,
                year=year,
                abstract=abstract,
                doi=doi,
                url=item.get("id"),
                venue_or_journal=venue,
                citation_count=citation_count,
                references=references,
                metadata={
                    "openalex_id": item.get("id"),
                    "concepts": concepts,
                    "is_oa": item.get("open_access", {}).get("is_oa", False)
                }
            )
        except Exception as e:
            print(f"[OpenAlexProvider] Map error: {e}")
            return None
