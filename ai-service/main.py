import logging
import threading
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.schemas import (
    AnalyzeResponse, FlashcardsResponse, ChatRequest, ChatResponse,
    ScenarioRequest, ScenarioResponse, CounterOfferRequest, CounterOfferResponse,
    RescoreRequest, RescoreResponse,
)
from app.services.analysis_service import analyze_document, rescore_clauses
from app.services.flashcard_service import generate_flashcards
from app.services.chat_service import answer_question
from app.graph import neo4j_client, scenario_engine, graph_builder
from app.llm.client import llm_client

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("clausewise-ai")

app = FastAPI(title="ClauseWise AI Service", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten to the Node backend's URL in production
    allow_methods=["*"],
    allow_headers=["*"],
)


def _connect_neo4j():
    try:
        neo4j_client.ensure_constraints()
        logger.info("Connected to Neo4j and ensured constraints")
    except Exception as e:
        logger.warning("Could not connect to Neo4j (%s) - "
                       "the service will fall back to in-memory scoring", e)


@app.on_event("startup")
def on_startup():
    if not settings.neo4j_configured:
        logger.warning("NEO4J_URI/NEO4J_PASSWORD not set - running with in-memory scoring only")
        return
    # Run the connection attempt off the startup path. A paused Aura instance
    # or a blocked port makes this hang, and a hanging startup event means
    # uvicorn never finishes booting and never serves a single request.
    t = threading.Thread(target=_connect_neo4j, name="neo4j-connect", daemon=True)
    t.start()
    t.join(timeout=settings.NEO4J_TIMEOUT + 2)
    if t.is_alive():
        logger.warning("Neo4j still connecting after %ss - continuing startup; "
                       "analysis will use in-memory scoring until it succeeds",
                       settings.NEO4J_TIMEOUT + 2)


@app.on_event("shutdown")
def on_shutdown():
    neo4j_client.close_driver()


@app.get("/health")
def health():
    return {"success": True, "neo4jConfigured": settings.neo4j_configured, "llmProvider": settings.LLM_PROVIDER}


@app.post("/analyze", response_model=AnalyzeResponse)
async def analyze(
    file: UploadFile = File(...),
    fileType: str = Form(...),
    fileName: str = Form(...),
    documentId: str = Form(...),
    persona: str = Form(None),
):
    try:
        file_bytes = await file.read()
        result = analyze_document(
            file_bytes=file_bytes,
            file_type=fileType,
            file_name=fileName,
            document_id=documentId,
            persona=persona,
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        logger.exception("Analysis failed")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {e}")


@app.post("/flashcards", response_model=FlashcardsResponse)
async def flashcards(analysisResult: dict):
    try:
        return generate_flashcards(analysisResult)
    except Exception as e:
        logger.exception("Flashcard generation failed")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/chat", response_model=ChatResponse)
async def chat(payload: ChatRequest):
    try:
        answer = answer_question(
            payload.question,
            payload.documentContext,
            payload.persona,
            payload.history,
        )
        return {"answer": answer}
    except Exception as e:
        logger.exception("Chat failed")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/scenario", response_model=ScenarioResponse)
async def scenario(payload: ScenarioRequest):
    """Dedicated scenario simulation for the interactive 'What-If' sandbox."""
    try:
        clauses = payload.documentContext.get("clauses", [])
        normalized = [{**c, "flags": c.get("flags", {}), "entities": c.get("entities", {})} for c in clauses]
        compound_risks = payload.documentContext.get("compoundRisks", [])
        doc_id = payload.documentId or payload.documentContext.get("documentId", "")
        sim = scenario_engine.simulate(payload.eventQuery, doc_id, normalized, compound_risks=compound_risks)
        outcome = llm_client.answer_scenario(sim["event"], sim["day_count"], sim["clauses"])
        return {
            "event": sim["event"],
            "severity": sim["severity"],
            "financialImpact": sim["financialImpact"],
            "compoundRisk": sim["compoundRisk"],
            "compoundDescription": sim["compoundDescription"],
            "summaryVerdict": outcome,
            "recommendedActions": sim["recommendedActions"],
            "triggeredClauses": sim["clauses"][:4],
            "outcome": outcome,
            "relevantClauses": [c.get("title", "") for c in sim["clauses"]],
        }
    except Exception as e:
        logger.exception("Scenario simulation failed")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/counter-offer", response_model=CounterOfferResponse)
async def counter_offer(payload: CounterOfferRequest):
    try:
        return llm_client.generate_counter_offer(payload.clause, payload.tone, payload.documentContext)
    except Exception as e:
        logger.exception("Counter-offer generation failed")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/rescore", response_model=RescoreResponse)
async def rescore(payload: RescoreRequest):
    try:
        return rescore_clauses(
            payload.documentId or "",
            payload.clauses,
            payload.mitigatedIndices,
            payload.persona,
        )
    except Exception as e:
        logger.exception("Rescore failed")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/graph/{document_id}")
async def get_graph(document_id: str):
    if not settings.neo4j_configured:
        return {"success": False, "source": "in-memory", "clauses": [], "compounds": []}
    try:
        data = graph_builder.get_document_graph(document_id)
        return {"success": True, "source": "neo4j", **data}
    except Exception as e:
        logger.warning("Failed to fetch graph from Neo4j: %s", e)
        return {"success": False, "source": "in-memory", "clauses": [], "compounds": []}


@app.delete("/graph/{document_id}")
async def delete_graph(document_id: str):
    if not settings.neo4j_configured:
        return {"success": True, "deleted": False}
    deleted = graph_builder.delete_document_graph(document_id)
    return {"success": True, "deleted": deleted}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=settings.PORT, reload=True)