import re
import xml.etree.ElementTree as ET
from typing import List, Optional, Dict, Any

import httpx

from .base import BasePaperProvider, RawPaper, SearchFilters
from ..core.config import settings

_PMID_RE = re.compile(r"^(?:pmid:?\s*|https?://pubmed\.ncbi\.nlm\.nih\.gov/)?(\d{1,9})/?$", re.I)


def parse_pmid(text: str) -> Optional[str]:
    """A PubMed ID from 'PMID: 12345', 'pmid12345' or a pubmed.ncbi.nlm.nih.gov URL."""
    m = _PMID_RE.match(text.strip())
    return m.group(1) if m else None


class PubMedProvider(BasePaperProvider):
    """
    PubMed (NCBI E-utilities): 37M+ citations in biomedicine and the life sciences.
    esearch finds PMIDs with native filters; efetch returns full records with MeSH headings.
    """
    name = "PubMed"
    BASE_URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"

    def _common(self) -> Dict[str, Any]:
        # NCBI asks clients to identify the tool; an API key raises the limit from 3 to 10 requests/s
        params: Dict[str, Any] = {"db": "pubmed", "tool": "horus-library"}
        if settings.NCBI_API_KEY:
            params["api_key"] = settings.NCBI_API_KEY
        return params

    def cannot_honor(self, filters: Optional[SearchFilters]) -> Optional[str]:
        if filters and filters.min_citations:
            return "PubMed publishes no citation counts"
        return None

    @staticmethod
    def build_term(query: str, filters: Optional[SearchFilters]) -> str:
        parts = [f"({query.strip()})"]
        if filters:
            if filters.author:
                parts.append(f"{filters.author.strip()}[au]")
            if filters.subject:
                s = filters.subject.strip()
                # MeSH heading when one exists, otherwise the words in title or abstract
                parts.append(f"({s}[mh] OR {s}[tiab])")
            if filters.work_type == "review":
                parts.append("review[pt]")
            elif filters.work_type == "article":
                parts.append("(journal article[pt] NOT review[pt])")
            elif filters.work_type == "preprint":
                parts.append("preprint[pt]")
            if filters.open_access:
                parts.append("free full text[sb]")
        return " AND ".join(parts)

    async def search(self, query: str, limit: int = 10, filters: Optional[SearchFilters] = None) -> List[RawPaper]:
        if self.cannot_honor(filters) or not query.strip():
            return []
        params = {
            **self._common(),
            "term": self.build_term(query, filters),
            "retmax": min(max(limit, 1), 100),
            "retmode": "json",
            "sort": "relevance",
        }
        if filters and (filters.year_from or filters.year_to):
            params.update({"datetype": "pdat", "mindate": str(filters.year_from or 1800), "maxdate": str(filters.year_to or 3000)})

        async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
            try:
                r = await client.get(f"{self.BASE_URL}/esearch.fcgi", params=params)
                if r.status_code != 200:
                    print(f"[PubMedProvider] esearch returned {r.status_code}")
                    return []
                ids = r.json().get("esearchresult", {}).get("idlist", [])
                if not ids:
                    return []
                return await self._fetch(client, ids)
            except Exception as e:
                print(f"[PubMedProvider] Search error: {e}")
        return []

    async def fetch_by_id(self, paper_id: str) -> Optional[RawPaper]:
        pmid = parse_pmid(paper_id)
        if not pmid:
            return None
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
            try:
                papers = await self._fetch(client, [pmid])
                return papers[0] if papers else None
            except Exception as e:
                print(f"[PubMedProvider] Fetch error: {e}")
        return None

    async def _fetch(self, client: httpx.AsyncClient, ids: List[str]) -> List[RawPaper]:
        r = await client.get(f"{self.BASE_URL}/efetch.fcgi", params={**self._common(), "id": ",".join(ids), "retmode": "xml"})
        if r.status_code != 200:
            print(f"[PubMedProvider] efetch returned {r.status_code}")
            return []
        papers = self.parse_records(r.text)
        # Keep esearch's relevance order
        order = {pmid: i for i, pmid in enumerate(ids)}
        return sorted(papers, key=lambda p: order.get(p.metadata.get("pmid"), len(order)))

    @staticmethod
    def parse_records(xml_text: str) -> List[RawPaper]:
        try:
            root = ET.fromstring(xml_text)
        except ET.ParseError as e:
            print(f"[PubMedProvider] XML parse error: {e}")
            return []

        def text(el: Optional[ET.Element]) -> str:
            # Titles and abstracts may contain inline markup (<i>, <sup>…)
            return " ".join("".join(el.itertext()).split()) if el is not None else ""

        papers: List[RawPaper] = []
        for art in root.findall("PubmedArticle"):
            try:
                cit = art.find("MedlineCitation")
                article = cit.find("Article") if cit is not None else None
                if cit is None or article is None:
                    continue
                pmid = text(cit.find("PMID"))
                title = text(article.find("ArticleTitle")).rstrip(".") or f"PubMed {pmid}"

                sections = []
                for ab in article.findall("Abstract/AbstractText"):
                    label = ab.get("Label")
                    body = text(ab)
                    if body:
                        sections.append(f"{label.capitalize()}: {body}" if label else body)
                abstract = " ".join(sections)

                authors = []
                for au in article.findall("AuthorList/Author"):
                    last, fore = text(au.find("LastName")), text(au.find("ForeName"))
                    collective = text(au.find("CollectiveName"))
                    name = f"{fore} {last}".strip() or collective
                    if name:
                        authors.append(name)

                year = None
                for path in ("Journal/JournalIssue/PubDate/Year", "ArticleDate/Year"):
                    y = text(article.find(path))
                    if y.isdigit():
                        year = int(y)
                        break
                if year is None:
                    m = re.match(r"(\d{4})", text(article.find("Journal/JournalIssue/PubDate/MedlineDate")))
                    year = int(m.group(1)) if m else None

                pub_types = [text(p).lower() for p in article.findall("PublicationTypeList/PublicationType")]
                work_type = ("review" if any("review" in t for t in pub_types)
                             else "preprint" if "preprint" in pub_types
                             else "article" if "journal article" in pub_types else None)

                # Major MeSH topics first: they become the paper's concepts
                mesh = []
                for mh in cit.findall("MeshHeadingList/MeshHeading"):
                    d = mh.find("DescriptorName")
                    if d is not None and text(d):
                        mesh.append((d.get("MajorTopicYN") == "Y", text(d)))
                concepts = [name for _, name in sorted(mesh, key=lambda x: not x[0])][:4]

                ids = {i.get("IdType"): text(i) for i in art.findall("PubmedData/ArticleIdList/ArticleId")}
                pmcid = ids.get("pmc")

                papers.append(RawPaper(
                    title=title,
                    authors=authors,
                    year=year,
                    abstract=abstract,
                    doi=ids.get("doi") or None,
                    url=f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
                    venue_or_journal=text(article.find("Journal/Title")) or None,
                    citation_count_known=False,
                    metadata={
                        "provider": "pubmed",
                        "pmid": pmid,
                        "pmcid": pmcid,
                        "concepts": concepts,
                        "concept_source": "MeSH",
                        # Free in PubMed Central means readable; absence proves nothing
                        "is_oa": True if pmcid else None,
                        "work_type": work_type,
                    },
                ))
            except Exception as e:
                print(f"[PubMedProvider] Skipping malformed record: {e}")
        return papers
