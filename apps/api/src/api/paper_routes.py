import re
import tempfile
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Query, HTTPException, UploadFile, File, Form
from pydantic import BaseModel, Field

from ..graph import get_graph_engine
from ..ontology.nodes import NodeType
from ..vector.retriever import HybridRetriever
from ..ingestion.base import RawPaper
from ..ingestion.arxiv_provider import ArxivProvider
from ..ingestion.openalex_provider import OpenAlexProvider
from ..ingestion.crossref_provider import CrossrefProvider
from ..ingestion.semantic_scholar_provider import SemanticScholarProvider
from ..ingestion.pubmed_provider import PubMedProvider, parse_pmid
from ..ingestion.pdf_extractor import PDFExtractor
from ..ingestion.graph_writer import ingest_raw_paper

router = APIRouter(prefix="/api/papers", tags=["Papers"])

MAX_PDF_BYTES = 50 * 1024 * 1024
_ARXIV_RE = re.compile(r"(?:arxiv:|arxiv\.org/(?:abs|pdf)/)?(\d{4}\.\d{4,5}(?:v\d+)?|[a-z\-]+(?:\.[A-Z]{2})?/\d{7})", re.I)
_DOI_RE = re.compile(r"10\.\d{4,9}/\S+")


class IngestRequest(BaseModel):
    # 'auto' detects DOIs, arXiv IDs and PubMed IDs; otherwise the text is used as a search query
    source_type: str = "auto"  # 'auto', 'arxiv', 'doi', 'openalex', 'semantic_scholar', 'pubmed'
    identifier_or_query: str = Field(..., min_length=2)
    domain: Optional[str] = "Deep Learning"


class SearchRequest(BaseModel):
    query: str
    domain: Optional[str] = None
    limit: int = Field(default=15, ge=1, le=100)


@router.get("")
async def list_papers(
    domain: Optional[str] = None,
    year_min: Optional[int] = None,
    year_max: Optional[int] = None,
    limit: int = Query(default=50, le=500)
):
    engine = get_graph_engine()
    nodes = await engine.list_nodes(
        node_type=NodeType.PAPER,
        domain=domain,
        year_min=year_min,
        year_max=year_max,
        limit=limit
    )
    return {"papers": [n.model_dump(mode="json") for n in nodes]}


@router.post("/search")
async def search_papers(req: SearchRequest):
    retriever = HybridRetriever(get_graph_engine())
    results = await retriever.search(query=req.query, domain_filter=req.domain, limit=req.limit)
    return {"results": results}


async def _resolve(req: IngestRequest) -> Optional[RawPaper]:
    text = req.identifier_or_query.strip()
    source = req.source_type.lower()

    if source in ("auto", "doi"):
        doi_match = _DOI_RE.search(text)
        if doi_match:
            doi = doi_match.group(0).rstrip(".,;")
            return await OpenAlexProvider().fetch_by_id(doi) or await CrossrefProvider().fetch_by_id(doi)
        if source == "doi":
            return None

    if source in ("auto", "arxiv"):
        arxiv_match = _ARXIV_RE.search(text)
        arxiv = ArxivProvider()
        if arxiv_match:
            paper = await arxiv.fetch_by_id(arxiv_match.group(1))
            if paper:
                return paper
        if source == "arxiv":
            results = await arxiv.search(text, limit=1)
            return results[0] if results else None

    if source in ("auto", "pubmed"):
        # A bare number is a PMID only when asked for PubMed or written as "PMID: 123"
        pmid = parse_pmid(text)
        if pmid and (source == "pubmed" or not text.strip().isdigit()):
            paper = await PubMedProvider().fetch_by_id(pmid)
            if paper:
                return paper
        if source == "pubmed":
            results = await PubMedProvider().search(text, limit=1)
            return results[0] if results else None

    if source == "semantic_scholar":
        results = await SemanticScholarProvider().search(text, limit=1)
        return results[0] if results else None

    results = await OpenAlexProvider().search(text, limit=1)
    return results[0] if results else None


@router.post("/ingest")
async def ingest_paper(req: IngestRequest):
    engine = get_graph_engine()
    raw_paper = await _resolve(req)
    if not raw_paper:
        raise HTTPException(
            status_code=404,
            detail="No matching paper was found. Check the identifier, or the provider may be unreachable."
        )

    existing_nodes = await engine.list_nodes(limit=100000)
    async with engine.batch():
        node, created, edges = await ingest_raw_paper(
            engine, raw_paper, req.domain or "Deep Learning", existing_nodes,
            reasoning="Direct ingestion requested by the researcher.",
        )
    await engine.compute_metrics()

    if not created:
        return {
            "status": "already_exists",
            "paper": node.model_dump(mode="json"),
            "message": f"'{node.name}' is already in the knowledge graph."
        }
    return {
        "status": "ingested",
        "paper": node.model_dump(mode="json"),
        "edges_created": len(edges),
        "message": f"Ingested '{node.name}' with {len(edges)} relationships."
    }


@router.post("/upload-pdf")
async def upload_pdf(file: UploadFile = File(...), domain: str = Form(default="Computer Science")):
    filename = file.filename or "upload.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")

    content = await file.read()
    if len(content) > MAX_PDF_BYTES:
        raise HTTPException(status_code=413, detail="PDF is larger than the 50 MB limit.")
    if not content.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="The file does not look like a valid PDF.")

    with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp:
        tmp.write(content)
        tmp_path = Path(tmp.name)
    try:
        extracted = PDFExtractor().extract_from_file(tmp_path)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Could not read the PDF: {e}")
    finally:
        tmp_path.unlink(missing_ok=True)

    engine = get_graph_engine()
    existing_nodes = await engine.list_nodes(limit=100000)
    raw = RawPaper(
        title=extracted["title"],
        authors=[a for a in extracted["authors"] if a],
        year=extracted.get("year"),
        abstract=extracted["abstract"] or "",
    )
    async with engine.batch():
        node, created, edges = await ingest_raw_paper(
            engine, raw, domain, existing_nodes,
            reasoning=f"Extracted from the uploaded PDF '{Path(filename).name}'.",
        )
        if created:
            node.subfields = node.subfields or ["Uploaded PDF"]
            node.metadata.update({
                "total_pages": extracted["total_pages"],
                "equations": extracted["equations"][:20],
                "extracted_sections": list(extracted["sections"].keys()),
                "references_count": len(extracted["references"]),
                "source_file": Path(filename).name,
            })
            await engine.add_node(node)
    await engine.compute_metrics()

    return {
        "status": "extracted" if created else "already_exists",
        "paper": node.model_dump(mode="json"),
        "edges_created": len(edges),
        "equations": extracted["equations"][:20],
        "references_count": len(extracted["references"])
    }


@router.get("/{paper_id}")
async def get_paper(paper_id: str):
    engine = get_graph_engine()
    node = await engine.get_node(paper_id)
    if not node or node.type not in {NodeType.PAPER, NodeType.BOOK}:
        raise HTTPException(status_code=404, detail="Paper not found")

    neighborhood = await engine.get_neighborhood(paper_id, radius=1)
    return {
        "paper": node.model_dump(mode="json"),
        "connected_concepts": [n for n in neighborhood["nodes"] if n["id"] != paper_id],
        "citations": neighborhood["edges"]
    }
