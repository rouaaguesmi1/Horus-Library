from fastapi import APIRouter, Query, HTTPException, UploadFile, File, Form
from typing import Optional, List
from pydantic import BaseModel
from pathlib import Path
import tempfile
import uuid

from ..graph import get_graph_engine
from ..ontology.nodes import Node, NodeType
from ..ontology.edges import Edge, EdgeType
from ..ontology.epistemic import EpistemicStatus, ProvenanceEvidence
from ..vector.retriever import HybridRetriever
from ..ingestion.arxiv_provider import ArxivProvider
from ..ingestion.openalex_provider import OpenAlexProvider
from ..ingestion.pdf_extractor import PDFExtractor
from ..ingestion.deduplicator import PaperDeduplicator

router = APIRouter(prefix="/api/papers", tags=["Papers"])

class IngestRequest(BaseModel):
    source_type: str = "arxiv"  # 'arxiv', 'openalex', 'doi', 'manual'
    identifier_or_query: str
    domain: Optional[str] = "Deep Learning"

class SearchRequest(BaseModel):
    query: str
    domain: Optional[str] = None
    limit: int = 15

@router.get("")
async def list_papers(
    domain: Optional[str] = None,
    year_min: Optional[int] = None,
    year_max: Optional[int] = None,
    limit: int = Query(default=50, le=200)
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
        "citations": [e for e in neighborhood["edges"]]
    }

@router.post("/search")
async def search_papers(req: SearchRequest):
    engine = get_graph_engine()
    retriever = HybridRetriever(engine)
    results = await retriever.search(
        query=req.query,
        domain_filter=req.domain,
        limit=req.limit
    )
    return {"results": results}

@router.post("/ingest")
async def ingest_paper(req: IngestRequest):
    engine = get_graph_engine()
    existing_nodes = await engine.list_nodes(limit=1000)

    raw_paper = None
    if req.source_type == "arxiv" or "arxiv" in req.identifier_or_query.lower():
        provider = ArxivProvider()
        clean_id = req.identifier_or_query.replace("arxiv:", "").strip()
        raw_paper = await provider.fetch_by_id(clean_id)
        if not raw_paper:
            # Try searching arXiv
            results = await provider.search(req.identifier_or_query, limit=1)
            raw_paper = results[0] if results else None
    elif req.source_type == "openalex":
        provider = OpenAlexProvider()
        results = await provider.search(req.identifier_or_query, limit=1)
        raw_paper = results[0] if results else None

    if not raw_paper:
        raise HTTPException(status_code=400, detail="Could not retrieve paper metadata from provider.")

    # Deduplication check
    duplicate = PaperDeduplicator.is_duplicate(
        raw_paper.title,
        existing_nodes,
        doi=raw_paper.doi,
        arxiv_id=raw_paper.arxiv_id
    )
    if duplicate:
        return {
            "status": "already_exists",
            "paper": duplicate.model_dump(mode="json"),
            "message": f"Paper '{raw_paper.title}' is already registered in the knowledge graph."
        }

    # Create new Paper Node
    paper_id = f"paper:{uuid.uuid4().hex[:8]}"
    paper_node = Node(
        id=paper_id,
        type=NodeType.PAPER,
        name=raw_paper.title,
        description=raw_paper.abstract[:1500] if raw_paper.abstract else raw_paper.title,
        temporal_anchor=raw_paper.year or 2024,
        domain=req.domain or "Deep Learning",
        subfields=["Ingested Literature"],
        epistemic_status=EpistemicStatus.VERIFIED,
        confidence=1.0,
        metadata={
            "authors": raw_paper.authors,
            "doi": raw_paper.doi,
            "arxiv_id": raw_paper.arxiv_id,
            "url": raw_paper.url,
            "citation_count": raw_paper.citation_count
        },
        provenance=ProvenanceEvidence(
            source_title=raw_paper.title,
            source_id=paper_id,
            doi_or_arxiv=raw_paper.arxiv_id or raw_paper.doi,
            reasoning="Direct primary ingestion via academic provider."
        )
    )
    await engine.add_node(paper_node)

    # Automatically extract key concepts and establish relationships
    words = raw_paper.abstract.lower()
    for existing in existing_nodes:
        if existing.type in {NodeType.CONCEPT, NodeType.ALGORITHM, NodeType.ARCHITECTURE}:
            if existing.name.lower() in words:
                edge = Edge(
                    id=f"e_{paper_id[:8]}_uses_{existing.id[:8]}",
                    source=paper_id,
                    target=existing.id,
                    relation=EdgeType.USES,
                    epistemic_status=EpistemicStatus.INFERRED,
                    confidence=0.85,
                    reasoning=f"Paper abstract explicitly references '{existing.name}'."
                )
                await engine.add_edge(edge)

    await engine.compute_metrics()

    return {
        "status": "ingested",
        "paper": paper_node.model_dump(mode="json"),
        "message": f"Successfully ingested '{raw_paper.title}' into the knowledge graph."
    }

@router.post("/upload-pdf")
async def upload_pdf(file: UploadFile = File(...)):
    engine = get_graph_engine()
    extractor = PDFExtractor()

    # Save to temp file
    suffix = Path(file.filename).suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = Path(tmp.name)

    try:
        extracted = extractor.extract_from_file(tmp_path)
    finally:
        if tmp_path.exists():
            tmp_path.unlink()

    paper_id = f"paper:{uuid.uuid4().hex[:8]}"
    paper_node = Node(
        id=paper_id,
        type=NodeType.PAPER,
        name=extracted["title"],
        description=extracted["abstract"] or extracted["title"],
        temporal_anchor=2024,
        domain="Computer Science",
        subfields=["Uploaded PDF"],
        epistemic_status=EpistemicStatus.VERIFIED,
        confidence=1.0,
        metadata={
            "authors": extracted["authors"],
            "total_pages": extracted["total_pages"],
            "equations": extracted["equations"],
            "extracted_sections": list(extracted["sections"].keys())
        }
    )
    await engine.add_node(paper_node)

    return {
        "status": "extracted",
        "paper": paper_node.model_dump(mode="json"),
        "equations": extracted["equations"],
        "references_count": len(extracted["references"])
    }
