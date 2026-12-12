# ClauseWise

**ClauseWise** is an AI- and knowledge-graph-powered contract intelligence platform built to help everyday users—tenants, students, employees, freelancers, parents, investors, small business owners, and senior citizens—understand legal agreements before signing them. It turns dense PDFs, Word documents, and scanned contracts into plain-English explanations, multi-dimensional risk scores, interactive knowledge graphs, what-if simulations, side-by-side comparisons, and negotiation counter-offers.

Built around the **Multi-Dimensional Consumer Impact Scoring Framework (MCISF)**, ClauseWise models clauses, impact dimensions, compound clause interactions, signing personas, and real-world events inside a **Neo4j** property graph—backed by deterministic in-memory Python and Node/client fallbacks so analysis works reliably even offline or without GPU/LLM API keys.

---

## Problem Statement & Aim

People routinely sign rental leases, loan contracts, employment offers, freelance agreements, admission forms, insurance policies, and app terms of service without understanding hidden liabilities or interacting traps. Existing legal-NLP tools are typically built for lawyers or enterprise CLM teams, extract clauses without plain-language explanations, or score clauses in isolation.

**ClauseWise bridges this gap** by:
1. Extracting text from digital `.pdf`, `.docx`, `.txt`, and scanned image (`.png`, `.jpg`) documents (with Tesseract OCR fallback).
2. Segmenting contracts into clauses, classifying each across 11 legal categories, and extracting monetary figures and timelines.
3. Explaining every clause in clear, plain English with traceable risk flags.
4. Computing persona-weighted **0–100 MCISF risk scores** across multiple impact dimensions and flagging **compound risk pairs** (e.g., *auto-renewal + non-refundable*) via a knowledge graph.
5. Providing document-scoped Q&A, risk-ranked flashcards, what-if scenario simulation, contract version comparison, and ready-to-send negotiation counter-offers.

---

## Key Features

- **Multi-Format Ingestion & OCR**: Upload `.pdf`, `.docx`, `.txt`, or scanned images (`.png`, `.jpg`). Extracts digital text via `pdfplumber` / `python-docx` and falls back to Tesseract OCR (`pytesseract` + `pdf2image`) for scanned pages, alongside client-side extraction (`pdfjs-dist`, `mammoth`).
- **MCISF Persona-Weighted Risk Matrix**: Evaluates risk across multi-dimensional consumer impact categories (`Financial Risk`, `Privacy Risk`, `Legal Restriction`, `Consumer Flexibility`, `Transparency`, `Time Commitment`, `Security Risk`, plus `Termination Risk` and `Liability Risk` views) weighted by your signing persona (`Student`, `Tenant`, `Employee`, `Parent`, `Investor`, `Freelancer`, `Small Business Owner`, `Senior Citizen`).
- **Compound Risk Detection (Neo4j Graph)**: Detects interacting clause flags across a contract (`auto_renewal + no_reminder`, `auto_renewal + non_refundable`, `non_refundable + penalty_fee`, `data_sale + waiver_of_rights`, `unilateral_change + waiver_of_rights`, `long_lockin + penalty_fee`) that amplify total exposure.
- **Missing Safeguards & Protection Gap Detector**: Flags critical protective clauses *absent* from the contract based on its inferred document type (e.g., missing security deposit return timeline, landlord entry notice, written cure period, or liability cap).
- **Key Figures & Timelines Extraction**: Aggregates monetary amounts (`₹`, `Rs.`, `INR`, `$`, `USD`) and durations/notice periods across clauses.
- **Interactive Knowledge Graph**: Visualizes `Document → Clause → Impact` relationships alongside `COMPOUNDS_WITH` interactions and node inspection details.
- **Interactive "What-If" Scenario Sandbox**: Simulates real-world events (canceling a subscription, missing a payment, early lease/contract exit, requesting a refund, warranty claims, disputes) via `Event → [:TRIGGERS] → Clause` traversal.
- **Live Risk Re-Scoring ("Simulate Fix")**: Toggle individual risky clauses as mitigated in the Clauses tab to preview recalculated overall and dimension scores in real time.
- **Negotiation Counter-Offer & Email Drafter**: Generates flaw analyses, balanced replacement clauses, legal rationales, and ready-to-send negotiation emails in **Collaborative** or **Firm** tones.
- **Document-Scoped Q&A Chatbot & Flashcards**: Persisted multi-turn chat grounded strictly in the uploaded contract (stored in MongoDB), plus 3D flip flashcards prioritizing the highest-risk clause categories first.
- **Side-by-Side Contract Comparison (`/compare`)**: Compare two contract versions (e.g., initial draft vs. negotiated revision) to inspect risk deltas and clause-level changes.
- **Executive Audit Report Export**: Generates Light or Dark-themed multi-page PDF audit reports via `html2pdf.js` or browser print.

