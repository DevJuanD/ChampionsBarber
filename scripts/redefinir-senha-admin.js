require('dotenv').config({ quiet: true });
const { createInterface } = require('node:readline/promises');
const { Writable } = require('node:stream');
const argon2 = require('@node-rs/argon2');
const prisma = require('../src/config/prisma');
const { normalizarTelefone } = require('../src/services/authService');

async function main() {
  if (!process.stdin.isTTY) throw new Error('Execute este comando no seu terminal interativo.');
  const telefone = normalizarTelefone(process.argv[2] || '');
  let ocultar = false;
  const saida = new Writable({ write(texto, encoding, callback) {
    if (!ocultar) process.stdout.write(texto, encoding);
    callback();
  } });
  const perguntas = createInterface({ input: process.stdin, output: saida, terminal: true });
  perguntas.on('SIGINT', () => { perguntas.close(); process.exit(130); });
  async function perguntarSenha(rotulo) {
    process.stdout.write(rotulo); ocultar = true;
    try { return await perguntas.question(''); }
    finally { ocultar = false; process.stdout.write('\n'); }
  }
  try {
    const senha = await perguntarSenha('Nova senha (12 a 128 caracteres; não será exibida): ');
    if (senha.length < 12 || senha.length > 128) throw new Error('Use uma senha entre 12 e 128 caracteres.');
    if (senha === telefone || senha === telefone.replace('+55', '')) throw new Error('A senha não pode ser o telefone.');
    if (senha !== await perguntarSenha('Confirme a nova senha: ')) throw new Error('As senhas não coincidem.');
    const senha_hash = await argon2.hash(senha, {
      algorithm: argon2.Algorithm.Argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1,
    });
    await prisma.$transaction(async (tx) => {
      const usuario = await tx.usuario.findUnique({ where: { telefone }, select: { cd_usuario: true } });
      if (!usuario) throw new Error('Conta não encontrada.');
      await tx.$queryRaw`SELECT cd_usuario FROM usuario WHERE cd_usuario = ${usuario.cd_usuario} FOR UPDATE`;
      const admin = await tx.usuarioPapel.count({ where: { cd_usuario: usuario.cd_usuario, ativo: true, papel: { codigo: 'ADMINISTRADOR', ativo: true } } });
      if (!admin) throw new Error('Esta conta não é um administrador ativo.');
      await tx.usuario.update({ where: { cd_usuario: usuario.cd_usuario }, data: { senha_hash, deve_trocar_senha: false } });
      await tx.sessaoUsuario.updateMany({ where: { cd_usuario: usuario.cd_usuario, revogado_em: null }, data: { revogado_em: new Date() } });
      await tx.auditoria.create({ data: {
        cd_usuario: usuario.cd_usuario, operacao: 'REDEFINIR_SENHA', entidade: 'USUARIO', cd_registro: usuario.cd_usuario,
        justificativa: 'Redefinição administrativa pelo comando local.',
      } });
    });
    console.log('Senha redefinida com sucesso. Entre novamente no site com a nova senha.');
  } finally { perguntas.close(); }
}
main().catch(error => {
  console.error(error.code ? `Não foi possível redefinir a senha (${error.code}).` : error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
