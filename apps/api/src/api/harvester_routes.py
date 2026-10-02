from fastapi import APIRouter, Query, HTTPException, BackgroundTasks
from fastapi.responses import StreamingResponse
from typing import Optional, List
from pydantic import BaseModel

from ..graph import get_graph_engine
from ..ingestion.harvester import EndlessPaperHarvester

router = APIRouter(prefix="/api/harvester", tags=["Endless Harvester"])

_harvester_instance: Optional[EndlessPaperHarvester] = None

def get_harvester() -> EndlessPaperHarvester:
    global _harvester_instance
    if _harvester_instance is None:
        engine = get_graph_engine()
        _harvester_instance = EndlessPaperHarvester(engine)
    return _harvester_instance

class HarvestTopicRequest(BaseModel):
    topic: str
    domain: Optional[str] = "Deep Learning"
    max_papers: int = 10
    source: str = "all"  # 'all', 'openalex', 'arxiv'
    crawl_citations: bool = True
    depth: int = 1

class CrawlCitationsRequest(BaseModel):
    paper_id: str
    max_depth: int = 1

class ContinuousControlRequest(BaseModel):
    interval_seconds: int = 45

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
        depth=req.depth
    )
    return result

@router.post("/crawl-citations")
async def crawl_citations(req: CrawlCitationsRequest):
    harvester = get_harvester()
    result = await harvester.crawl_paper_citations(req.paper_id, max_depth=req.max_depth)
    return result

@router.post("/continuous/start")
async def start_continuous(req: ContinuousControlRequest = ContinuousControlRequest()):
    harvester = get_harvester()
    await harvester.start_continuous_harvester(interval_seconds=req.interval_seconds)
    return {"status": "started", "interval_seconds": req.interval_seconds}

@router.post("/continuous/stop")
async def stop_continuous():
    harvester = get_harvester()
    await harvester.stop_continuous_harvester()
    return {"status": "stopped"}

@router.get("/stream")
async def stream_harvest(
    topic: str = Query(..., description="Scientific topic to harvest"),
    domain: Optional[str] = Query(default="Deep Learning"),
    max_papers: int = Query(default=8, le=25)
):
    harvester = get_harvester()
    return StreamingResponse(
        harvester.stream_harvest(topic=topic, domain=domain, max_papers=max_papers),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )
