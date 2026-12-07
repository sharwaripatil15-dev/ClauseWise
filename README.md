## Setupp



### 1. Backend `.env`
don't commit/share .env file anywhere else - it has real database and Firebase credentials
in it.

### 2. Backend
```
cd backend
npm install
npm run dev
```
Should print `MongoDB connected successfully` then `Server running on http://localhost:5000`.
Keep this terminal running.

### 3. Frontend
```
cd frontend
npm install
npm run dev
```
Opens on http://localhost:5173. Firebase client config is already committed in
`src/config/firebase.js` - nothing to fill in there.

You need **both** the backend and frontend running at the same time (two terminals)
for the app to actually work - the frontend calls `localhost:5000` directly.

## What's working end to end
- Signup / login (Firebase Auth)
- Upload (PDF/DOCX/image) -> backend -> AI analysis -> MongoDB
- Analysis page: summary, risk score breakdown, clauses, flashcards
- Chat scoped per document, with persisted history
- Delete document
- Settings (edit display name)

## Not done yet
- Real AI integration (currently mocked - see `aiService.js` for the expected
  request/response shape each endpoint needs to match)

## Working together (no git)
We're not using GitHub for this, so please don't edit and send zips back over each
other - talk before touching a file the other person is working on, or we'll lose
each other's changes with no way to recover them and if you want to work on git create a repo and give access so that we can make changes there.