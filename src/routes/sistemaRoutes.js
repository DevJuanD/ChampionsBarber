const express = require('express');
const prisma = require('../config/prisma');
const { exigirSessao, exigirPapel, protegerEscrita } = require('../middlewares/authMiddleware');
const router = express.Router();
const campos = { intervalo_atendimentos_minutos: 120, janela_agendamento_dias: 90, antecedencia_agendamento_minutos: 10080, antecedencia_cancelamento_minutos: 10080 };
const padrao = { intervalo_atendimentos_minutos: 5, janela_agendamento_dias: 15, antecedencia_agendamento_minutos: 0, antecedencia_cancelamento_minutos: 120, confirmacao_automatica: true };
const selecao = Object.fromEntries([...Object.keys(campos), 'confirmacao_automatica'].map((campo) => [campo, true]));
router.use(protegerEscrita, exigirSessao, exigirPapel('ADMINISTRADOR'), (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/configuracao', async (req, res) => { res.json(await prisma.configuracao.findFirst({ select: selecao }) || padrao); });
router.patch('/configuracao', async (req, res) => {
  const dados = req.body || {};
  if (Object.entries(campos).some(([campo, maximo]) => !Number.isInteger(dados[campo]) || dados[campo] < (campo === 'janela_agendamento_dias' ? 1 : 0) || dados[campo] > maximo) || typeof dados.confirmacao_automatica !== 'boolean') return res.status(400).json({ mensagem: 'Confira os limites dos campos de agendamento.' });
  const data = Object.fromEntries(Object.keys(selecao).map((campo) => [campo, dados[campo]]));
  const configuracao = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739219)`;
    const anterior = await tx.configuracao.findFirst();
    const registro = anterior ? await tx.configuracao.update({ where: { cd_configuracao: anterior.cd_configuracao }, data, select: selecao }) : await tx.configuracao.create({ data, select: selecao });
    await tx.auditoria.create({ data: { cd_usuario: req.usuario.cd_usuario, operacao: 'ATUALIZAR_CONFIGURACAO', entidade: 'configuracao', valor_novo: data } });
    return registro;
  });
  res.json(configuracao);
});
router.get('/auditoria', async (req, res) => {
  const pagina = Number(req.query.pagina || 1);
  const entidade = typeof req.query.entidade === 'string' ? req.query.entidade : '';
  if (!Number.isSafeInteger(pagina) || pagina < 1 || pagina > 100000 || (entidade && !['usuario', 'agendamento', 'bloqueio_agenda', 'configuracao', 'USUARIO'].includes(entidade))) return res.status(400).json({ mensagem: 'Confira os filtros do histórico.' });
  const where = entidade ? { entidade } : {};
  const [total, registros] = await prisma.$transaction([prisma.auditoria.count({ where }), prisma.auditoria.findMany({ where, orderBy: [{ criado_em: 'desc' }, { cd_auditoria: 'desc' }], skip: (pagina - 1) * 10, take: 10,
    select: { cd_auditoria: true, criado_em: true, operacao: true, entidade: true, cd_registro: true, justificativa: true, usuario: { select: { cliente: { select: { nome_completo: true } }, profissional: { select: { nome: true } } } } } })]);
  res.json({ total, registros, paginas: Math.max(1, Math.ceil(total / 10)) });
});
module.exports = router;
