## Heroku AI Chatbot (Node.js + /agents)

Simple Node.js web app that proxies to Heroku Managed Inference using the `/agents` endpoint with the `claude-4-sonnet` model.

### Configuration
Set these environment variables locally and on Heroku:
- `INFERENCE_KEY` – Bearer token used to call Managed Inference
- `INFERENCE_URL` – Base URL for the Inference API (example: `https://us.inference.heroku.com`)

### Run locally
```bash
npm install
npm run dev
# open http://localhost:3000
```

### Deploy to Heroku
```bash
heroku create <your-app>
heroku git:remote -a <your-app>
git push heroku master
```

### API
`POST /api/chat` with JSON `{ "message": "..." }` returns `{ "reply": "..." }`.

### Notes
- code_exec_python access: The backend includes `tools: [{ type: 'mcp', name: 'code_exec_python' }]` in the `/agents` call to allow the assistant to execute Python when needed. Ask it to "run Python" and it can use the tool. This tool must be deployed to Heroku and attached via the Managed Inference and Agents dashboard page.
- Code display: Assistant replies are rendered as markdown with fenced code blocks. Python is shown with styled blocks for readability.
- The server tries to normalize a few common response shapes. If it can’t find a direct reply, it returns the raw provider payload as JSON.
- For production, consider adding request validation, logging, and rate limiting. This repo is a demo and is NOT intended for production use.

### Other Relevant Links
- [Official Demo App Repo](https://github.com/heroku-reference-apps/managed-inference-chat)
- [Code-Exec-Python Repo](https://github.com/heroku/mcp-code-exec-python)
- [Heroku AI](https://www.heroku.com/ai/)
- [Managed Inference and Agents Docs](https://devcenter.heroku.com/articles/heroku-inference)
- [MCP on Heroku Docs](https://devcenter.heroku.com/articles/heroku-inference-working-with-mcp)
- [Heroku CLI](https://devcenter.heroku.com/articles/heroku-cli)