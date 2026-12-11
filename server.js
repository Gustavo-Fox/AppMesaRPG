// Servidor da mesa de RPG - etapa 1 (chat e dados)
const express = require('express');
const http = require('http');
const crypto = require('crypto');
const { Server } = require('socket.io');

const app = express();
const servidor = http.createServer(app);
const io = new Server(servidor);

// Serve os arquivos da pasta "public" (a tela do jogo)
app.use(express.static('public'));

// Estado da mesa (fica na memória; some quando o servidor fecha)
const online = new Map();   // id do socket -> nome do jogador
const historico = [];       // últimas mensagens do chat
const MAX_HISTORICO = 100;

function guardar(mensagem) {
  historico.push(mensagem);
  if (historico.length > MAX_HISTORICO) historico.shift();
  io.emit('mensagem', mensagem);
}

// Rola dados a partir de uma fórmula como "2d6+3" ou "1d20+1d4-2"
function rolar(formula) {
  const limpa = String(formula).replace(/\s+/g, '').toLowerCase();
  const termo = '(\\d*d\\d+|\\d+)';
  if (!new RegExp(`^[+-]?${termo}([+-]${termo})*$`).test(limpa)) return null;

  const termos = limpa.match(/[+-]?(\d*d\d+|\d+)/g);
  let total = 0;
  const partes = [];

  for (const t of termos) {
    const sinal = t.startsWith('-') ? -1 : 1;
    const corpo = t.replace(/^[+-]/, '');

    if (corpo.includes('d')) {
      const [q, l] = corpo.split('d');
      const quantidade = parseInt(q || '1', 10);
      const lados = parseInt(l, 10);
      if (quantidade < 1 || quantidade > 100 || lados < 2 || lados > 1000) return null;
      const valores = Array.from({ length: quantidade }, () => crypto.randomInt(1, lados + 1));
      total += sinal * valores.reduce((a, b) => a + b, 0);
      partes.push({ texto: (sinal < 0 ? '-' : '') + corpo, valores });
    } else {
      total += sinal * parseInt(corpo, 10);
      partes.push({ texto: (sinal < 0 ? '-' : '+') + corpo, valores: null });
    }
  }
  return { formula: limpa, partes, total };
}

io.on('connection', (socket) => {
  socket.on('entrar', (nomeBruto) => {
    const nome = String(nomeBruto || '').trim().slice(0, 20) || 'Anônimo';
    online.set(socket.id, nome);
    socket.emit('historico', historico);
    guardar({ tipo: 'sistema', texto: `${nome} entrou na mesa.` });
    io.emit('online', [...online.values()]);
  });

  socket.on('mensagem', (texto) => {
    const nome = online.get(socket.id);
    const limpo = String(texto || '').trim().slice(0, 500);
    if (!nome || !limpo) return;
    guardar({ tipo: 'chat', nome, texto: limpo });
  });

  socket.on('rolar', (formula) => {
    const nome = online.get(socket.id);
    if (!nome) return;
    const resultado = rolar(formula);
    if (!resultado) {
      socket.emit('mensagem', {
        tipo: 'sistema',
        texto: 'Fórmula inválida. Exemplos: d20, 2d6+3, 1d8+1d4-1.',
      });
      return;
    }
    guardar({ tipo: 'rolagem', nome, ...resultado });
  });

  socket.on('disconnect', () => {
    const nome = online.get(socket.id);
    if (!nome) return;
    online.delete(socket.id);
    guardar({ tipo: 'sistema', texto: `${nome} saiu da mesa.` });
    io.emit('online', [...online.values()]);
  });
});

const PORTA = process.env.PORT || 3000;
servidor.listen(PORTA, () => {
  console.log(`Mesa de RPG rodando em http://localhost:${PORTA}`);
});
