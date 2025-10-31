import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;
const apiKey = process.env.INFERENCE_KEY;
const baseUrl = process.env.INFERENCE_URL;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

app.post('/api/chat', async (req, res) => {
  const clientMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
  if (clientMessages.length === 0) {
    res.status(400).json({ error: 'messages array is required' });
    return;
  }

  if (!apiKey || !baseUrl) {
    res.status(500).json({ error: 'Server not configured. Missing INFERENCE_KEY and/or INFERENCE_URL.' });
    return;
  }

  try {
    const url = `${baseUrl.replace(/\/$/, '')}/v1/agents/heroku`;
    const payload = {
      model: 'claude-4-sonnet',
      tools: [
        { type: 'mcp', name: 'code_exec_python' }
      ],
      messages: clientMessages
    };

    const response = await axios.post(url, payload, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 60000,
    });

    res.type('text/plain').send(response.data);
  } catch (err) {
    const status = err.response?.status || 500;
    const detail = err.response?.data || err.message || 'Unknown error';
    res.status(status).json({ error: 'Upstream error', detail });
  }
});

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Server running on http://localhost:${port}`);
});


