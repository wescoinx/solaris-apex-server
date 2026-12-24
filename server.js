const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;

// Serveur HTTP simple pour passer la vérification de santé Render.com
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('SOLARIS APEX PvP Server is LIVE!');
});

const wss = new WebSocketServer({ server });
const rooms = new Map(); // roomCode -> Set<ws>

function sendToRoom(roomCode, rawMsg, excludeWs) {
  const peers = rooms.get(roomCode);
  if (!peers) return;
  for (const client of peers) {
    if (client !== excludeWs && client.readyState === 1) {
      client.send(rawMsg);
    }
  }
}

wss.on('connection', (ws) => {
  ws.room = null;
  ws.peerId = null;

  ws.on('message', (buf) => {
    const raw = buf.toString();
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || !msg.room || !msg.peerId) return;

    const room = String(msg.room).toUpperCase().slice(0, 6);
    ws.peerId = String(msg.peerId).slice(0, 16);

    if (ws.room !== room) {
      if (ws.room && rooms.has(ws.room)) {
        rooms.get(ws.room).delete(ws);
        sendToRoom(ws.room, JSON.stringify({ type: 'leave', room: ws.room, peerId: ws.peerId }), ws);
      }
      ws.room = room;
      if (!rooms.has(room)) rooms.set(room, new Set());
      rooms.get(room).add(ws);
    }

    sendToRoom(room, raw, ws);
  });

  ws.on('close', () => {
    if (ws.room && rooms.has(ws.room)) {
      const set = rooms.get(ws.room);
      set.delete(ws);
      if (ws.peerId) {
        sendToRoom(ws.room, JSON.stringify({ type: 'leave', room: ws.room, peerId: ws.peerId }), ws);
      }
      if (set.size === 0) rooms.delete(ws.room);
    }
  });
});

server.listen(PORT, () => {
  console.log(`SOLARIS APEX PvP Server running on port ${PORT}`);
});
