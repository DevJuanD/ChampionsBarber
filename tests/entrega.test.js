const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const argon2 = require('@node-rs/argon2');
const { criarAuthService } = require('../src/services/authService');

test('cadastro público libera somente CLIENTE com a senha escolhida e sem afirmar verificação por SMS', async () => {
  let gravado;
  const db = { $transaction: async (executar) => executar({ papel: { upsert: async () => ({ cd_papel: 4, ativo: true }) }, usuario: { create: async ({ data }) => { gravado = data; } } }) };
  await criarAuthService(db).cadastrar({ nome: 'Teste de entrega', telefone: '63999991234', senha: 'TesteEntrega123!', papeis: ['ADMINISTRADOR'], status: 'BLOQUEADO' });
  assert.equal(gravado.status, 'ATIVO');
  assert.equal(gravado.telefone_verificado_em, undefined);
  assert.deepEqual(gravado.papeis, { create: { cd_papel: 4 } });
  assert.equal(await argon2.verify(gravado.senha_hash, 'TesteEntrega123!'), true);
});

test('publicação serve as páginas React e mantém os erros da API em JSON', { skip: !fs.existsSync('frontend/dist/index.html') }, async () => {
  process.env.SERVE_FRONTEND = 'true';
  const app = require('../src/server'); const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const pagina of ['/', '/login', '/cadastro', '/painel?secao=agenda', '/definir-senha']) {
      const res = await fetch(`${url}${pagina}`); assert.equal(res.status, 200); assert.match(res.headers.get('content-type'), /text\/html/);
    }
    const health = await fetch(`${url}/api/health`); assert.deepEqual(await health.json(), { status: 'ok' });
    const desconhecido = await fetch(`${url}/api/nao-existe`); assert.equal(desconhecido.status, 404); assert.match(desconhecido.headers.get('content-type'), /application\/json/);
    for (const recurso of ['/api/sistema/configuracao', '/api/sistema/auditoria']) assert.equal((await fetch(`${url}${recurso}`)).status, 401);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('cancelamento do cliente respeita titularidade, prazo e auditoria', async () => {
  const { criarAgendamentoService } = require('../src/services/agendamentoService');
  let registro = { status: 'CONFIRMADO', inicio_em: new Date(Date.now() + 86400000) };
  let filtro; let atualizacao; let auditou = false;
  const service = criarAgendamentoService({ $transaction: async (executar) => executar({
    $queryRaw: async () => [], configuracao: { findFirst: async () => ({ antecedencia_cancelamento_minutos: 120 }) },
    agendamento: { findFirst: async ({ where }) => { filtro = where; return registro; }, update: async ({ data }) => { atualizacao = data; } },
    auditoria: { create: async () => { auditou = true; } },
  }) });
  const usuario = { cd_cliente: 5, cd_usuario: 7 };
  await service.cancelar(1, usuario);
  assert.deepEqual(filtro, { cd_agendamento: 1, cd_cliente: 5 });
  assert.equal(atualizacao.status, 'CANCELADO'); assert.equal(auditou, true);
  registro = { status: 'CONFIRMADO', inicio_em: new Date(Date.now() + 60000) };
  await assert.rejects(service.cancelar(1, usuario), { status: 409 });
  registro = null;
  await assert.rejects(service.cancelar(1, usuario), { status: 404 });
});

test('o certificado do banco é resolvido sem remover a verificação SSL', () => {
  const { normalizarUrlBanco } = require('../src/config/database');
  const url = new URL(normalizarUrlBanco('postgresql://teste:teste@localhost:5432/postgres?sslmode=require&sslaccept=strict&sslcert=certs/supabase-ca.crt'));
  assert.equal(url.searchParams.get('sslaccept'), 'strict');
  assert.equal(url.searchParams.get('sslmode'), 'require');
  assert.ok(require('node:path').isAbsolute(url.searchParams.get('sslcert')));
  assert.equal(normalizarUrlBanco(undefined), undefined);
});

test('configurações exigem administrador, validam limites e registram auditoria', async (t) => {
  const prisma = require('../src/config/prisma');
  const originais = { sessao: prisma.sessaoUsuario.findUnique, transacao: prisma.$transaction };
  t.after(() => { prisma.sessaoUsuario.findUnique = originais.sessao; prisma.$transaction = originais.transacao; });
  let papel = 'CLIENTE'; let auditoria;
  prisma.sessaoUsuario.findUnique = async () => ({ expira_em: new Date(Date.now() + 60000), usuario: {
    cd_usuario: 1, telefone: '+5563999991234', status: 'ATIVO', deve_trocar_senha: false, papeis: [{ papel: { codigo: papel } }],
  } });
  prisma.$transaction = async (executar) => executar({ $executeRaw: async () => {}, configuracao: { findFirst: async () => null, create: async ({ data }) => data }, auditoria: { create: async ({ data }) => { auditoria = data; } } });
  const app = require('../src/server'); const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/sistema/configuracao`;
  const headers = { Cookie: `champions_session=${'c'.repeat(64)}`, 'Content-Type': 'application/json', 'X-Requested-With': 'ChampionsBarber' };
  try {
    assert.equal((await fetch(url, { headers })).status, 403);
    papel = 'ADMINISTRADOR';
    assert.equal((await fetch(url, { method: 'PATCH', headers, body: '{}' })).status, 400);
    const dados = { intervalo_atendimentos_minutos: 5, janela_agendamento_dias: 15, antecedencia_agendamento_minutos: 0, antecedencia_cancelamento_minutos: 120, confirmacao_automatica: true };
    const res = await fetch(url, { method: 'PATCH', headers, body: JSON.stringify(dados) });
    assert.equal(res.status, 200); assert.deepEqual(await res.json(), dados);
    assert.equal(auditoria.operacao, 'ATUALIZAR_CONFIGURACAO');
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
