// 埋点收集器：本地一口，收三件事，顺手给个 /stats 看分享率。
// node tools/collector.mjs [5178]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2] ?? 5178);
const outFile = path.resolve('out/events.jsonl');
fs.mkdirSync(path.dirname(outFile), { recursive: true });

const counts = new Map();
const server = http.createServer((req, res) => {
  const allow = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  };

  if (req.method === 'OPTIONS') {
    res.writeHead(204, allow);
    res.end();
    return;
  }

  if (req.method === 'POST' && req.url === '/evt') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const evt = JSON.parse(body);
        fs.appendFileSync(outFile, `${JSON.stringify(evt)}\n`, 'utf8');
        counts.set(evt.event, (counts.get(evt.event) ?? 0) + 1);
        console.log(`[evt] ${evt.event} ${JSON.stringify(evt.props)}`);
      } catch {
        console.log('[evt] 坏包，丢弃');
      }
      res.writeHead(204, allow);
      res.end();
    });
    return;
  }

  if (req.method === 'GET' && req.url === '/stats') {
    const exposure = counts.get('archive_exposure') ?? 0;
    const share = counts.get('archive_share') ?? 0;
    const body = {
      counts: Object.fromEntries(counts),
      shareRate: exposure ? Number((share / exposure).toFixed(3)) : 0,
    };
    res.writeHead(200, { ...allow, 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
    return;
  }

  res.writeHead(404, allow);
  res.end('no');
});

server.listen(port, '127.0.0.1', () => {
  console.log(`collector on http://127.0.0.1:${port} → ${outFile}`);
});
