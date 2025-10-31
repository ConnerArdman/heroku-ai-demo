## Heroku AI Chatbot (Node.js + /agents)

Simple Node.js web app that proxies to Heroku Managed Inference using the `/agents` endpoint with the `claude-4-sonnet` model.

### Prerequisites
- Node 20+
- Heroku account and access to Managed Inference
- An API key that can call Heroku Managed Inference

### Configuration
Set these environment variables locally and on Heroku:
- `HEROKU_API_KEY` – Bearer token used to call Managed Inference
- `HEROKU_AI_BASE_URL` – Base URL for the Inference API (example: `https://api.heroku.com/ai` or as provided)

You can export env vars locally before running:
```bash
export HEROKU_API_KEY=... \
  HEROKU_AI_BASE_URL=...
```

### Run locally
```bash
npm install
npm run dev
# open http://localhost:3000
```

### Deploy to Heroku
```bash
heroku create <your-app>
heroku config:set HEROKU_API_KEY=... -a <your-app>
heroku config:set HEROKU_AI_BASE_URL=... -a <your-app>

git init && git add . && git commit -m "initial"
heroku git:remote -a <your-app>
git push heroku master
```

### API
`POST /api/chat` with JSON `{ "message": "..." }` returns `{ "reply": "..." }`.

### Notes
- mcp-exec-python access: The backend includes `tools: [{ type: 'mcp', name: 'mcp-exec-python' }]` in the `/agents` call to allow the assistant to execute Python when needed. Ask it to "run Python" and it can use the tool.
- Code display: Assistant replies are rendered as markdown with fenced code blocks. Python is shown with styled blocks for readability.
- The server tries to normalize a few common response shapes. If it can’t find a direct reply, it returns the raw provider payload as JSON.
- For production, consider adding request validation, logging, and rate limiting.