---

## System Architecture

ClauseWise uses a **Three-Tier Architecture** with Firebase authentication, MongoDB persistence, and a FastAPI + Neo4j AI service:

```mermaid
flowchart LR
    FE["Tier 1: Frontend (React 19 + Vite :5173)"] -->|HTTPS + Firebase ID Token| BE["Tier 2: Backend API (Node + Express :5000)"]
    FE -.->|Auth & Token| FB["Firebase Authentication"]
    BE -->|Persist Users, Docs & Chat| MDB[("MongoDB")]
    BE -->|Verify ID Token| FB
    BE -->|REST /analyze, /chat, /scenario, /counter-offer, /rescore| AI["Tier 3: AI Service (Python + FastAPI :8000)"]
    AI -->|Cypher Traversal| NEO[("Neo4j Knowledge Graph")]
    AI -->|Fallback Rules| PYMEM["In-Memory MCISF Engine"]
    AI -->|OCR / Parsing| OCR["pdfplumber / python-docx / Tesseract"]
```

---

## MCISF Scoring & Knowledge Graph Model

### Graph Schema (`ai-service/app/graph/`)
- **Nodes:** `Document`, `Clause`, `Impact`, `Persona`, `Event`
- **Relationships:**
  - `(Document)-[:HAS_CLAUSE]->(Clause)`
  - `(Clause)-[:AFFECTS {weight}]->(Impact)`
  - `(Clause)-[:COMPOUNDS_WITH {dimension, boost, explanation}]->(Clause)`
  - `(Persona)-[:PRIORITIZES {weight}]->(Impact)`
  - `(Event)-[:TRIGGERS]->(Clause)`

### Scoring Formula (`app/graph/risk_engine.py`)
- **Base Clause Score (`c`):** `30` (0 risk flags → `Low`), `55` (1 flag → `Medium`), or `80` (2+ flags → `High`).
- **Dimension Score (`D`):**
  $$D = \min\left(100,\ \frac{\sum (w \times c)}{\max(0.6 \times n,\ 1)}\right)$$
  where `w` is the category-to-impact weight and `n` is the number of contributing clauses.
- **Compound Boost (`D'`):** Matching `COMPOUNDS_WITH` pairs add a fixed `+15` to `+25` boost to the affected dimension (`D' = min(100, D + boost)`).
- **Overall Score:** Persona-weighted average across impact dimensions (`0–100`).

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, React Router v7, Axios, Firebase SDK, `pdfjs-dist`, `mammoth`, `html2pdf.js` |
| **Backend** | Node.js, Express 4, Mongoose (MongoDB), Firebase Admin SDK, Multer, `pdf-parse`, `mammoth`, Axios |
| **AI Service** | Python 3.10+, FastAPI, Uvicorn, Pydantic, Neo4j Python Driver, `pdfplumber`, `python-docx`, `pytesseract`, `pdf2image`, Pillow |

---

## Project Structure

```text
ClauseWise/
├── frontend/                   # React + Vite web application (:5173)
│   └── src/
│       ├── api/                # Axios client + backend/offline API wrappers
│       ├── components/         # KnowledgeGraph, ScenarioSimulator, NegotiationModal, AuditReportModal, ChatBox, RiskRadarChart
│       ├── config/             # Firebase client configuration
│       ├── context/            # Firebase AuthContext
│       ├── pages/              # Landing, Login, Signup, Dashboard, Upload, Analysis, Compare, Settings
│       ├── routes/             # ProtectedRoute guard
│       └── utils/              # Client-side textExtractor, legalAnalyzer, riskColors, sampleContracts
├── backend/                    # Express REST API + MongoDB + Firebase Admin (:5000)
│   └── src/
│       ├── config/             # MongoDB & Firebase Admin initialization
│       ├── controllers/        # authController, documentController, chatController
│       ├── middleware/         # Firebase JWT verification & error handling
│       ├── models/             # User, Document, ChatMessage schemas
│       ├── routes/             # /api/auth, /api/documents, /api/documents/:id/chat
│       └── services/           # aiService client + nodeLegalParser fallback
└── ai-service/                 # FastAPI NLP, OCR & Neo4j MCISF engine (:8000)
    ├── main.py                 # FastAPI endpoints (/health, /analyze, /flashcards, /chat, /scenario, /counter-offer, /rescore, /graph)
    └── app/
        ├── extraction/         # PDF, DOCX, and Tesseract OCR extraction
        ├── graph/              # neo4j_client, graph_builder, risk_engine, scenario_engine
        ├── llm/                # LLMClient abstraction + deterministic plain-English templates
        ├── nlp/                # clause_extractor & MCISF rules/keywords/compound patterns
        └── services/           # analysis_service, chat_service, flashcard_service
```

