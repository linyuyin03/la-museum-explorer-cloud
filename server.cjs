// Local preview only (not deployed): serves the files in ./public at http://127.0.0.1:3000
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, 'public');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
http.createServer((request, response) => {
  let pathname = new URL(request.url, 'http://localhost').pathname;
  if (pathname === '/') pathname = '/index.html';
  const file = path.join(root, path.normalize(pathname));
  if (!file.startsWith(root) || !types[path.extname(file)]) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }
  fs.readFile(file, (error, content) => {
    if (error) { response.writeHead(404); response.end('Not found'); return; }
    response.writeHead(200, { 'Content-Type': types[path.extname(file)], 'Cache-Control': 'no-store' });
    response.end(content);
  });
}).listen(3000, '127.0.0.1', () => console.log('Open http://127.0.0.1:3000 (Ctrl+C to stop)'));
