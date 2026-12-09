const test = require('node:test');
const assert = require('node:assert/strict');
const { criarAgendamentoService } = require('../src/services/agendamentoService');
const prisma = require('../src/config/prisma');
const { redefinirSenhaCliente } = require('../src/controllers/clienteController');
const argon2 = require('@node-rs/argon2');

test('reserva pública valida nome e não permite escolher identidade de outra conta', async () => {
  const db = { $transaction: async () => assert.fail('Não deveria gravar') };
  const data = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const service = criarAgendamentoService(db);
  for (const nome of ['', 'a', 'a'.repeat(151), {}]) await assert.rejects(service.agendar({ cd_servico: 1, cd_profissional: 1, data, hora: '10:00', nome }, null, { visitante: true }), { status: 400 });
  await assert.rejects(service.agendar({ cd_servico: 1, cd_profissional: 1, data, hora: '10:00' }, null), { status: 403 });
});

test('reserva pública grava contato sem conta e respeita disponibilidade antes de gravar', async () => {
  const dia = new Date(); dia.setDate(dia.getDate() + 1);
  const data = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(dia);
  let contato, reserva, disponivel = true;
  const faixa = { hora_inicio: new Date('1970-01-01T08:00:00Z'), hora_fim: new Date('1970-01-01T18:00:00Z') };
  const service = criarAgendamentoService({ $transaction: async fn => fn({
    $executeRaw: async () => {}, configuracao: { findFirst: async () => null },
    profissionalServico: { findFirst: async () => ({ servico: { preco: 35, duracao_minutos: 30 } }) },
    funcionamento: { findMany: async () => disponivel ? [faixa] : [] }, jornadaProfissional: { findMany: async () => [faixa] },
    bloqueioAgenda: { findMany: async () => [] },
    cliente: { create: async ({ data }) => { contato = data; return { cd_cliente: 7, ...data }; } },
    agendamento: { findMany: async () => [], create: async ({ data }) => { reserva = data; return { cd_agendamento: 8, ...data }; } },
  }) });
  const dados = { cd_servico: 1, cd_profissional: 1, data, hora: '10:00', nome: '  Cliente visitante  ', cd_cliente: 99 };
  await service.agendar(dados, null, { visitante: true });
  assert.deepEqual(contato, { nome_completo: 'Cliente visitante', telefone_contato: '' });
  assert.equal(reserva.cd_cliente, 7); assert.equal(reserva.origem, 'ONLINE');
  disponivel = false; contato = null;
  await assert.rejects(service.agendar(dados, null, { visitante: true }), { status: 409 });
  assert.equal(contato, null);
});

test('redefinição restaura telefone, exige troca, revoga sessões e protege contas da equipe', async t => {
  const original = prisma.$transaction; t.after(() => { prisma.$transaction = original; });
  let equipe = false, atualizacao, revogou = false, auditou = false;
  prisma.$transaction = async fn => fn({
    $queryRaw: async () => [], cliente: { findUnique: async () => ({ cd_usuario: 7 }) },
    usuario: { findUnique: async () => ({ cd_usuario: 7, status: 'ATIVO', telefone: '+5563999991234', profissional: null,
      papeis: [{ ativo: true, papel: { codigo: equipe ? 'ADMINISTRADOR' : 'CLIENTE' } }] }),
      update: async ({ data }) => { atualizacao = data; } },
    sessaoUsuario: { updateMany: async () => { revogou = true; } }, auditoria: { create: async ({ data }) => { auditou = true; assert.equal(JSON.stringify(data).includes('senha_hash'), false); } },
  });
  const req = { params: { id: '4' }, usuario: { cd_usuario: 1 } };
  const res = { status(code) { this.code = code; return this; }, end() {} };
  await redefinirSenhaCliente(req, res, error => { throw error; });
  assert.equal(res.code, 204); assert.equal(atualizacao.deve_trocar_senha, true);
  assert.equal(await argon2.verify(atualizacao.senha_hash, '63999991234'), true);
  assert.ok(revogou && auditou);
  equipe = true; atualizacao = null;
  await redefinirSenhaCliente(req, res, error => { assert.equal(error.status, 409); });
  assert.equal(atualizacao, null);
});
