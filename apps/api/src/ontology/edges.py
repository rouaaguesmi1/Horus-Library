from enum import Enum
from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field
from .epistemic import EpistemicStatus, ProvenanceEvidence

class EdgeType(str, Enum):
    CITES = "CITES"
    EXTENDS = "EXTENDS"
    BUILDS_ON = "BUILDS_ON"
    INSPIRED_BY = "INSPIRED_BY"
    REIMPLEMENTS = "REIMPLEMENTS"
    CRITIQUES = "CRITIQUES"
    CONTRADICTS = "CONTRADICTS"
    SUPPORTS = "SUPPORTS"
    INTRODUCES = "INTRODUCES"
    FORMALIZES = "FORMALIZES"
    GENERALIZES = "GENERALIZES"
    SPECIALIZES = "SPECIALIZES"
    USES = "USES"
    APPLIES = "APPLIES"
    DERIVES_FROM = "DERIVES_FROM"
    MATHEMATICAL_BASIS = "MATHEMATICAL_BASIS"
    COGNITIVE_ANALOGY = "COGNITIVE_ANALOGY"
    BIOLOGICAL_INSPIRATION = "BIOLOGICAL_INSPIRATION"
    ALGORITHMIC_RELATION = "ALGORITHMIC_RELATION"
    CONCEPTUAL_RELATION = "CONCEPTUAL_RELATION"
    TEMPORALLY_PRECEDES = "TEMPORALLY_PRECEDES"
    INDEPENDENTLY_DEVELOPED = "INDEPENDENTLY_DEVELOPED"
    REDISCOVERS = "REDISCOVERS"
    BRIDGES = "BRIDGES"
    RELATED_TO = "RELATED_TO"
    AUTHORED_BY = "AUTHORED_BY"
    AFFILIATED_WITH = "AFFILIATED_WITH"
    TESTED_ON = "TESTED_ON"
    USES_DATASET = "USES_DATASET"
    USES_METHOD = "USES_METHOD"
    PROPOSES = "PROPOSES"
    MEASURES = "MEASURES"
    EVALUATES = "EVALUATES"
    IMPLEMENTS = "IMPLEMENTS"
    MENTIONS = "MENTIONS"
    EXPLAINS = "EXPLAINS"
    HYPOTHESIZES = "HYPOTHESIZES"

class Edge(BaseModel):
    id: str
    source: str
    target: str
    relation: EdgeType
    epistemic_status: EpistemicStatus = EpistemicStatus.VERIFIED
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    weight: float = Field(default=1.0, ge=0.0)
    evidence: Optional[ProvenanceEvidence] = None
    reasoning: Optional[str] = None
    temporal_validity: Optional[int] = Field(default=None, description="Year when relationship was established")
    human_verified: bool = False
    verified_by: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime = Field(default_factory=datetime.utcnow)
