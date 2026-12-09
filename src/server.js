require('dotenv').config({ quiet: true });

const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('node:path');
const authRoutes = require('./routes/authRoutes');
const servicoRoutes = require('./routes/servicoRoutes');
const profissionalRoutes = require('./routes/profissionalRoutes');
const horarioRoutes = require('./routes/horarioRoutes');
const clienteRoutes = require('./routes/clienteRoutes');
const agendamentoRoutes = require('./routes/agendamentoRoutes');
const agendaRoutes = require('./routes/agendaRoutes');
const usuarioEquipeRoutes = require('./routes/usuarioEquipeRoutes');
const bloqueioRoutes = require('./routes/bloqueioRoutes');
const sistemaRoutes = require('./routes/sistemaRoutes');
const reservaPublicaRoutes = require('./routes/reservaPublicaRoutes');

const app = express();

app.disable('x-powered-by');
if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS));
app.use(express.json({ limit: '16kb' }));
app.use(cookieParser());
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/servicos', servicoRoutes);
app.use('/api/profissionais', profissionalRoutes);
app.use('/api/horarios', horarioRoutes);
app.use('/api/clientes', clienteRoutes);
app.use('/api/agendamentos', agendamentoRoutes);
app.use('/api/reservas-publicas', reservaPublicaRoutes);
app.use('/api/agenda', agendaRoutes);
app.use('/api/usuarios-equipe', usuarioEquipeRoutes);
app.use('/api/bloqueios', bloqueioRoutes);
app.use('/api/sistema', sistemaRoutes);
app.use('/api', (req, res) => res.status(404).json({ mensagem: 'Recurso não encontrado.' }));
if (process.env.NODE_ENV === 'production' || process.env.SERVE_FRONTEND === 'true') {
  const frontend = path.join(__dirname, '../frontend/dist');
  app.use(express.static(frontend, { index: false }));
  app.get(['/', '/login', '/cadastro', '/painel', '/definir-senha'], (req, res) => res.sendFile(path.join(frontend, 'index.html')));
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status || 500;
  const mensagem = error.type === 'entity.parse.failed' ? 'JSON inválido.'
    : error.type === 'entity.too.large' ? 'Os dados enviados excedem o limite permitido.'
      : status >= 500 ? 'Não foi possível concluir a operação.' : error.message;
  res.status(status).json({ mensagem });
});

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('PORT deve ser um número inteiro entre 1 e 65535.');
    process.exitCode = 1;
  } else {
    const server = app.listen(port, '0.0.0.0', () => {
      console.log(`API Champions Barber disponível em http://localhost:${port}`);
    });

    server.on('error', (error) => {
      console.error(`Não foi possível iniciar o servidor (${error.code}).`);
      process.exitCode = 1;
    });
  }
}

module.exports = app;
