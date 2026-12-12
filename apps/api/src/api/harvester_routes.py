from fastapi import APIRouter, Query, HTTPException
from fastapi.responses import StreamingResponse
from typing import Optional, Literal, List
from pydantic import BaseModel, Field, ValidationError

from ..graph import get_graph_engine
from ..ingestion.harvester import EndlessPaperHarvester
from ..ingestion.base import SearchFilters

Source = Literal["all", "openalex", "arxiv", "semantic_scholar", "pubmed"]

router = APIRouter(prefix="/api/harvester", tags=["Endless Harvester"])

_harvester_instance: Optional[EndlessPaperHarvester] = None

def get_harvester() -> EndlessPaperHarvester:
    global _harvester_instance
    if _harvester_instance is None:
        engine = get_graph_engine()
        _harvester_instance = EndlessPaperHarvester(engine)
    return _harvester_instance

class HarvestTopicRequest(BaseModel):
    topic: str = Field(..., min_length=2)
    domain: Optional[str] = "Deep Learning"
    max_papers: int = Field(default=10, ge=1, le=50)
    source: Source = "all"
    crawl_citations: bool = True
    depth: int = Field(default=1, ge=0, le=3)
    filters: Optional[SearchFilters] = None

class HarvestTopic(BaseModel):
    topic: str = Field(..., min_length=2, max_length=200)
    domain: str = Field(default="General", max_length=80)

class TopicsRequest(BaseModel):
    topics: List[HarvestTopic] = Field(..., min_length=1, max_length=200)

class CrawlCitationsRequest(BaseModel):
    paper_id: str
    max_depth: int = Field(default=1, ge=1, le=3)

class ContinuousControlRequest(BaseModel):
    interval_seconds: int = Field(default=60, ge=10, le=86400)

@router.get("/status")
async def get_status():
    harvester = get_harvester()
    return harvester.get_status()

@router.post("/harvest-topic")
async def harvest_topic(req: HarvestTopicRequest):
    harvester = get_harvester()
    result = await harvester.harvest_topic(
        topic=req.topic,
        domain=req.domain or "Deep Learning",
        max_papers=req.max_papers,
        source=req.source,
        crawl_citations=req.crawl_citations,
        depth=req.depth,
        filters=req.filters,
    )
    return result

@router.get("/topics")
async def get_topics():
    """The topics the continuous background harvest cycles through."""
    return {"topics": get_harvester().topics}

@router.put("/topics")
async def set_topics(req: TopicsRequest):
    try:
        topics = get_harvester().set_topics([t.model_dump() for t in req.topics])
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    return {"topics": topics}

@router.post("/topics/reset")
async def reset_topics():
    return {"topics": get_harvester().reset_topics()}

@router.post("/crawl-citations")
async def crawl_citations(req: CrawlCitationsRequest):
    harvester = get_harvester()
    result = await harvester.crawl_paper_citations(req.paper_id, max_depth=req.max_depth)
    if "error" in result:
        raise HTTPException(status_code=404 if result["error"] == "Paper not found" else 422, detail=result["error"])
    return result

@router.post("/continuous/start")
async def start_continuous(req: Optional[ContinuousControlRequest] = None):
    req = req or ContinuousControlRequest()
    harvester = get_harvester()
    await harvester.start_continuous_harvester(interval_seconds=req.interval_seconds)
    return {"status": "started", "interval_seconds": harvester.continuous_interval}

@router.post("/continuous/stop")
async def stop_continuous():
    harvester = get_harvester()
    await harvester.stop_continuous_harvester()
    return {"status": "stopped"}

@router.get("/stream")
async def stream_harvest(
    topic: str = Query(..., description="Scientific topic to harvest"),
    domain: Optional[str] = Query(default="Deep Learning"),
    max_papers: int = Query(default=8, ge=1, le=25),
    source: Source = Query(default="all"),
    crawl_citations: bool = Query(default=False),
    year_from: Optional[int] = Query(default=None, description="Earliest publication year"),
    year_to: Optional[int] = Query(default=None, description="Latest publication year"),
    min_citations: int = Query(default=0, ge=0, description="Only works cited at least this often"),
    open_access: bool = Query(default=False, description="Only freely readable works"),
    author: Optional[str] = Query(default=None, description="An author's name"),
    subject: Optional[str] = Query(default=None, description="A field or subject, e.g. 'Neuroscience' or 'q-bio.NC'"),
    work_type: Optional[Literal["article", "review", "preprint"]] = Query(default=None),
):
    try:
        filters = SearchFilters(year_from=year_from, year_to=year_to, min_citations=min_citations,
                                open_access=open_access, author=author, subject=subject, work_type=work_type)
    except ValidationError as e:
        raise HTTPException(status_code=422, detail=e.errors(include_url=False, include_context=False))
    harvester = get_harvester()
    return StreamingResponse(
        harvester.stream_harvest(
            topic=topic, domain=domain or "Deep Learning", max_papers=max_papers,
            source=source, crawl_citations=crawl_citations, filters=filters,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )
