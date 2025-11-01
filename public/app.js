/*
  This file is meant for demonstration purposes only. It is not intended for production use.
  It is a simple chatbot that uses the Managed Inference API to generate responses. Much
  of this code is janky, AI generated, and not production-ready.
*/

const chatEl = document.getElementById('chat');
const formEl = document.getElementById('chat-form');
const inputEl = document.getElementById('message');
const conversation = [];

function escapeHtml(str) {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

// Naive markdown renderer that supports fenced code blocks
function renderMarkdown(text) {
	const parts = [];
	const fence = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
	let lastIndex = 0;
	let match;
	while ((match = fence.exec(text)) !== null) {
		const before = text.slice(lastIndex, match.index);
		if (before) parts.push(renderNonCodeMarkdown(before));
		const lang = match[1] || 'plaintext';
		const code = match[2];
		parts.push(`<pre class="codeblock"><code class="lang-${lang}">${escapeHtml(code)}</code></pre>`);
		lastIndex = fence.lastIndex;
	}
	const after = text.slice(lastIndex);
	if (after) parts.push(renderNonCodeMarkdown(after));
	return parts.join('');
}

function renderNonCodeMarkdown(text) {
	const lines = text.split('\n');
	const out = [];
	let para = [];

	function flushPara() {
		if (para.length) {
			const content = renderInlineMarkdown(para.join(' '));
			out.push(`<p>${content}</p>`);
			para = [];
		}
	}

	for (const line of lines) {
		const trimmed = line.trim();
		if (trimmed === '') { flushPara(); continue; }
		const h = trimmed.match(/^(#{1,3})\s+(.*)$/);
		if (h) {
			flushPara();
			const level = h[1].length;
			out.push(`<h${level}>${renderInlineMarkdown(h[2])}</h${level}>`);
			continue;
		}
		para.push(line);
	}

	flushPara();
	return out.join('');
}

function renderInlineMarkdown(text) {
	// Preserve inline code first using placeholders
	const codePlaceholders = [];
	const withPlaceholders = text.replace(/`([^`]+)`/g, (_m, code) => {
		const idx = codePlaceholders.push(escapeHtml(code)) - 1;
		return `\u0000CODE${idx}\u0000`;
	});

	// Escape everything else
	let escaped = escapeHtml(withPlaceholders);

	// Bold **text**
	escaped = escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

	// Replace inline code placeholders
	escaped = escaped.replace(/\u0000CODE(\d+)\u0000/g, (_m, i) => `<code class="inline">${codePlaceholders[Number(i)]}</code>`);

	return escaped;
}

function appendMessage(role, text) {
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  if (role === 'assistant') {
    const toolHtml = tryRenderToolResult(text || '');
    div.innerHTML = toolHtml != null ? toolHtml : renderMarkdown(text || '');
  } else {
    div.textContent = text;
  }
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
}

function showLoading() {
  const div = document.createElement('div');
  div.className = 'msg assistant loading';
  div.innerHTML = 'Thinking<span class="dots"><span class="dot"></span><span class="dot"></span><span class="dot"></span></span>';
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
  return div;
}

function removeLoading(el) {
  if (el && el.parentNode) {
    el.parentNode.removeChild(el);
  }
}

function safeJsonParse(text) {
  try { return JSON.parse(text); } catch (_) { return null; }
}

function parseSseAssistantMessages(sseText) {
  const blocks = sseText.split(/\n\n+/);
  const messages = [];
  for (const block of blocks) {
    if (!block.startsWith('event:')) continue;
    const lines = block.split(/\n/);
    const eventName = (lines.find(l => l.startsWith('event:')) || '').slice(6).trim();
    if (eventName !== 'message') continue;
    const dataLine = lines.find(l => l.startsWith('data:')) || '';
    const payloadText = dataLine.slice(5).trim();
    const json = safeJsonParse(payloadText);
    const choice = json?.choices?.[0];
    const msg = choice?.message;
    const content = msg?.content || '';

    // Pull code from tool_calls and append as fenced blocks
    let codeBlocks = '';
    const toolCalls = Array.isArray(msg?.tool_calls) ? msg.tool_calls : [];
    for (const tc of toolCalls) {
      const toolName = tc?.function?.name || '';
      const argsStr = tc?.function?.arguments || '';
      const args = typeof argsStr === 'string' ? safeJsonParse(argsStr) : argsStr;
      const code = args?.code || '';
      if (code) {
        const lang = /python/i.test(toolName) ? 'python' : 'plaintext';
        codeBlocks += `\n\n\`\`\`${lang}\n${code}\n\`\`\``;
      }
    }

    const combined = (content + codeBlocks).trim();
    if (combined) messages.push(combined);
  }
  return messages;
}