---

## Evaluation Snapshot

Evaluated on an initial 12-document benchmark set (rental, loan, employment, insurance, and online terms; 60 hand-labelled clauses) using the rule-based classifier and template explanations:

| Metric | What It Measures | Result |
| --- | --- | --- |
| **Character Error Rate (CER)** | OCR accuracy across 20 scanned pages | `3.25%` |
| **Macro-F1** | Clause classification across 11 categories | `0.883` |
| **Chatbot Recall@1 / Recall@3** | Correct source clause ranked 1st / top 3 (11 questions) | `90.9%` / `100%` |
| **Spearman $\rho$** | Correlation between risk-score ranking and manual labels | `0.883` |
| **Compound-Risk Detection** | Risky clause combinations identified | `3 / 3` (`0` false alarms) |
| **Coleman–Liau Index** | Readability grade level of plain-English explanations | `7.14` |

---

## Safety, Privacy & Sustainability

- **Data Isolation:** Users authenticate via Firebase and can view, query, or delete only their own documents and chat histories.
- **Deterministic & Traceable Scoring:** Every risk score comes from explicit MCISF rules and graph edges traceable back to specific clauses—never opaque black-box scoring.
- **Scope Disclaimer:** ClauseWise is an informational document-understanding aid and does not constitute formal legal advice.
- **Sustainable Design:** Paperless digital workflow using open-source tools (`pdfplumber`, `Tesseract`, `FastAPI`, `React`, `MongoDB`) that runs on standard laptops without a GPU. Aligned with **UN SDGs 9, 12, and 16**.

---

## Getting Started

Run **all three services** (`ai-service`, `backend`, and `frontend`) in separate terminals for the full Neo4j + FastAPI pipeline.

### Prerequisites
- **Node.js** 18+ and **npm**
- **Python** 3.10+
- **MongoDB** (local instance or MongoDB Atlas)
- **Firebase project** (for Authentication & Admin SDK credentials)
- **Optional (for Neo4j Graph & Scanned OCR):** Neo4j Aura/local instance, `tesseract-ocr`, and `poppler-utils`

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

Configure `ai-service/.env` with your Neo4j credentials (or leave `NEO4J_URI` blank to use in-memory MCISF scoring) and start the server:

```bash
uvicorn main:app --reload --port 8000
```

Verify at `http://localhost:8000/health`.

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

Verify live backend/AI/Neo4j status at `GET http://localhost:5000/api/health`.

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

## AI Engine Modes & Graceful Fallbacks

1. **Python AI Service + Neo4j (Primary):** When `USE_MOCK_AI=false` and `AI_SERVICE_URL` is reachable, contracts run through `ai-service` using OCR, MCISF rules, and Neo4j graph traversals (falling back to in-memory Python scoring if Neo4j is paused or unreachable).
2. **Built-in Node Parser Fallback:** If `ai-service` is offline, the Node backend parses `.pdf`/`.docx`/text buffers via `backend/src/services/nodeLegalParser.js` so uploads, gap detection, scenarios, and counter-offers keep working.
3. **Client-Side Offline Fallback:** If the backend is unreachable, `frontend/src/utils/legalAnalyzer.js` extracts and scores contracts directly in the browser with `localStorage` persistence.
4. **LLM Integration:** Keep `LLM_PROVIDER=stub` for deterministic plain-English templates without an API key, or implement a provider branch inside `ai-service/app/llm/client.py`.

---

## Project Team

Developed as an **EDI Project** at **Vishwakarma Institute of Technology, Pune** (*Department of Computer Engineering*):
- **Guided by:** Dr. Rahul Diwate
- **Team Members:** Rohan Patil, Sanika Patil, Sharwari Patil, Poojith Pagadekal
