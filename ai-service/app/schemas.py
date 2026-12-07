from typing import List, Optional, Dict, Any
from pydantic import BaseModel


class RiskDimension(BaseModel):
    label: str
    score: int


class RiskScore(BaseModel):
    overall: int
    dimensions: List[RiskDimension]


class ClauseOut(BaseModel):
    id: Optional[str] = None
    title: str
    originalText: str
    plainExplanation: str
    category: str
    riskLevel: str  # Low | Medium | High
    baseScore: Optional[int] = None
    flags: Dict[str, bool] = {}
    entities: Dict[str, List[str]] = {}


class CompoundRisk(BaseModel):
    """Extra, patent-relevant field. Available for the Knowledge Graph & audit view."""
    clauses: List[str]
    dimension: str
    explanation: str
    boost: int


class MissingClause(BaseModel):
    title: str
    importance: str  # High | Medium | Low
    description: str
    recommendation: str


class AnalyzeResponse(BaseModel):
    documentType: str
    summary: str
    persona: Optional[str] = None
    riskScore: RiskScore
    clauses: List[ClauseOut]
    compoundRisks: List[CompoundRisk] = []
    missingClauses: List[MissingClause] = []
    entitiesSummary: Dict[str, List[str]] = {}


class FlashcardOut(BaseModel):
    question: str
    answer: str


class FlashcardsResponse(BaseModel):
    flashcards: List[FlashcardOut]


class ChatRequest(BaseModel):
    documentContext: dict
    question: str
    persona: Optional[str] = None
    history: List[Dict[str, Any]] = []


class ChatResponse(BaseModel):
    answer: str


class ScenarioRequest(BaseModel):
    documentContext: dict
    eventQuery: str
    persona: Optional[str] = None
    documentId: Optional[str] = None


class ScenarioResponse(BaseModel):
    event: str
    severity: str
    financialImpact: str
    compoundRisk: bool
    compoundDescription: str
    summaryVerdict: str
    recommendedActions: List[str]
    triggeredClauses: List[Dict[str, Any]]
    # Backward-compatible fields
    outcome: str = ""
    relevantClauses: List[str] = []


class CounterOfferRequest(BaseModel):
    clause: Dict[str, Any]
    tone: str = "collaborative"
    documentContext: Dict[str, Any] = {}


class EmailDraft(BaseModel):
    subject: str
    body: str
    tone: str


class CounterOfferResponse(BaseModel):
    flaw: str
    counterClause: str
    legalRationale: str
    emailDraft: EmailDraft


class RescoreRequest(BaseModel):
    documentId: Optional[str] = ""
    clauses: List[Dict[str, Any]]
    mitigatedIndices: List[int] = []
    persona: Optional[str] = None


class RescoreResponse(BaseModel):
    riskScore: RiskScore
    compoundRisks: List[CompoundRisk] = []
