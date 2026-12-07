from typing import List, Optional
from pydantic import BaseModel


class RiskDimension(BaseModel):
    label: str
    score: int


class RiskScore(BaseModel):
    overall: int
    dimensions: List[RiskDimension]


class ClauseOut(BaseModel):
    title: str
    originalText: str
    plainExplanation: str
    category: str
    riskLevel: str  # Low | Medium | High


class CompoundRisk(BaseModel):
    """Extra, patent-relevant field. Ignored by the frontend (Mixed schema),
    available for the Clause Explorer / research write-up later."""
    clauses: List[str]
    dimension: str
    explanation: str
    boost: int


class AnalyzeResponse(BaseModel):
    documentType: str
    summary: str
    riskScore: RiskScore
    clauses: List[ClauseOut]
    compoundRisks: List[CompoundRisk] = []


class FlashcardOut(BaseModel):
    question: str
    answer: str


class FlashcardsResponse(BaseModel):
    flashcards: List[FlashcardOut]


class ChatRequest(BaseModel):
    documentContext: dict
    question: str
    persona: Optional[str] = None


class ChatResponse(BaseModel):
    answer: str


class ScenarioRequest(BaseModel):
    documentContext: dict
    eventQuery: str
    persona: Optional[str] = None


class ScenarioResponse(BaseModel):
    event: str
    outcome: str
    relevantClauses: List[str]
