import httpx
from typing import List, Optional, Dict, Any, Tuple
from .base import BasePaperProvider, RawPaper, SearchFilters
from ..core.config import settings


def _headers() -> Dict[str, str]:
    # OpenAlex routes requests that carry a contact address to its faster "polite pool".
    ua = "HorusLibrary/1.0"
    if settings.OPENALEX_MAILTO:
        ua += f" (mailto:{settings.OPENALEX_MAILTO})"
    return {"User-Agent": ua}


def _openalex_url(base: str, paper_id: str) -> str:
    """Map an OpenAlex ID/URL or a DOI (bare or doi.org URL) to an OpenAlex works URL."""
    clean = paper_id.replace("openalex:", "").strip()
    if clean.startswith("https://openalex.org/"):
        return f"{base}/{clean.rsplit('/', 1)[-1]}"
    lowered = clean.lower()
    for prefix in ("https://doi.org/", "http://doi.org/", "doi:"):
        if lowered.startswith(prefix):
            return f"{base}/doi:{clean[len(prefix):]}"
    if clean.startswith("10."):
        return f"{base}/doi:{clean}"
    return f"{base}/{clean}"

class OpenAlexProvider(BasePaperProvider):
    """
    OpenAlex Provider: Access to 250M+ open scientific works,
    full citation graphs, concept tags, and author profiles.
    """
    BASE_URL = "https://api.openalex.org/works"

    name = "OpenAlex"
    _subject_cache: Dict[str, Optional[Tuple[str, str]]] = {}

    async def resolve_subject(self, subject: str) -> Optional[Tuple[str, str]]:
        """
        Map a subject name to an OpenAlex filter: its field, subfield or topic.
        Returns (filter_clause, matched_display_name), or None when nothing matches.
        """
        key = subject.strip().lower()
        if key in self._subject_cache:
            return self._subject_cache[key]
        found: Optional[Tuple[str, str]] = None
        levels = [("fields", "primary_topic.field.id"), ("subfields", "primary_topic.subfield.id"), ("topics", "topics.id")]
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            candidates = []
            for entity, clause in levels:
                try:
                    r = await client.get(f"https://api.openalex.org/{entity}", params={"search": subject, "per-page": 3}, headers=_headers())
                    if r.status_code != 200:
                        continue
                    for item in r.json().get("results", []):
                        name = item.get("display_name") or ""
                        short_id = (item.get("id") or "").rsplit("/", 1)[-1]
                        if short_id:
                            candidates.append((name.lower() == key, f"{clause}:{short_id}", name))
                except Exception as e:
                    print(f"[OpenAlexProvider] Subject lookup error ({entity}): {e}")
            # An exact name wins at any level; otherwise the broadest level that matched
            exact = [c for c in candidates if c[0]]
            pick = (exact or candidates)[:1]
            if pick:
                found = (pick[0][1], pick[0][2])
        self._subject_cache[key] = found
        return found

    async def build_params(self, query: str, limit: int, filters: Optional[SearchFilters]) -> Dict[str, Any]:
        clauses: List[str] = []
        search = query
        if filters:
            if filters.year_from or filters.year_to:
                clauses.append(f"publication_year:{filters.year_from or ''}-{filters.year_to or ''}")
            if filters.min_citations:
                clauses.append(f"cited_by_count:>{filters.min_citations - 1}")
            if filters.open_access:
                clauses.append("is_oa:true")
            if filters.author:
                clauses.append(f"raw_author_name.search:{filters.author.replace(',', ' ')}")
            if filters.work_type:
                clauses.append(f"type:{filters.work_type}")
            if filters.subject:
                resolved = await self.resolve_subject(filters.subject)
                if resolved:
                    clauses.append(resolved[0])
                else:
                    search = f"{query} {filters.subject}"
        params: Dict[str, Any] = {"search": search, "per-page": min(max(limit, 1), 200), "sort": "relevance_score:desc"}
        if clauses:
            params["filter"] = ",".join(clauses)
        return params

    async def search(self, query: str, limit: int = 15, filters: Optional[SearchFilters] = None) -> List[RawPaper]:
        params = await self.build_params(query, limit, filters)
        headers = _headers()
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
                print(f"[OpenAlexProvider] Search returned {response.status_code}: {response.text[:200]}")
            except Exception as e:
                print(f"[OpenAlexProvider] Search error: {e}")
        return []

    async def fetch_by_id(self, paper_id: str) -> Optional[RawPaper]:
        url = _openalex_url(self.BASE_URL, paper_id)
        headers = _headers()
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
        headers = _headers()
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
        headers = _headers()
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
            title = item.get("title") or item.get("display_name")
            if not title:
                return None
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
                for c in item.get("concepts") or []
                if c.get("score", 0) > 0.35 and c.get("display_name")
            ]
            # OpenAlex is phasing out "concepts" in favour of "topics" and "keywords"
            if not concepts:
                concepts = [t.get("display_name") for t in item.get("topics") or [] if t.get("display_name")][:4]
            if not concepts:
                concepts = [k.get("display_name") for k in item.get("keywords") or [] if k.get("display_name")][:4]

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
            venue = (primary_location.get("source") or {}).get("display_name")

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
                    "is_oa": (item.get("open_access") or {}).get("is_oa", False),
                    "work_type": item.get("type"),
                    "provider": "openalex",
                }
            )
        except Exception as e:
            print(f"[OpenAlexProvider] Map error: {e}")
            return None
