import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT) || 8080;
const MAX_BODY = 2_000_000; // bytes
const COMPILE_TIMEOUT_MS = 120_000;

function sanitizeLog(log, max = 4000) {
  if (!log || typeof log !== 'string') return '';
  return log
    .replace(/\\/g, '/')
    .slice(-max)
    .replace(/[^\x20-\x7E\n\r]/g, '?');
}

async function readJsonBody(req, maxBytes) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new Error('Payload too large');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return null;
  return JSON.parse(raw);
}

function runPdflatex(cwd, mainFile, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'pdflatex',
      [
        '-interaction=nonstopmode',
        '-halt-on-error',
        `-output-directory=${cwd}`,
        mainFile,
      ],
      { cwd, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    let log = '';
    const onData = (b) => {
      log += b.toString();
      if (log.length > 200_000) log = log.slice(-100_000);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);

    const t = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('Compile timeout'));
    }, timeoutMs);

    child.on('error', (err) => {
      clearTimeout(t);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(t);
      resolve({ code: code ?? 1, log });
    });
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
    return;
  }

  if (req.method !== 'POST' || !req.url?.startsWith('/generate-pdf')) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }

  let body;
  try {
    body = await readJsonBody(req, MAX_BODY);
  } catch {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid JSON body' }));
    return;
  }

  const latex = body?.latex;
  const mainFileName =
    typeof body?.mainFileName === 'string' ? body.mainFileName : 'main.tex';
  if (typeof latex !== 'string' || !latex.trim()) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Missing latex string' }));
    return;
  }

  const safeName = path.basename(mainFileName).replace(/[^a-zA-Z0-9._-]/g, '') || 'main.tex';
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), `rt-pdf-${randomUUID()}-`));

  try {
    const texPath = path.join(dir, safeName);
    await fs.writeFile(texPath, latex, 'utf8');

    let runLog = '';
    for (let pass = 0; pass < 2; pass++) {
      const r = await runPdflatex(dir, safeName, COMPILE_TIMEOUT_MS);
      runLog += r.log;
      if (r.code === 0) break;
      if (pass === 1) {
        res.writeHead(422, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'LaTeX compile failed',
            log: sanitizeLog(runLog),
          }),
        );
        return;
      }
    }

    const pdfName = safeName.replace(/\.tex$/i, '') + '.pdf';
    const pdfPath = path.join(dir, pdfName);
    const buf = await fs.readFile(pdfPath);
    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Length': String(buf.length),
    });
    res.end(buf);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: msg, log: '' }));
  } finally {
    try {
      await fs.rm(dir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
});

server.listen(PORT, () => {
  console.log(`Resume Tailor PDF service on port ${PORT}`);
});
