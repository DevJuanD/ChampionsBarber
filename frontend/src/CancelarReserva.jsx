import { useRef, useState } from 'react';
import { consultarApi } from './api';

export default function CancelarReserva({ agendamento, aoCancelar }) {
  const dialogo = useRef(null);
  const botao = useRef(null);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  function fechar() { dialogo.current?.close(); botao.current?.focus(); }
  async function cancelar() {
    if (salvando) return; setSalvando(true); setErro('');
    try { await consultarApi(`/agendamentos/${agendamento.cd_agendamento}/cancelar`, { dados: {} }); fechar(); aoCancelar(); }
    catch (error) { setErro(error.message); } finally { setSalvando(false); }
  }
  return <><button className="reserva-cancelar" type="button" ref={botao} onClick={() => { setErro(''); dialogo.current?.showModal(); }}>Cancelar agendamento</button><dialog className="cliente-dialogo" ref={dialogo} aria-labelledby={`cancelar-reserva-${agendamento.cd_agendamento}`} onCancel={(event) => { event.preventDefault(); if (!salvando) fechar(); }}><h2 id={`cancelar-reserva-${agendamento.cd_agendamento}`}>Cancelar este agendamento?</h2><p>{agendamento.servico.nome} com {agendamento.profissional.nome}.</p><p>O horário será liberado para outra pessoa. O prazo de cancelamento definido pela barbearia será conferido antes da confirmação.</p>{erro && <p className="erro-formulario" role="alert">{erro}</p>}<div className="cliente-dialogo-acoes"><button type="button" autoFocus disabled={salvando} onClick={fechar}>Manter agendamento</button><button className="cliente-confirmar-exclusao" type="button" disabled={salvando} onClick={cancelar}>{salvando ? 'Cancelando…' : 'Confirmar cancelamento'}</button></div></dialog></>;
}
