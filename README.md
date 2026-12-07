# ClauseWise

**ClauseWise** is an AI- and knowledge-graph-powered contract intelligence platform that turns dense legal agreements (leases, employment contracts, NDAs, loan agreements, terms of service, and privacy policies) into plain-English explanations, multi-dimensional risk scores, interactive knowledge graphs, what-if simulations, and negotiation counter-offers.

Built around the **Multi-Dimensional Consumer Impact Scoring Framework (MCISF)**, ClauseWise models clauses, risk dimensions, compound clause interactions, signing personas, and real-world events inside a Neo4j property graph (with automatic in-memory and built-in parser fallbacks so demos never fail offline).

---

## Key Features

- **Multi-Format Ingestion & OCR**: Upload `.pdf`, `.docx`, or scanned images (`.png`, `.jpg`). Extracts digital text via `pdfplumber` / `python-docx` and falls back to Tesseract OCR (`pytesseract` + `pdf2image`) for scanned PDFs and images.
- **Persona-Weighted Risk Matrix**: Scores contracts across MCISF impact dimensions (`Financial Risk`, `Privacy Risk`, `Legal Restriction`, `Consumer Flexibility`, `Transparency`, `Time Commitment`, `Security Risk`, `Termination Risk`, `Liability Risk`) weighted by your signing persona (`Tenant`, `Employee`, `Student`, `Freelancer`, `Small Business Owner`, `Investor`, `Parent`, `Senior Citizen`).
- **Compound Risk Detection**: Identifies interacting clauses across a contract (e.g., `auto_renewal` + `non_refundable`, `unilateral_change` + `waiver_of_rights`, `long_lockin` + `penalty_fee`) that amplify total exposure.
- **Missing Safeguards & Protection Gap Detector**: Flags critical protective clauses *absent* from the contract based on its document type (e.g., missing security deposit return timeline, landlord entry notice, cure period, or personal-time IP carve-out).
- **Key Figures & Timelines Extraction**: Aggregates monetary amounts and notice/lock-in timeframes detected across clauses.
- **360° Circular Knowledge Graph**: Interactive SVG radial network mapping `Document → Category → Clause → Impact` nodes with glowing `COMPOUNDS_WITH` interior chords and node inspection drawers.
- **Interactive "What-If" Scenario Sandbox**: Simulates real-world events (early lease exit, late payment, property damage, warranty claims) via `Event → [:TRIGGERS] → Clause` graph traversal.
- **Live Risk Re-Scoring ("Simulate Fix")**: Toggle individual risky clauses as mitigated in the Clauses view to preview recalculated risk scores in real time.
- **Negotiation Counter-Offer & Email Drafter**: Generates flaw analyses, balanced replacement clauses, legal rationales, and ready-to-send emails in **Collaborative** or **Firm** tones.
- **Context-Aware Q&A Chat & Interactive Flashcards**: Persisted multi-turn chat scoped per document in MongoDB, plus 3D flip flashcards summarizing key obligations.
- **Executive Audit Report Export**: Generates clean Light or Dark-themed multi-page PDF reports via `html2pdf.js` or browser print.

---

## Architecture

```mermaid
flowchart LR
    FE["Frontend (React + Vite :5173)"] -->|REST + Firebase ID Token| BE["Backend API (Node + Express :5000)"]
    FE -.->|Firebase Auth| FB["Firebase Authentication"]
    BE -->|Persist Docs, Users & Chat| MDB[("MongoDB")]
    BE -->|Verify Tokens| FB
    BE -->|HTTP /analyze, /chat, /scenario, /counter-offer, /rescore| AI["AI Service (FastAPI :8000)"]
    AI -->|Cypher Graph Traversal| NEO[("Neo4j Aura / DB")]
    AI -->|OCR / Parsing| OCR["pdfplumber / python-docx / Tesseract"]
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, React Router v7, Axios, Firebase SDK, `pdfjs-dist`, `mammoth`, `html2pdf.js` |
| **Backend** | Node.js, Express 4, Mongoose (MongoDB), Firebase Admin SDK, Multer, `pdf-parse`, `mammoth`, Axios |
| **AI Service** | Python, FastAPI, Uvicorn, Pydantic, Neo4j Python Driver, `pdfplumber`, `python-docx`, `pytesseract`, `pdf2image`, Pillow |

---

## Project Structure

```text
ClauseWise/
├── frontend/                   # React + Vite web application
│   └── src/
│       ├── api/                # Axios client + offline-capable API wrappers
│       ├── components/         # KnowledgeGraph, ScenarioSimulator, NegotiationModal, AuditReportModal, ChatBox
│       ├── context/            # Firebase AuthContext
│       ├── pages/              # Landing, Dashboard, Upload, Analysis, Settings, Login, Signup
│       └── utils/              # Client-side textExtractor, legalAnalyzer, riskColors
├── backend/                    # Express REST API + MongoDB + Firebase Admin
│   └── src/
│       ├── config/             # MongoDB & Firebase Admin initialization
│       ├── controllers/        # auth, document, chat controllers
│       ├── middleware/         # Firebase JWT verification & error handling
│       ├── models/             # User, Document, ChatMessage schemas
│       ├── routes/             # /api/auth, /api/documents
│       └── services/           # aiService client + nodeLegalParser fallback
└── ai-service/                 # FastAPI NLP, OCR & Neo4j MCISF engine
    ├── main.py                 # FastAPI endpoints (/health, /analyze, /flashcards, /chat, /scenario, /counter-offer, /rescore, /graph)
    └── app/
        ├── extraction/         # PDF, DOCX, and Tesseract OCR extraction
        ├── graph/              # Neo4j client, graph_builder, risk_engine, scenario_engine
        ├── llm/                # LLMClient abstraction + deterministic templates
        ├── nlp/                # Clause splitter, entity extractor & MCISF rules
        └── services/           # analysis_service, chat_service, flashcard_service
