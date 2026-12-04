const path = require('node:path');

function normalizarUrlBanco(valor) {
  if (!valor) return valor;
  const url = new URL(valor);
  const certificado = url.searchParams.get('sslcert');
  if (certificado && !path.isAbsolute(certificado)) {
    url.searchParams.set('sslcert', path.resolve(__dirname, '../../prisma', certificado).replaceAll('\\', '/'));
  }
  return url.toString();
}

module.exports = { normalizarUrlBanco };
