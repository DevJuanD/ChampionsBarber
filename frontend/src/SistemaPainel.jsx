import { useEffect, useState } from 'react';
import { consultarApi } from './api';
const campos = { intervalo_atendimentos_minutos: ['Intervalo entre atendimentos em minutos', 0, 120], janela_agendamento_dias: ['Prazo máximo para agendar em dias', 1, 90], antecedencia_agendamento_minutos: ['Antecedência mínima para agendar em minutos', 0, 10080], antecedencia_cancelamento_minutos: ['Antecedência mínima para o cliente cancelar em minutos', 0, 10080] };

export default function SistemaPainel({ secao }) {
  const [dados, setDados] = useState(null);
  const [pagina, setPagina] = useState(1);
  const [entidade, setEntidade] = useState('');
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const configuracao = secao === 'configuracoes';
  useEffect(() => {
    const controller = new AbortController(); setCarregando(true); setErro('');
    consultarApi(configuracao ? '/sistema/configuracao' : `/sistema/auditoria?pagina=${pagina}&entidade=${entidade}`, { signal: controller.signal })
      .then(setDados).catch((error) => { if (error.name !== 'AbortError') setErro(error.message); })
      .finally(() => { if (!controller.signal.aborted) setCarregando(false); });
    return () => controller.abort();
  }, [configuracao, pagina, entidade, tentativa]);
  async function salvar(event) {
    event.preventDefault(); if (salvando) return; setSalvando(true); setErro(''); setSucesso('');
    try { setDados(await consultarApi('/sistema/configuracao', { metodo: 'PATCH', dados })); setSucesso('Configurações atualizadas.'); }
    catch (error) { setErro(error.message); } finally { setSalvando(false); }
  }
  return <section className="painel-cartao"><div className="painel-modulo-cabecalho"><div><h2>{configuracao ? 'Regras de agendamento' : 'Histórico de alterações'}</h2><p>{configuracao ? 'Defina os intervalos e prazos usados nas novas reservas.' : 'Acompanhe as ações realizadas pela equipe.'}</p></div></div>
    {erro && <div role="alert"><p className="erro-formulario">{erro}</p><button type="button" onClick={() => setTentativa((valor) => valor + 1)}>Tentar novamente</button></div>}{sucesso && <p className="clientes-sucesso" role="status">{sucesso}</p>}
    {carregando ? <p role="status">Carregando…</p> : dados && (configuracao ? <form className="servico-formulario" onSubmit={salvar}><fieldset className="agendamento-campos" disabled={salvando}>{Object.entries(campos).map(([campo, [titulo, minimo, maximo]]) => <label key={campo}>{titulo}<input type="number" min={minimo} max={maximo} required value={dados[campo]} onChange={(event) => setDados({ ...dados, [campo]: Number(event.target.value) })} /></label>)}<label>Confirmação dos novos agendamentos<select value={String(dados.confirmacao_automatica)} onChange={(event) => setDados({ ...dados, confirmacao_automatica: event.target.value === 'true' })}><option value="true">Confirmar automaticamente</option><option value="false">Aguardar confirmação da equipe</option></select></label></fieldset><button className="botao" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar configurações'}</button></form> : <><div className="agenda-filtros"><label>Área<select value={entidade} onChange={(event) => { setEntidade(event.target.value); setPagina(1); }}><option value="">Todas</option><option value="agendamento">Agendamentos</option><option value="usuario">Acessos</option><option value="bloqueio_agenda">Bloqueios</option><option value="configuracao">Configurações</option></select></label></div><p className="horarios-resultado">{dados.total} alterações encontradas</p>{!dados.registros.length ? <p className="horarios-vazio">Nenhuma alteração encontrada.</p> : <div className="horarios-equipe">{dados.registros.map((item) => <details className="horarios-profissional" key={item.cd_auditoria}><summary><span className="horarios-pessoa"><strong>{item.operacao.toLowerCase().replaceAll('_', ' ')}</strong><span>{new Date(item.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · {item.usuario?.profissional?.nome || item.usuario?.cliente?.nome_completo || 'Sistema'}</span></span><span className="horarios-ver">Ver detalhes</span><span aria-hidden="true">⌄</span></summary><div className="equipe-detalhes"><p>Área: {item.entidade.toLowerCase().replaceAll('_', ' ')}{item.cd_registro ? ` · Registro ${item.cd_registro}` : ''}</p>{item.justificativa && <p>{item.justificativa}</p>}</div></details>)}</div>}{dados.paginas > 1 && <div className="horarios-paginacao"><button disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button><span>Página {pagina} de {dados.paginas}</span><button disabled={pagina >= dados.paginas} onClick={() => setPagina(pagina + 1)}>Próxima</button></div>}</>)}
  </section>;
}
