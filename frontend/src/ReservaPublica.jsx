import { useEffect, useState } from 'react';
import { consultarApi } from './api';

export default function ReservaPublica({ servicos, servicoEscolhido }) {
  const [profissionais, setProfissionais] = useState([]);
  const [servico, setServico] = useState('');
  const [profissional, setProfissional] = useState('');
  const [data, setData] = useState('');
  const [hora, setHora] = useState('');
  const [horarios, setHorarios] = useState([]);
  const [erro, setErro] = useState('');
  const [erroOpcoes, setErroOpcoes] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const [buscando, setBuscando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [reserva, setReserva] = useState(null);
  useEffect(() => {
    if (!servicoEscolhido) return;
    setServico(String(servicoEscolhido.cd_servico)); setProfissional(''); setHora(''); setReserva(null); setErro('');
  }, [servicoEscolhido]);
  useEffect(() => {
    const controller = new AbortController(); setErroOpcoes('');
    consultarApi('/reservas-publicas/opcoes', { signal: controller.signal }).then(setProfissionais)
      .catch(error => { if (error.name !== 'AbortError') setErroOpcoes(error.message); });
    return () => controller.abort();
  }, [tentativa]);
  useEffect(() => {
    setHora(''); setHorarios([]); setErro('');
    if (!servico || !profissional || !data) { setBuscando(false); return; }
    const controller = new AbortController(); setBuscando(true);
    consultarApi(`/reservas-publicas/horarios?cd_servico=${servico}&cd_profissional=${profissional}&data=${data}`, { signal: controller.signal })
      .then(setHorarios).catch(error => { if (error.name !== 'AbortError') setErro(error.message); })
      .finally(() => { if (!controller.signal.aborted) setBuscando(false); });
    return () => controller.abort();
  }, [servico, profissional, data, tentativa]);
  const equipe = profissionais.filter(item => item.servicos.some(vinculo => vinculo.cd_servico === Number(servico)));
  const selecionado = servicos.find(item => item.cd_servico === Number(servico));
  async function agendar(event) {
    event.preventDefault(); if (salvando || buscando || !hora) return;
    const nome = new FormData(event.currentTarget).get('nome');
    setSalvando(true); setErro('');
    try {
      const resultado = await consultarApi('/reservas-publicas', { dados: { nome, cd_servico: Number(servico), cd_profissional: Number(profissional), data, hora } });
      setReserva({ ...resultado, nome: nome.trim(), servico: selecionado.nome, profissional: equipe.find(item => item.cd_profissional === Number(profissional))?.nome });
    } catch (error) {
      setErro(error.message); setHora('');
      setHorarios([]);
    } finally { setSalvando(false); }
  }
  return <section id="agendar" className="reserva-publica" tabIndex={-1} aria-labelledby="titulo-reserva-publica"><div className="container">
    <div className="titulo-secao"><div><p className="etiqueta">SEU PRÓXIMO VISUAL</p><h2 id="titulo-reserva-publica">Reserve seu horário<span>.</span></h2></div><p>Sem precisar criar uma conta.<br />Escolha o serviço e um horário disponível.</p></div>
    {reserva ? <div className="reserva-comprovante" role="status"><span className="reserva-selo" aria-hidden="true">✓</span><h3>{reserva.status === 'CONFIRMADO' ? 'Seu horário está confirmado' : 'Reserva enviada para confirmação'}</h3><p>{reserva.nome}, sua reserva é para <strong>{new Date(reserva.inicio_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })}</strong>.</p><p>{reserva.servico} · {reserva.profissional}</p><p>Guarde este comprovante. Para alterar ou cancelar, entre em contato com a barbearia.</p><small>Reserva: {reserva.referencia_publica}</small><button className="botao" type="button" onClick={() => { setReserva(null); setData(''); setHora(''); }}>Fazer outra reserva</button></div> : <form className="reserva-publica-formulario" onSubmit={agendar} aria-busy={salvando}>
      {erroOpcoes && <div role="alert"><p className="erro-formulario">{erroOpcoes}</p><button type="button" onClick={() => setTentativa(valor => valor + 1)}>Tentar novamente</button></div>}
      <fieldset disabled={salvando || Boolean(erroOpcoes)} className="reserva-publica-campos">
        <label>Seu nome<input name="nome" autoComplete="name" required minLength={3} maxLength={150} placeholder="Como podemos chamar você?" /></label>
        <label>Serviço<select required value={servico} onChange={event => { setServico(event.target.value); setProfissional(''); }}><option value="">Selecione o serviço</option>{servicos.map(item => <option key={item.cd_servico} value={item.cd_servico}>{item.nome} · {Number(item.preco).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</option>)}</select></label>
        <label>Profissional<select required value={profissional} disabled={!servico} onChange={event => setProfissional(event.target.value)}><option value="">Selecione o profissional</option>{equipe.map(item => <option key={item.cd_profissional} value={item.cd_profissional}>{item.nome}</option>)}</select></label>
        <label>Dia<input type="date" required value={data} disabled={!profissional} min={new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())} onChange={event => setData(event.target.value)} /></label>
      </fieldset>
      {servico && !equipe.length && !erroOpcoes && <p role="status">Nenhum profissional disponível para este serviço.</p>}
      <fieldset className="agendamento-horarios" disabled={salvando || buscando}><legend>Horários disponíveis · Brasília</legend>
        {buscando ? <p role="status">Consultando horários…</p> : !data || !profissional ? <p>Selecione o serviço, o profissional e o dia.</p> : horarios.length ? <div className="agendamento-opcoes">{horarios.map(item => <label className={hora === item ? 'selecionado' : ''} key={item}><input type="radio" name="hora-publica" required value={item} checked={hora === item} onChange={() => setHora(item)} /><span>{item}</span></label>)}</div> : !erro && <p role="status">Nenhum horário disponível. Escolha outro dia.</p>}
      </fieldset>
      {erro && <div role="alert"><p className="erro-formulario">{erro}</p><button type="button" onClick={() => setTentativa(valor => valor + 1)}>Consultar novamente</button></div>}
      <div className="reserva-publica-acoes"><p>{selecionado ? `${selecionado.nome} · ${selecionado.duracao_minutos} min${hora ? ` · ${data.split('-').reverse().join('/')} às ${hora}` : ''}` : 'Sua reserva em poucos passos.'}</p><button className="botao" disabled={!hora || salvando || buscando}>{salvando ? 'Reservando…' : 'Reservar horário'}</button></div>
    </form>}
  </div></section>;
}
