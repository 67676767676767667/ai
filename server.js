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

const indexHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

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
  const chatFile = path.join(CHATS_DIR, `${chatId}.json`);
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
  const chatFile = path.join(CHATS_DIR, `${chatId}.json`);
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

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function sendText(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(payload);
}

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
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
      sendText(res, 200, indexHtml);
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
          aiResponse += `Intent: ${analysis.intent}. ${String(message || '').slice(0, 60)}...`;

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
  const url = `http://localhost:${PORT}`;
  console.log(`\n🚀 PowerfulAI server running at ${url}`);
  if (process.platform === 'darwin') {
    spawn('open', [url]);
  } else if (process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', url]);
  } else {
    spawn('xdg-open', [url]);
  }
});
