const express = require('express');
const { listarClientes, criarCliente, editarCliente, excluirCliente, redefinirSenhaCliente } = require('../controllers/clienteController');
const { protegerEscrita, exigirSessao, exigirPapel } = require('../middlewares/authMiddleware');

const router = express.Router();
router.use(protegerEscrita, exigirSessao, exigirPapel('ADMINISTRADOR'));
router.get('/', listarClientes);
router.post('/', criarCliente);
router.patch('/:id', editarCliente);
router.post('/:id/redefinir-senha', redefinirSenhaCliente);
router.delete('/:id', excluirCliente);
module.exports = router;
