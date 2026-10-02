from enum import Enum
from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field

class EpistemicStatus(str, Enum):
    VERIFIED = "VERIFIED"           # Peer-reviewed citation, explicit proof, primary text quotation
    INFERRED = "INFERRED"           # Deduced through intermediate bridge or shared mathematical model
    HYPOTHESIS = "HYPOTHESIS"       # Proposed by AI agent based on analogy or parallel emergence
    SPECULATION = "SPECULATION"     # Weak exploratory candidate requiring human verification
    USER_DEFINED = "USER_DEFINED"   # Created or manually confirmed by the researcher

class EpistemicConfidence(BaseModel):
    score: float = Field(default=0.85, ge=0.0, le=1.0, description="Epistemic confidence probability [0.0, 1.0]")
    status: EpistemicStatus = EpistemicStatus.INFERRED
    human_verified: bool = False
    verified_by: Optional[str] = None
    verification_notes: Optional[str] = None

class ProvenanceEvidence(BaseModel):
    source_title: str
    source_id: str
    source_url: Optional[str] = None
    doi_or_arxiv: Optional[str] = None
    excerpt_or_proof: Optional[str] = None
    reasoning: str
    discovered_by: str = "core_curator_agent"
    discovered_at: datetime = Field(default_factory=datetime.utcnow)
