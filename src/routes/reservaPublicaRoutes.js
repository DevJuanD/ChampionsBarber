const express = require('express');
const { rateLimit } = require('express-rate-limit');
const prisma = require('../config/prisma');
const { protegerEscrita } = require('../middlewares/authMiddleware');
const { criarAgendamentoService } = require('../services/agendamentoService');
const router = express.Router();
const service = criarAgendamentoService();
router.use(protegerEscrita);
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { mensagem: 'Muitas consultas. Aguarde alguns minutos e tente novamente.' } }));
router.get('/opcoes', async (req, res) => {
  res.json(await prisma.profissional.findMany({ where: { ativo: true }, select: { cd_profissional: true, nome: true,
    servicos: { where: { servico: { ativo: true } }, select: { cd_servico: true } } }, orderBy: { nome: 'asc' } }));
});
router.get('/horarios', async (req, res) => { res.json(await service.horarios(req.query, null)); });
router.post('/', rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { mensagem: 'Limite de reservas atingido. Aguarde ou entre em contato com a barbearia.' } }), async (req, res) => {
  const reserva = await service.agendar(req.body || {}, null, { visitante: true });
  res.status(201).json({ referencia_publica: reserva.referencia_publica, inicio_em: reserva.inicio_em, status: reserva.status });
});
module.exports = router;
