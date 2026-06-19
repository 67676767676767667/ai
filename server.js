const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const PowerfulAI = require('./index');

const PORT = 3000;
const DATA_DIR = path.join(__dirname, 'data');
const CHATS_DIR = path.join(DATA_DIR, 'chats');
const MODELS_DIR = path.join(DATA_DIR, 'models');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(CHATS_DIR, { recursive: true });
fs.mkdirSync(MODELS_DIR, { recursive: true });

const ai = new PowerfulAI({
  modelSize: 'large',
  learningRate: 0.01,
  maxIterations: 100,
  enableNLP: true,
  enableML: true,
  enableAgents: true
});

function loadModelData() {
  const modelFile = path.join(MODELS_DIR, 'model.json');
  if (fs.existsSync(modelFile)) {
    try {
      return JSON.parse(fs.readFileSync(modelFile, 'utf8'));
    } catch (error) {
      console.warn('Could not load model data:', error.message);
    }
  }
  return null;
}

function saveModelData(data) {
  const modelFile = path.join(MODELS_DIR, 'model.json');
  try {
    fs.writeFileSync(modelFile, JSON.stringify(data, null, 2));
  } catch (error) {
    console.warn('Could not save model data:', error.message);
  }
}

function loadChat(chatId) {
  const chatFile = path.join(CHATS_DIR, chatId + '.json');
  if (fs.existsSync(chatFile)) {
    try {
      return JSON.parse(fs.readFileSync(chatFile, 'utf8'));
    } catch (error) {
      console.warn('Could not read chat:', error.message);
    }
  }
  return null;
}

function saveChat(chatId, chat) {
  const chatFile = path.join(CHATS_DIR, chatId + '.json');
  fs.writeFileSync(chatFile, JSON.stringify(chat, null, 2));
}

function getAllChats() {
  const chats = [];
  if (fs.existsSync(CHATS_DIR)) {
    const files = fs.readdirSync(CHATS_DIR).filter(file => file.endsWith('.json'));
    for (const file of files) {
      const chatId = file.replace(/\.json$/, '');
      const chat = loadChat(chatId);
      if (chat) {
        chats.push({
          id: chatId,
          title: chat.title || 'Untitled Chat',
          created: chat.created,
          updated: chat.updated,
          messageCount: Array.isArray(chat.messages) ? chat.messages.length : 0
        });
      }
    }
  }
  return chats.sort((a, b) => new Date(b.updated || 0) - new Date(a.updated || 0));
}

function buildHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>PowerfulAI</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 0; background: #f5f7fb; color: #111; }
    .app { display: grid; grid-template-columns: 280px 1fr; height: 100vh; }
    .sidebar { background: #fff; border-right: 1px solid #e5e7eb; padding: 16px; overflow: auto; }
    .sidebar button { width: 100%; padding: 10px; margin-bottom: 8px; background: #10a37f; color: white; border: none; border-radius: 8px; cursor: pointer; }
    .chat-list button { background: #f3f4f6; color: #111; margin-bottom: 8px; }
    .main { display: flex; flex-direction: column; height: 100vh; }
    .header { padding: 16px 20px; border-bottom: 1px solid #e5e7eb; background: #fff; display: flex; justify-content: space-between; align-items: center; }
    .messages { flex: 1; padding: 20px; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
    .bubble { max-width: 70%; padding: 12px 14px; border-radius: 12px; line-height: 1.45; white-space: pre-wrap; }
    .user { align-self: flex-end; background: #10a37f; color: white; }
    .assistant { align-self: flex-start; background: #fff; border: 1px solid #e5e7eb; }
    .composer { padding: 16px; border-top: 1px solid #e5e7eb; background: #fff; }
    .composer textarea { width: 100%; padding: 10px; border: 1px solid #d1d5db; border-radius: 8px; resize: vertical; min-height: 48px; }
    .composer button { margin-top: 8px; padding: 10px 14px; background: #10a37f; color: white; border: none; border-radius: 8px; cursor: pointer; }
    .small { font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="app">
    <aside class="sidebar">
      <button onclick="createChat()">+ New Chat</button>
      <div id="chatList"></div>
    </aside>
    <section class="main">
      <div class="header">
        <strong id="chatTitle">PowerfulAI</strong>
        <span class="small">Local demo chat</span>
      </div>
      <div id="messages" class="messages"></div>
      <div class="composer">
        <textarea id="messageInput" placeholder="Ask anything..."></textarea>
        <button onclick="sendMessage()">Send</button>
      </div>
    </section>
  </div>
  <script>
    let currentChatId = null;
    let chats = {};

    async function init() {
      await loadChats();
      if (!currentChatId && Object.keys(chats).length) {
        selectChat(Object.keys(chats)[0]);
      } else if (!currentChatId) {
        await createChat();
      }
    }

    async function loadChats() {
      const res = await fetch('/api/chats');
      const data = await res.json();
      chats = data || {};
      renderChatList();
    }

    async function createChat() {
      const res = await fetch('/api/chat', { method: 'POST' });
      if (!res.ok) throw new Error('Unable to create chat');
      const chat = await res.json();
      chats[chat.id] = chat;
      selectChat(chat.id);
      renderChatList();
      return chat;
    }

    function selectChat(id) {
      currentChatId = id;
      const chat = chats[id];
      if (!chat) return;
      document.getElementById('chatTitle').textContent = chat.title || 'PowerfulAI';
      renderMessages();
      renderChatList();
    }

    function renderChatList() {
      const list = document.getElementById('chatList');
      list.innerHTML = '';
      Object.entries(chats).forEach(function(entry) {
        const id = entry[0];
        const chat = entry[1];
        const btn = document.createElement('button');
        btn.textContent = chat.title || 'Untitled Chat';
        btn.onclick = function() { selectChat(id); };
        if (id === currentChatId) btn.style.background = '#d1fae5';
        list.appendChild(btn);
      });
    }

    function renderMessages() {
      const container = document.getElementById('messages');
      const chat = chats[currentChatId];
      container.innerHTML = '';
      if (!chat || !Array.isArray(chat.messages)) return;
      chat.messages.forEach(function(msg) {
        const bubble = document.createElement('div');
        bubble.className = 'bubble ' + msg.role;
        bubble.textContent = msg.content;
        container.appendChild(bubble);
      });
      container.scrollTop = container.scrollHeight;
    }

    async function sendMessage() {
      const input = document.getElementById('messageInput');
      const message = input.value.trim();
      if (!message) return;
      if (!currentChatId) {
        await createChat();
      }
      if (!currentChatId) {
        alert('Chat was not initialized');
        return;
      }
      const userMsg = { role: 'user', content: message };
      chats[currentChatId].messages.push(userMsg);
      renderMessages();
      input.value = '';
      try {
        const res = await fetch('/api/message', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatId: currentChatId, message: message })
        });
        if (!res.ok) throw new Error('Server returned an error');
        const data = await res.json();
        chats[currentChatId].messages.push({ role: 'assistant', content: data.response || data.error || 'No response' });
        if (data.code) {
          chats[currentChatId].messages.push({ role: 'assistant', content: 'Generated code:\n' + data.code });
        }
        renderMessages();
      } catch (error) {
        chats[currentChatId].messages.push({ role: 'assistant', content: 'Error: ' + error.message });
        renderMessages();
      }
    }

    document.getElementById('messageInput').addEventListener('keydown', function(e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    window.addEventListener('load', init);
  </script>
</body>
</html>`;
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function sendText(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(payload);
}

async function generateCode(prompt) {
  try {
    const analysis = await ai.think(prompt);
    const lower = prompt.toLowerCase();
    if (lower.includes('function')) {
      const name = extractName(prompt) || 'myFunction';
      return `// Generated function\nfunction ${name}(params) {\n  return params;\n}`;
    }
    if (lower.includes('class')) {
      const name = extractName(prompt) || 'MyClass';
      return `// Generated class\nclass ${name} {\n  constructor() {\n    this.value = 0;\n  }\n}`;
    }
    if (lower.includes('react') || lower.includes('component')) {
      const name = extractName(prompt) || 'MyComponent';
      return `import React from 'react';\nexport default function ${name}() {\n  return <div>Hello from ${name}</div>;\n}`;
    }
    if (lower.includes('api') || lower.includes('fetch')) {
      return `async function fetchData() {\n  const response = await fetch('/api/endpoint');\n  return response.json();\n}`;
    }
    return `// AI intent: ${analysis.intent}\n// ${prompt}`;
  } catch (error) {
    return `// Error generating code: ${error.message}`;
  }
}

function extractName(text) {
  const match = text.match(/(?:function|class|const|component)\s+(\w+)/i);
  return match ? match[1] : null;
}

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const pathname = requestUrl.pathname;

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  try {
    if (pathname === '/' && req.method === 'GET') {
      sendText(res, 200, buildHtml());
      return;
    }

    if (pathname === '/api/chats' && req.method === 'GET') {
      const chats = {};
      for (const chat of getAllChats()) {
        const fullChat = loadChat(chat.id);
        if (fullChat) chats[chat.id] = fullChat;
      }
      sendJson(res, 200, chats);
      return;
    }

    if (pathname === '/api/chat' && req.method === 'POST') {
      const chatId = 'chat_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
      const chat = {
        id: chatId,
        title: 'New Chat',
        created: new Date().toISOString(),
        updated: new Date().toISOString(),
        messages: []
      };
      saveChat(chatId, chat);
      sendJson(res, 200, chat);
      return;
    }

    if (pathname === '/api/message' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
      });
      req.on('end', async () => {
        try {
          const { chatId, message } = JSON.parse(body || '{}');
          let chat = chatId ? loadChat(chatId) : null;
          if (!chat) {
            chat = {
              id: chatId || 'chat_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9),
              title: 'New Chat',
              created: new Date().toISOString(),
              updated: new Date().toISOString(),
              messages: []
            };
          }
          chat.messages = Array.isArray(chat.messages) ? chat.messages : [];
          chat.messages.push({ role: 'user', content: message || '' });

          const analysis = await ai.think(message || '');
          let aiResponse = analysis.sentiment?.sentiment === 'positive'
            ? 'I understand — that sounds positive. '
            : 'I see. ';
          aiResponse += 'Intent: ' + analysis.intent + '. ' + String(message || '').slice(0, 60) + '...';

          let code = null;
          if (message && (message.toLowerCase().includes('code') || message.toLowerCase().includes('function') || message.toLowerCase().includes('class') || message.toLowerCase().includes('react') || message.toLowerCase().includes('component'))) {
            code = await generateCode(message);
          }

          chat.messages.push({ role: 'assistant', content: aiResponse });
          if (code) {
            chat.messages.push({ role: 'assistant', content: 'Generated code:\n' + code });
          }
          chat.updated = new Date().toISOString();
          saveChat(chat.id, chat);
          sendJson(res, 200, { response: aiResponse, code, chatId: chat.id });
        } catch (error) {
          console.error(error);
          sendJson(res, 400, { error: error.message });
        }
      });
      return;
    }

    if (pathname === '/api/train' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
      });
      req.on('end', async () => {
        try {
          const { modelName, data } = JSON.parse(body || '{}');
          if (!Array.isArray(data) || data.length < 2) {
            throw new Error('Need at least 2 training examples');
          }
          const labels = data.map(row => row[row.length - 1]);
          const trainingData = data.map(row => row.slice(0, -1));
          const result = await ai.learn(trainingData, labels);
          saveModelData({ modelName, accuracy: result.accuracy, trained: new Date().toISOString() });
          sendJson(res, 200, result);
        } catch (error) {
          sendJson(res, 400, { error: error.message });
        }
      });
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (error) {
    sendJson(res, 500, { error: error.message });
  }
});

server.listen(PORT, () => {
  const url = 'http://localhost:' + PORT;
  console.log('\n🚀 PowerfulAI server running at ' + url);
  if (process.platform === 'darwin') {
    spawn('open', [url]);
  } else if (process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', url]);
  } else {
    spawn('xdg-open', [url]);
  }
});
