// Lado do navegador: conversa com o servidor e desenha o chat
const socket = io();

const telaEntrada = document.getElementById('entrada');
const telaJogo = document.getElementById('jogo');
const campoNome = document.getElementById('campo-nome');
const log = document.getElementById('log');
const campoChat = document.getElementById('campo-chat');
const listaOnline = document.getElementById('lista-online');

// ---------- Entrar na mesa ----------
function entrar() {
  const nome = campoNome.value.trim();
  if (!nome) { campoNome.focus(); return; }
  socket.emit('entrar', nome);
  telaEntrada.style.display = 'none';
  telaJogo.classList.add('visivel');
  campoChat.focus();
}
document.getElementById('botao-entrar').addEventListener('click', entrar);
campoNome.addEventListener('keydown', (e) => { if (e.key === 'Enter') entrar(); });

// ---------- Enviar mensagens e rolagens ----------
function enviar() {
  const texto = campoChat.value.trim();
  if (!texto) return;
  if (/^\/r(oll)?\s+/i.test(texto)) {
    socket.emit('rolar', texto.replace(/^\/r(oll)?\s+/i, ''));
  } else {
    socket.emit('mensagem', texto);
  }
  campoChat.value = '';
}
document.getElementById('botao-enviar').addEventListener('click', enviar);
campoChat.addEventListener('keydown', (e) => { if (e.key === 'Enter') enviar(); });

document.querySelectorAll('[data-dado]').forEach((botao) => {
  botao.addEventListener('click', () => socket.emit('rolar', botao.dataset.dado));
});

// ---------- Desenhar o chat ----------
// Usamos textContent (e não innerHTML) para ninguém conseguir injetar código no chat.
function criar(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

function desenhar(m) {
  let el;

  if (m.tipo === 'chat') {
    el = criar('p', 'msg');
    el.append(criar('b', '', m.nome + ': '), document.createTextNode(m.texto));

  } else if (m.tipo === 'rolagem') {
    el = criar('p', 'msg rolagem');
    el.append(criar('b', '', m.nome), document.createTextNode(` rolou ${m.formula}`));
    const detalhe = m.partes
      .map((p) => (p.valores ? `${p.texto} [${p.valores.join(', ')}]` : p.texto))
      .join('  ');
    el.append(criar('div', 'detalhe', detalhe));
    el.append(criar('span', 'total', `= ${m.total}`));

  } else {
    el = criar('p', 'msg sistema', m.texto);
  }

  log.append(el);
  log.scrollTop = log.scrollHeight;
}

socket.on('historico', (mensagens) => { log.innerHTML = ''; mensagens.forEach(desenhar); });
socket.on('mensagem', desenhar);
socket.on('online', (nomes) => {
  listaOnline.textContent = `Na mesa (${nomes.length}): ${nomes.join(', ')}`;
});
