import { useEffect } from 'react';
import { createPortal } from 'react-dom';

const hora = valor => new Date(valor).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
const situacoes = { PENDENTE: 'Aguardando confirmação', CONFIRMADO: 'Confirmado', CONCLUIDO: 'Concluído', CANCELADO: 'Cancelado', NAO_COMPARECEU: 'Não compareceu' };

export default function AgendaImpressao({ dados, aoFechar }) {
  useEffect(() => {
    const titulo = document.title;
    document.title = `Agenda Champions Barber - ${dados.data}`;
    window.addEventListener('afterprint', aoFechar);
    const timer = setTimeout(() => window.print(), 100);
    return () => { clearTimeout(timer); document.title = titulo; window.removeEventListener('afterprint', aoFechar); };
  }, [dados, aoFechar]);
  return createPortal(<article className="agenda-impressao">
    <header><div><strong>CHAMPIONS BARBEARIA</strong><h1>Agenda de atendimentos</h1></div><p>{dados.data.split('-').reverse().join('/')}<br /><small>Horários de Brasília</small></p></header>
    <div className="agenda-impressao-filtros"><span><strong>Profissional:</strong> {dados.profissional}</span><span><strong>Situação:</strong> {dados.status}</span><span><strong>Total:</strong> {dados.total} atendimento(s)</span></div>
    <table><thead><tr><th scope="col">Horário</th><th scope="col">Cliente</th><th scope="col">Telefone</th><th scope="col">Serviço</th><th scope="col">Profissional</th><th scope="col">Situação</th><th scope="col">Valor</th></tr></thead><tbody>
      {dados.agendamentos.map(item => <tr key={item.cd_agendamento}><td className="agenda-impressao-hora">{hora(item.inicio_em)}–{hora(item.fim_em)}</td><td>{item.nome_cliente_reserva}</td><td>{item.telefone_reserva || 'Não informado'}</td><td>{item.servico.nome}</td><td>{item.profissional.nome}</td><td>{situacoes[item.status] || item.status}</td><td className="agenda-impressao-valor">{Number(item.preco_registrado).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td></tr>)}
      {!dados.agendamentos.length && <tr><td colSpan={7}>Nenhum atendimento para os filtros selecionados.</td></tr>}
    </tbody></table><footer>Emitido em {dados.emitidoEm}. Uso interno da barbearia.</footer>
  </article>, document.body);
}
