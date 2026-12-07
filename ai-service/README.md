# ClauseWise AI Service

The Python microservice that does the actual work: OCR/text extraction, clause
classification, graph-based multi-dimensional risk scoring (Neo4j), scenario
simulation, and Q&A. The Node/Express backend calls this over HTTP and never
talks to Neo4j or does NLP itself.

## Contract with the Node backend

- `POST /analyze` (multipart: file, fileType, fileName, documentId, persona?)
  → `{ documentType, summary, persona, riskScore, clauses[], compoundRisks[], missingClauses[], entitiesSummary }`
- `POST /flashcards` (body: the analyze response) → `{ flashcards[] }`
- `POST /chat` (body: `{ documentContext, question, persona?, history? }`) → `{ answer }`
- `POST /scenario` (body: `{ documentContext, eventQuery, persona?, documentId? }`) → structured scenario verdict, severity, financial impact, compound flags, actions & triggered clauses
- `POST /counter-offer` (body: `{ clause, tone, documentContext }`) → `{ flaw, counterClause, legalRationale, emailDraft }`
- `POST /rescore` (body: `{ documentId?, clauses, mitigatedIndices, persona? }`) → `{ riskScore, compoundRisks }`
- `GET /graph/{document_id}` & `DELETE /graph/{document_id}` — inspect or clean up a document's Neo4j subgraph

`documentContext.documentId` is what lets `/chat` traverse the same graph
that `/analyze` built, so scenario questions use real Event→Clause edges
instead of guessing.

## 1. System dependencies (OCR)

```bash
# macOS
brew install tesseract poppler

# Ubuntu/Debian
sudo apt-get install tesseract-ocr poppler-utils
```

## 2. Python setup

```bash
cd ai-service
python3 -m venv venv
source venv/bin/activate          # venv\Scripts\activate on Windows
pip install -r requirements.txt
python -m spacy download en_core_web_sm
```

(If you skip the spaCy model download, the clause splitter still works —
it falls back to a plain sentencizer, just less accurate on messy scans.)

## 3. Configure

```bash
cp .env.example .env
```

Fill in your Neo4j credentials (`NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD`).
Leave `LLM_PROVIDER=stub` — the whole pipeline works without any LLM key,
using the template-based plain-language layer in `app/llm/templates.py`.
When you get an API key later, implement the provider branch in
`app/llm/client.py` (the interface is already there; nothing else changes).

## 4. Run

```bash
uvicorn main:app --reload --port 8000
```

Check `http://localhost:8000/health` — it reports whether Neo4j connected.

## 5. Point the Node backend at it

In `backend/.env`, set:

```
AI_SERVICE_URL=http://localhost:8000
USE_MOCK_AI=false
```

Then `npm run dev` the backend as usual. Uploading a document now runs the
real pipeline instead of returning the hardcoded mock.

## How the graph is used (for the writeup)

Four node types, matching the original design doc:
- `Document`, `Clause`, `Impact`, `Persona`, `Event`

Relationships:
- `(Document)-[:HAS_CLAUSE]->(Clause)`
- `(Clause)-[:AFFECTS {weight}]->(Impact)` — per-category weights in `app/nlp/rules.py`
- `(Clause)-[:COMPOUNDS_WITH {dimension, boost}]->(Clause)` — compound-risk pairs
- `(Persona)-[:PRIORITIZES {weight}]->(Impact)`
- `(Event)-[:TRIGGERS]->(Clause)` — scoped per document, used by scenario simulation

Scoring (`app/graph/risk_engine.py`) runs an actual Cypher traversal to sum
weighted contributions per Impact dimension, then applies compound-risk
boosts found via `COMPOUNDS_WITH` edges, then (optionally) re-weights by a
persona's priorities for the overall score. If Neo4j is unreachable, the
same math runs in pure Python (`_fallback_*` functions) so a flaky Aura
connection never breaks a live demo — but the primary/graded path is the
real graph traversal.

The part most worth deepening for a patent angle is `app/nlp/rules.py`
(`CATEGORY_IMPACT_WEIGHTS`, `COMPOUND_RULES`) — that's the whole scoring
methodology in one place, deliberately separated from the graph/API plumbing
so it's easy to iterate on and defend as the novel contribution.