function tryRenderToolResult(text) {
  const m = text.match(/^Tool\s+'([^']+)'\s+returned\s+result:\s*([\s\S]+)$/);
  if (!m) return null;
  const toolName = m[1];
  const jsonStr = m[2].trim();
  let parsed = null;
  try { parsed = JSON.parse(jsonStr); } catch (_) { /* ignore */ }
  if (!parsed) return null;

  const result = parsed?.structuredContent?.result || parsed?.result || {};
  const returnCode = typeof result.returncode === 'number' ? result.returncode : (parsed.returncode ?? null);
  const stdout = typeof result.stdout === 'string' ? result.stdout : '';
  const stderr = typeof result.stderr === 'string' ? result.stderr : '';
  const isError = !!parsed?.isError || (returnCode && returnCode !== 0);

  const badgeClass = isError ? 'badge badge-error' : 'badge badge-ok';
  const badgeText = returnCode != null ? `exit ${returnCode}` : (isError ? 'error' : 'ok');

  // Escape stdout/stderr for HTML
  const escStdout = escapeHtml(stdout);
  const escStderr = escapeHtml(stderr);

  return (
    `<div class="tool-result">` +
      `<div class="tool-header">` +
        `<span class="tool-name">${escapeHtml(toolName)}</span>` +
        `<span class="${badgeClass}">${badgeText}</span>` +
      `</div>` +
      (escStdout ? `<pre class="codeblock"><code class="lang-plaintext">${escStdout}</code></pre>` : '') +
      (escStderr ? `<pre class="codeblock stderr"><code class="lang-plaintext">${escStderr}</code></pre>` : '') +
    `</div>`
  );
}

formEl.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = inputEl.value.trim();
  if (!text) return;

  conversation.push({ role: 'user', content: text });
  appendMessage('user', text);
  inputEl.value = '';
  formEl.querySelector('button').disabled = true;

  try {
    const loadingEl = showLoading();
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: conversation })
    });
    const raw = await res.text();
    if (!res.ok) {
      const errJson = safeJsonParse(raw);
      const msg = (errJson && (errJson.error || errJson.message)) || res.statusText || 'Request failed';
      removeLoading(loadingEl);
      throw new Error(typeof msg === 'string' ? msg : JSON.stringify(errJson));
    }

    // Try JSON first
    const data = safeJsonParse(raw);
    if (data) {
      removeLoading(loadingEl);
      const choice = data?.choices?.[0];
      const msg = choice?.message;
      const content = msg?.content || '';
      let codeBlocks = '';
      const toolCalls = Array.isArray(msg?.tool_calls) ? msg.tool_calls : [];
      for (const tc of toolCalls) {
        const toolName = tc?.function?.name || '';
        const argsStr = tc?.function?.arguments || '';
        const args = typeof argsStr === 'string' ? safeJsonParse(argsStr) : argsStr;
        const code = args?.code || '';
        if (code) {
          const lang = /python/i.test(toolName) ? 'python' : 'plaintext';
          codeBlocks += `\n\n\`\`\`${lang}\n${code}\n\`\`\``;
        }
      }
      const finalReply = (content + codeBlocks) || JSON.stringify(data);
      conversation.push({ role: 'assistant', content: finalReply });
      appendMessage('assistant', finalReply);
      return;
    }

    // SSE parsing
    const msgs = parseSseAssistantMessages(raw);
    if (msgs.length) {
      removeLoading(loadingEl);
      for (const m of msgs) {
        conversation.push({ role: 'assistant', content: m });
        appendMessage('assistant', m);
      }
      return;
    }

    // Last resort: show raw
    removeLoading(loadingEl);
    conversation.push({ role: 'assistant', content: raw });
    appendMessage('assistant', raw);
  } catch (err) {
    appendMessage('assistant', `Error: ${err.message}`);
  } finally {
    formEl.querySelector('button').disabled = false;
    inputEl.focus();
  }
});


