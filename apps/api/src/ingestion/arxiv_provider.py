import re
import xml.etree.ElementTree as ET
import httpx
from typing import List, Optional
from .base import BasePaperProvider, RawPaper, SearchFilters

# An official arXiv category such as cs.LG, q-bio.NC, math.PR, hep-th or physics.bio-ph
_CATEGORY_RE = re.compile(r"^[a-z\-]+(\.[A-Za-z\-]+)?$")
_KNOWN_ARCHIVES = {"cs", "math", "physics", "stat", "eess", "econ", "q-bio", "q-fin", "astro-ph", "cond-mat",
                   "gr-qc", "hep-ex", "hep-lat", "hep-ph", "hep-th", "math-ph", "nlin", "nucl-ex", "nucl-th", "quant-ph"}

class ArxivProvider(BasePaperProvider):
    BASE_URL = "https://export.arxiv.org/api/query"

    name = "arXiv"

    def cannot_honor(self, filters: Optional[SearchFilters]) -> Optional[str]:
        if not filters:
            return None
        if filters.min_citations:
            return "arXiv publishes no citation counts"
        if filters.work_type and filters.work_type != "preprint":
            return "arXiv holds preprints only"
        return None

    @staticmethod
    def build_query(query: str, filters: Optional[SearchFilters]) -> str:
        # arXiv only applies a field prefix to the next term, so "all:a b" means "all:a OR b";
        # require every word so multi-word topics stay on topic.
        terms = [t for t in re.findall(r"[\w\-]+", query) if len(t) > 1][:8]
        parts = [f"all:{t}" for t in terms]
        if filters:
            if filters.author:
                # arXiv matches authors by surname: "au:Hinton"
                surname = re.findall(r"[\w\-]+", filters.author)
                if surname:
                    parts.append(f"au:{surname[-1]}")
            if filters.subject:
                subj = filters.subject.strip()
                if _CATEGORY_RE.match(subj) and subj.split(".")[0].lower() in _KNOWN_ARCHIVES:
                    parts.append(f"cat:{subj}")
                else:
                    parts.extend(f"all:{t}" for t in re.findall(r"[\w\-]+", subj) if len(t) > 1)
            if filters.year_from or filters.year_to:
                start = f"{filters.year_from or 1991}01010000"
                end = f"{filters.year_to or 2100}12312359"
                parts.append(f"submittedDate:[{start} TO {end}]")
        return " AND ".join(parts)

    async def search(self, query: str, limit: int = 10, filters: Optional[SearchFilters] = None) -> List[RawPaper]:
        if self.cannot_honor(filters):
            return []
        search_query = self.build_query(query, filters)
        if not search_query:
            return []
        params = {
            "search_query": search_query,
            "start": 0,
            "max_results": limit,
            "sortBy": "relevance",
            "sortOrder": "descending"
        }
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
            try:
                response = await client.get(self.BASE_URL, params=params)
                if response.status_code == 200:
                    return self._parse_feed(response.text)
            except Exception as e:
                print(f"[ArxivProvider] Search error: {e}")
        return []

    async def fetch_by_id(self, paper_id: str) -> Optional[RawPaper]:
        clean_id = re.sub(r"^(arxiv:|https?://arxiv\.org/(abs|pdf)/)", "", paper_id.strip(), flags=re.I)
        clean_id = clean_id.removesuffix(".pdf")
        params = {
            "id_list": clean_id,
            "max_results": 1
        }
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            try:
                response = await client.get(self.BASE_URL, params=params)
                if response.status_code == 200:
                    papers = self._parse_feed(response.text)
                    return papers[0] if papers else None
            except Exception as e:
                print(f"[ArxivProvider] Fetch error: {e}")
        return None

    def _parse_feed(self, xml_text: str) -> List[RawPaper]:
        papers = []
        try:
            root = ET.fromstring(xml_text)
        except ET.ParseError as e:
            print(f"[ArxivProvider] XML parse error: {e}")
            return papers

        ns = {"atom": "http://www.w3.org/2005/Atom"}

        def text_of(elem, path: str) -> str:
            found = elem.find(path, ns)
            return " ".join((found.text or "").split()) if found is not None else ""

        for entry in root.findall("atom:entry", ns):
            try:
                entry_id = text_of(entry, "atom:id")
                # Unknown IDs come back as an error pseudo-entry rather than an HTTP error
                if "abs/" not in entry_id:
                    continue
                versioned_id = entry_id.split("abs/")[-1]
                arxiv_id = re.sub(r"v\d+$", "", versioned_id)
                published = text_of(entry, "atom:published")

                papers.append(RawPaper(
                    title=text_of(entry, "atom:title") or arxiv_id,
                    authors=[
                        text_of(author, "atom:name")
                        for author in entry.findall("atom:author", ns)
                        if text_of(author, "atom:name")
                    ],
                    year=int(published[:4]) if published[:4].isdigit() else None,
                    abstract=text_of(entry, "atom:summary"),
                    arxiv_id=arxiv_id,
                    url=f"https://arxiv.org/abs/{arxiv_id}",
                    citation_count_known=False,
                    metadata={"provider": "arxiv", "arxiv_version": versioned_id, "is_oa": True, "work_type": "preprint"}
                ))
            except Exception as e:
                print(f"[ArxivProvider] Skipping malformed entry: {e}")
        return papers
