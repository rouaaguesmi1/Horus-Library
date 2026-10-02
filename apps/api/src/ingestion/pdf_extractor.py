import re
from pathlib import Path
from typing import Dict, Any, List, Optional
import pypdf
from .base import RawPaper

class PDFExtractor:
    """Extracts structured research information from PDF files."""

    def extract_from_file(self, file_path: Path) -> Dict[str, Any]:
        reader = pypdf.PdfReader(str(file_path))
        num_pages = len(reader.pages)
        raw_text_pages = [page.extract_text() or "" for page in reader.pages]
        full_text = "\n\n".join(raw_text_pages)

        # Basic metadata
        meta = reader.metadata or {}
        title = meta.get("/Title") or self._extract_title_from_text(raw_text_pages[0] if raw_text_pages else "")
        authors = [meta.get("/Author")] if meta.get("/Author") else []

        # Identify sections
        sections = self._extract_sections(full_text)
        abstract = sections.get("abstract", "")
        if not abstract and raw_text_pages:
            abstract = self._extract_abstract(raw_text_pages[0])

        # Identify equations and mathematical concepts
        equations = self._extract_equations(full_text)

        # Identify citations / references
        references = self._extract_references(full_text)

        return {
            "title": title or file_path.stem.replace("_", " "),
            "authors": authors,
            "abstract": abstract,
            "sections": sections,
            "equations": equations,
            "references": references,
            "total_pages": num_pages,
            "full_text": full_text
        }

    def _extract_title_from_text(self, first_page_text: str) -> str:
        lines = [line.strip() for line in first_page_text.split("\n") if line.strip()]
        if lines:
            return lines[0]
        return "Untitled Document"

    def _extract_abstract(self, text: str) -> str:
        match = re.search(r"abstract\s*[:\n]?(.*?)(introduction|1\s*\.|$)", text, re.IGNORECASE | re.DOTALL)
        if match:
            return match.group(1).strip()[:1500]
        return ""

    def _extract_sections(self, text: str) -> Dict[str, str]:
        sections = {}
        section_headers = ["abstract", "introduction", "background", "related work", "method", "architecture", "experiments", "results", "discussion", "conclusion"]
        pattern = r"(?i)\n(?:[0-9]+\.?\s*)?(" + "|".join(section_headers) + r")\s*\n"
        splits = re.split(pattern, text)
        if len(splits) > 1:
            for i in range(1, len(splits), 2):
                sec_name = splits[i].strip().lower()
                sec_content = splits[i+1].strip()[:3000] if i+1 < len(splits) else ""
                sections[sec_name] = sec_content
        return sections

    def _extract_equations(self, text: str) -> List[str]:
        # Locate common LaTeX equations or symbolic patterns
        eq_patterns = re.findall(r"(\$\$.*?\$\$|\\\[.*?\\\]|\b(?:[a-zA-Z]\s*=\s*[\w\+\-\*\/\(\)\^\_\\]+))", text)
        return [eq.strip() for eq in eq_patterns[:15] if len(eq.strip()) > 3]

    def _extract_references(self, text: str) -> List[str]:
        match = re.search(r"(?i)\n(?:references|bibliography)\s*\n(.*)$", text, re.DOTALL)
        if match:
            ref_block = match.group(1)
            raw_refs = re.split(r"\n(?=\[[0-9]+\]|[0-9]+\.\s+)", ref_block)
            return [ref.strip().replace("\n", " ") for ref in raw_refs[:30] if len(ref.strip()) > 10]
        return []
