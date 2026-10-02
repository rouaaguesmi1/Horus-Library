from enum import Enum
from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field
from .epistemic import EpistemicStatus, ProvenanceEvidence

class NodeType(str, Enum):
    # Literature & Output
    PAPER = "Paper"
    BOOK = "Book"
    PATENT = "Patent"
    SOFTWARE = "Software"
    DATASET = "Dataset"
    BENCHMARK = "Benchmark"
    CITATION = "Citation"
    SOURCE = "Source"

    # Actors & Organizations
    AUTHOR = "Author"
    RESEARCHER = "Researcher"
    INSTITUTION = "Institution"
    ORGANIZATION = "Organization"
    SCHOOL_OF_THOUGHT = "SchoolOfThought"
    RESEARCH_PROGRAM = "ResearchProgram"

    # Concepts & Mathematics
    CONCEPT = "Concept"
    MATHEMATICAL_CONCEPT = "MathematicalConcept"
    THEOREM = "Theorem"
    EQUATION = "Equation"
    ALGORITHM = "Algorithm"
    MODEL = "Model"
    ARCHITECTURE = "Architecture"
    METHOD = "Method"
    PROBLEM = "Problem"
    CLAIM = "Claim"
    EXPERIMENT = "Experiment"
    RESULT = "Result"
    TECHNOLOGY = "Technology"

    # Fields & Domains
    FIELD = "Field"
    SUBFIELD = "Subfield"

    # Biological & Cognitive
    BIOLOGICAL_CONCEPT = "BiologicalConcept"
    COGNITIVE_CONCEPT = "CognitiveConcept"
    PHILOSOPHICAL_CONCEPT = "PhilosophicalConcept"

    # Temporal & Historical
    EVENT = "Event"
    HISTORICAL_PERIOD = "HistoricalPeriod"

    # User & Agent Artifacts
    NOTE = "Note"
    QUESTION = "Question"
    HYPOTHESIS = "Hypothesis"
    AGENT_DISCOVERY = "AgentDiscovery"
    KEYWORD = "Keyword"
    TAG = "Tag"

class Node(BaseModel):
    id: str
    type: NodeType
    name: str
    description: str
    temporal_anchor: Optional[int] = Field(default=None, description="Year of origin or publication")
    domain: str = Field(default="Computer Science", description="Primary research field")
    subfields: List[str] = Field(default_factory=list)
    epistemic_status: EpistemicStatus = EpistemicStatus.VERIFIED
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    metadata: Dict[str, Any] = Field(default_factory=dict)
    provenance: Optional[ProvenanceEvidence] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    # Graph intelligence metrics calculated dynamically
    pagerank: Optional[float] = None
    centrality: Optional[float] = None
    community: Optional[int] = None
