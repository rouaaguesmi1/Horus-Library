from fastapi import APIRouter, Depends, HTTPException
from typing import List, Dict, Any, Optional
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from ..db.database import get_db
from ..db.models import UserProfile, PaperBookmark, UserHypothesis

router = APIRouter(prefix="/api/profile", tags=["Profile"])

class ProfileUpdate(BaseModel):
    display_name: Optional[str] = None
    research_interests: Optional[List[str]] = None
    preferences: Optional[Dict[str, Any]] = None

class BookmarkRequest(BaseModel):
    paper_id: str
    collection_name: str = "default"
    notes: Optional[str] = None

class HypothesisCreate(BaseModel):
    source_node_id: str
    target_node_id: str
    relation_type: str
    claim: str
    confidence: float = 0.6
    evidence: List[str] = []

@router.get("")
async def get_user_profile(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(UserProfile).where(UserProfile.id == "default_user"))
    profile = result.scalar_one_or_none()

    if not profile:
        profile = UserProfile(
            id="default_user",
            username="lead_researcher",
            display_name="Senior AI/Cognitive Scientist",
            research_interests=["Transformers", "Predictive Coding", "Cybernetics", "Variational Inference"],
            preferences={"theme": "dark", "layout": "3-pane", "auto_expand_neighborhood": True}
        )
        db.add(profile)
        await db.commit()

    # Get bookmarks
    b_res = await db.execute(select(PaperBookmark).where(PaperBookmark.user_id == "default_user"))
    bookmarks = b_res.scalars().all()

    # Get personal hypotheses
    h_res = await db.execute(select(UserHypothesis).where(UserHypothesis.user_id == "default_user"))
    hypotheses = h_res.scalars().all()

    return {
        "profile": {
            "id": profile.id,
            "username": profile.username,
            "display_name": profile.display_name,
            "research_interests": profile.research_interests,
            "preferences": profile.preferences
        },
        "bookmarks": [
            {"id": b.id, "paper_id": b.paper_id, "collection": b.collection_name, "notes": b.notes}
            for b in bookmarks
        ],
        "hypotheses": [
            {
                "id": h.id,
                "source_id": h.source_node_id,
                "target_id": h.target_node_id,
                "relation": h.relation_type,
                "claim": h.claim,
                "confidence": h.confidence,
                "status": h.status
            }
            for h in hypotheses
        ]
    }

@router.post("/bookmarks")
async def add_bookmark(req: BookmarkRequest, db: AsyncSession = Depends(get_db)):
    bm = PaperBookmark(
        id=f"bm_{uuid.uuid4().hex[:8]}",
        user_id="default_user",
        paper_id=req.paper_id,
        collection_name=req.collection_name,
        notes=req.notes
    )
    db.add(bm)
    await db.commit()
    return {"status": "saved", "bookmark_id": bm.id}

@router.post("/hypotheses")
async def create_personal_hypothesis(req: HypothesisCreate, db: AsyncSession = Depends(get_db)):
    hypo = UserHypothesis(
        id=f"hypo_{uuid.uuid4().hex[:8]}",
        user_id="default_user",
        source_node_id=req.source_node_id,
        target_node_id=req.target_node_id,
        relation_type=req.relation_type,
        claim=req.claim,
        confidence=req.confidence,
        evidence=req.evidence
    )
    db.add(hypo)
    await db.commit()
    return {"status": "created", "hypothesis_id": hypo.id}