```

---

## Getting Started

Run **all three services** (`ai-service`, `backend`, and `frontend`) in separate terminals for the full Neo4j + FastAPI pipeline.

### Prerequisites
- **Node.js** 18+ and **npm**
- **Python** 3.10+
- **MongoDB** (local or MongoDB Atlas)
- **Firebase project** (for Auth & Admin SDK credentials)
- **Optional (for Graph & Scanned OCR):** Neo4j Aura/local instance, `tesseract-ocr`, and `poppler-utils`

---

### 1. AI Service (`http://localhost:8000`)

```bash
cd ai-service
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS / Linux:
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Edit `ai-service/.env` with your Neo4j credentials (or leave `NEO4J_URI` blank to use in-memory MCISF scoring) and start the server:

```bash
uvicorn main:app --reload --port 8000
```

Verify at `http://localhost:8000/health`.

---

### 2. Backend (`http://localhost:5000`)

Create `backend/.env` (**never commit `.env` files**):

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/clausewise
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxx@your-project-id.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

AI_SERVICE_URL=http://localhost:8000
USE_MOCK_AI=false
```

Install dependencies and start:

```bash
cd backend
npm install
npm run dev
```

You should see `MongoDB connected successfully` and `Server running on http://localhost:5000`. Verify live AI/Neo4j connectivity at `GET http://localhost:5000/api/health`.

---

### 3. Frontend (`http://localhost:5173`)

Firebase client configuration lives in `frontend/src/config/firebase.js`.

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## API Overview

### Backend (`/api`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Backend & live `ai-service` / Neo4j status |
| `GET` / `PATCH` | `/api/auth/me` | Fetch or update user display `name` & default `persona` |
| `POST` | `/api/documents` | Upload contract (`file` + optional `persona`), analyze & generate flashcards |
| `GET` | `/api/documents` | List user contracts with risk score, type & summary |
| `GET` / `DELETE` | `/api/documents/:id` | Retrieve full audit or delete document + chat + Neo4j graph |
| `POST` | `/api/documents/:id/scenario` | Run "What-If" scenario simulation |
| `POST` | `/api/documents/:id/counter-offer` | Draft counter-clause & negotiation email (`collaborative` / `firm`) |
| `POST` | `/api/documents/:id/rescore` | Recompute risk score with simulated mitigated clauses |
| `GET` / `POST` | `/api/documents/:id/chat` | Fetch or send context-grounded contract Q&A messages |

### AI Service (`ai-service`)
- `GET /health`
- `POST /analyze`
- `POST /flashcards`
- `POST /chat`
- `POST /scenario`
- `POST /counter-offer`
- `POST /rescore`
- `GET /graph/{document_id}` & `DELETE /graph/{document_id}`

---

## AI Engine Modes & Fallbacks

1. **Python AI Service + Neo4j (Primary)**: When `USE_MOCK_AI=false` and `AI_SERVICE_URL` is reachable, contracts are processed via `ai-service` using OCR, MCISF rules, and Neo4j graph traversals (falling back to in-memory Python scoring if Neo4j is paused/unreachable).
2. **Built-in Node Parser Fallback**: If `ai-service` is offline, the Node backend parses `.pdf`/`.docx`/text buffers via `nodeLegalParser.js` so uploads, gaps, scenarios, and counter-offers continue working.
3. **LLM Integration**: Leave `LLM_PROVIDER=stub` for deterministic plain-English templates without an API key, or implement a provider branch inside `ai-service/app/llm/client.py`.
