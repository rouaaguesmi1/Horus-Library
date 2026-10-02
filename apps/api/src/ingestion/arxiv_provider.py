import xml.etree.ElementTree as ET
import httpx
from typing import List, Optional
from .base import BasePaperProvider, RawPaper

class ArxivProvider(BasePaperProvider):
    BASE_URL = "https://export.arxiv.org/api/query"

    async def search(self, query: str, limit: int = 10) -> List[RawPaper]:
        params = {
            "search_query": f"all:{query}",
            "start": 0,
            "max_results": limit,
            "sortBy": "relevance",
            "sortOrder": "descending"
        }
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            try:
                response = await client.get(self.BASE_URL, params=params)
                if response.status_code == 200:
                    return self._parse_feed(response.text)
            except Exception as e:
                print(f"[ArxivProvider] Search error: {e}")
        return []

    async def fetch_by_id(self, paper_id: str) -> Optional[RawPaper]:
        clean_id = paper_id.replace("arxiv:", "").strip()
        params = {
            "id_list": clean_id,
            "max_results": 1
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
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
            ns = {"atom": "http://www.w3.org/2005/Atom"}
            for entry in root.findall("atom:entry", ns):
                title = entry.find("atom:title", ns).text.strip().replace("\n", " ")
                summary = entry.find("atom:summary", ns).text.strip().replace("\n", " ")
                published = entry.find("atom:published", ns).text
                year = int(published[:4]) if published else None

                authors = [
                    author.find("atom:name", ns).text.strip()
                    for author in entry.findall("atom:author", ns)
                ]

                arxiv_id = None
                id_elem = entry.find("atom:id", ns)
                if id_elem is not None and "abs/" in id_elem.text:
                    arxiv_id = id_elem.text.split("abs/")[-1]

                papers.append(RawPaper(
                    title=title,
                    authors=authors,
                    year=year,
                    abstract=summary,
                    arxiv_id=arxiv_id,
                    url=id_elem.text if id_elem is not None else None,
                    metadata={"provider": "arxiv"}
                ))
        except Exception as e:
            print(f"[ArxivProvider] XML parse error: {e}")
        return papers
