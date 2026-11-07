import http from 'node:http';

/**
 * Lightweight mock OpenAI-compatible server for integration testing.
 * Strictly checks that no canary secret values are passed in the request body.
 */
export function createMockLlmServer() {
  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && (req.url === '/chat/completions' || req.url === '/v1/chat/completions')) {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });

      req.on('end', () => {
        // Assert authorization header is present
        const authHeader = req.headers['authorization'];
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: { message: 'Missing Authorization header' } }));
          return;
        }

        // Privacy check: inspect raw body
        if (body.includes('CANARY_SECRET') || body.includes('TOP_SECRET')) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: { message: 'Privacy violation: secret found in LLM payload' } }));
          return;
        }

        try {
          const parsed = JSON.parse(body);
          const messages = parsed.messages || [];
          const userMsg = messages.find((m) => m.role === 'user');
          const payload = userMsg ? JSON.parse(userMsg.content) : { fields: [] };

          const mappings = [];
          for (const f of payload.fields || []) {
            const label = (f.label || '').toLowerCase();
            if (label.includes('full name') || label.includes('candidate name')) {
              mappings.push({ field_id: f.id, key: 'full_name', confidence: 0.98 });
            } else if (label.includes('email')) {
              mappings.push({ field_id: f.id, key: 'email', confidence: 0.95 });
            } else if (label.includes('combined address') || label.includes('full address')) {
              mappings.push({
                field_id: f.id,
                key: null,
                template: '{house_no}, {street}, {city} - {pincode}',
                confidence: 0.92,
              });
            } else if (label.includes('low confidence field')) {
              mappings.push({ field_id: f.id, key: 'full_name', confidence: 0.3 }); // below 0.5 threshold
            } else if (label.includes('hallucinated key')) {
              mappings.push({ field_id: f.id, key: 'non_existent_key_xyz', confidence: 0.9 });
            } else {
              mappings.push({ field_id: f.id, key: null, confidence: 0.8 });
            }
          }

          const responseData = {
            id: 'mock-chatcmpl-123',
            object: 'chat.completion',
            created: Math.floor(Date.now() / 1000),
            model: parsed.model || 'mock-model',
            choices: [
              {
                index: 0,
                message: {
                  role: 'assistant',
                  content: JSON.stringify({ mappings }),
                },
                finish_reason: 'stop',
              },
            ],
          };

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(responseData));
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: { message: String(err) } }));
        }
      });
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'Not Found' } }));
    }
  });

  return server;
}

// If run directly via node testbed/mock-llm.mjs
if (process.argv[1] && process.argv[1].endsWith('mock-llm.mjs')) {
  const port = process.env.PORT || 9876;
  const server = createMockLlmServer();
  server.listen(port, () => {
    console.log(`Mock LLM server listening on http://localhost:${port}`);
  });
}
