// Ateliê do Tênis · função "avisos" (Supabase Edge Function)
// - POST com cabeçalho x-token (chamada pelo agendador do banco): monta o aviso diário (e o semanal às segundas),
//   envia notificação push aos donos e guarda o aviso na tabela public.avisos.
// - GET ?token=...: devolve o último aviso (usado pelo e-mail).
// - POST x-token {acao:"gatilhos"} (a cada 15 min): gera as notificações do sino e envia o push das novas.
// - POST {acao:"criarUsuario"|"novaSenhaUsuario"} com o login de um administrador: cria a conta (ou troca a senha) com a senha provisória que o administrador definiu; a pessoa troca no primeiro acesso.
// - POST {acao:"teste"} com o login do usuário: envia uma notificação de teste para os aparelhos dele.
// As chaves do push (VAPID) são criadas aqui na primeira execução e ficam só no banco.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

// ---------- montagem dos avisos ----------
// Ateliê do Tênis · montagem dos avisos (diário e semanal), sem dependências.
// Fuso fixo de Fortaleza (UTC-3, sem horário de verão). Valores em centavos.

const H3 = 3 * 3600e3;
const pad = n => String(n).padStart(2, '0');
// "data local" = Date em UTC deslocada para o horário de Fortaleza
const local = (x = Date.now()) => new Date((typeof x === 'string' ? Date.parse(x) : +x) - H3);
const ymdL = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const ymdOf = iso => ymdL(local(iso));
const fromYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const addDias = (s, n) => { const d = fromYmd(s); d.setUTCDate(d.getUTCDate() + n); return ymdL(d); };
const diasEntre = (a, b) => Math.round((fromYmd(b) - fromYmd(a)) / 864e5);
const br = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '';
const brCurto = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '';
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const diaSem = s => SEMANA[fromYmd(s).getUTCDay()];
const brl = c => (c < 0 ? '-' : '') + 'R$ ' + (Math.abs(c || 0) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

function isUtil(s, u) {
  const d = fromYmd(s); const w = d.getUTCDay();
  if (u?.horario) { if (!u.horario[w]?.aberto) return false; }
  else { if (w === 0 && !u?.domingo) return false; if (w === 6 && u?.sabado === false) return false; }
  return !(u?.feriados || []).includes(s);
}
function proxUtil(s, u) { let d = s; for (let i = 0; i < 30; i++) { d = addDias(d, 1); if (isUtil(d, u)) return d; } return d; }
const vaiCentral = (it, u) => it && it.central !== undefined ? !!it.central : !u?.local;
const prontoCliente = (it, u) => vaiCentral(it, u) ? it.etapa === 'devolvido' : it.etapa === 'pronto';
const quandoFicouPronto = (it, u) => { const alvo = vaiCentral(it, u) ? 'devolvido' : 'pronto'; const h = (it.hist || []).filter(x => x.e === alvo).pop(); return h?.em || null; };
const pago = o => (o.pagamentos || []).reduce((a, p) => a + (p.valor || 0), 0);
const saldo = o => Math.max(0, (o.total || 0) - pago(o));

function porBox(unidades) {
  return Object.values(unidades).filter(u => u.tipo !== 'central' && u.ativa !== false).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
}

// dados = { unidades:{id:{...}}, cfg:{...}, os:[...], vendas:[...], desp:[...] }
function montarDiario(dados, agora = Date.now()) {
  const hoje = ymdL(local(agora));
  const U = dados.unidades || {};
  const caixas = porBox(U);
  // "ontem" = último dia em que alguma loja abriu (na segunda, o sábado; depois de feriado, o dia antes dele)
  let ontem = addDias(hoje, -1);
  for (let i = 0; i < 7 && caixas.length && !caixas.some(u => isUtil(ontem, u)); i++) ontem = addDias(ontem, -1);
  const linhas = []; const tot = { atrasados: 0, hoje: 0, amanha: 0, parados: 0, semAviso: 0, transito: 0 };
  const det = {};
  for (const u of caixas) det[u.id] = { u, atrasados: [], hoje: [], amanha: [], parados: [], transito: [] };
  for (const o of dados.os || []) {
    if (o.status !== 'aberta') continue; const u = U[o.unidade]; const g = det[o.unidade]; if (!g) continue;
    const pu = proxUtil(hoje, u);
    (o.itens || []).forEach(it => {
      if (it.etapa === 'entregue') return;
      if (prontoCliente(it, u)) {
        const q = quandoFicouPronto(it, u); const dias = q ? diasEntre(ymdOf(q), hoje) : 0;
        if (dias >= 3) { const avisado = (o.envios || []).some(e => e.tipo === 'pronto' && q && e.em >= q); g.parados.push({ lacre: it.lacre, dias, avisado }); }
        return;
      }
      if (it.etapa === 'enviado') { const h = (it.hist || []).filter(x => x.e === 'enviado').pop(); if (h && agora - Date.parse(h.em) > 24 * 3600e3) g.transito.push({ lacre: it.lacre }); }
      if (it.prev < hoje) g.atrasados.push({ lacre: it.lacre, dias: diasEntre(it.prev, hoje) });
      else if (it.prev === hoje) g.hoje.push({ lacre: it.lacre });
      else if (it.prev === pu) g.amanha.push({ lacre: it.lacre });
    });
  }
  // NF pendentes
  const nfPend = (dados.os || []).filter(o => o.status !== 'cancelada' && o.nf?.precisa && o.nf?.status !== 'emitida')
    .map(o => ({ num: o.numFmt, dias: diasEntre(o.entradaYmd || ymdOf(o.entrada), hoje), un: o.unidade })).sort((a, b) => b.dias - a.dias);
  // movimento de ontem
  let recOntem = 0, osOntem = 0, entOntem = 0, aReceber = 0;
  for (const o of dados.os || []) {
    for (const p of o.pagamentos || []) if (ymdOf(p.em) === ontem) recOntem += p.valor || 0;
    if (o.entradaYmd === ontem) osOntem++;
    for (const it of o.itens || []) if ((it.hist || []).some(h => h.e === 'entregue' && ymdOf(h.em) === ontem)) entOntem++;
    if (o.status !== 'cancelada') aReceber += saldo(o);
  }
  for (const v of dados.vendas || []) if (v.data === ontem) recOntem += v.valor || 0;

  const lista = (arr, f) => arr.slice(0, 6).map(f).join(', ') + (arr.length > 6 ? ` e mais ${arr.length - 6}` : '');
  for (const g of Object.values(det)) {
    tot.atrasados += g.atrasados.length; tot.hoje += g.hoje.length; tot.amanha += g.amanha.length; tot.parados += g.parados.length;
    tot.semAviso += g.parados.filter(x => !x.avisado).length; tot.transito += g.transito.length;
    const p = [];
    if (g.atrasados.length) p.push(`Atrasados: ${g.atrasados.length} (${lista(g.atrasados.sort((a, b) => b.dias - a.dias), x => `${x.lacre} ${x.dias}d`)})`);
    if (g.hoje.length) p.push(`Vencem hoje: ${g.hoje.length} (${lista(g.hoje, x => x.lacre)})`);
    if (g.amanha.length) p.push(`Próximo dia útil: ${g.amanha.length}`);
    if (g.parados.length) p.push(`Prontos parados há 3+ dias: ${g.parados.length}${g.parados.some(x => !x.avisado) ? ` (${g.parados.filter(x => !x.avisado).length} sem aviso ao cliente)` : ''}`);
    if (g.transito.length) p.push(`Em trânsito há mais de 24h (conferir): ${lista(g.transito, x => x.lacre)}`);
    if (p.length) linhas.push({ box: g.u.nome, itens: p });
  }
  const resumoCurto = [tot.atrasados && `${tot.atrasados} atrasado(s)`, tot.hoje && `${tot.hoje} vencem hoje`, tot.parados && `${tot.parados} pronto(s) parado(s)`,
    tot.transito && `${tot.transito} em trânsito >24h`, nfPend.length && `${nfPend.length} NF pendente(s)`].filter(Boolean).join(' · ') || 'Nada atrasado nem vencendo hoje.';
  return {
    tipo: 'diario', data: hoje, titulo: `Ateliê · ${diaSem(hoje)} ${br(hoje)}`, curto: resumoCurto, totais: tot, porBox: linhas,
    nf: { pendentes: nfPend.length, maisAntiga: nfPend[0] || null, lista: nfPend.slice(0, 10) },
    ontem: { data: ontem, recebido: recOntem, osAbertas: osOntem, paresEntregues: entOntem }, aReceber
  };
}

function montarSemanal(dados, agora = Date.now()) {
  const hoje = ymdL(local(agora)); const w = fromYmd(hoje).getUTCDay();
  const segAtual = addDias(hoje, -((w + 6) % 7)); const ini = addDias(segAtual, -7); const fim = addDias(segAtual, -1);
  const dentro = s => s >= ini && s <= fim; const U = dados.unidades || {};
  const caixas = porBox(U); const por = {}; for (const u of caixas) por[u.id] = { nome: u.nome, rec: 0, os: 0, pares: 0, ent: 0, noPrazo: 0, prontos: 0, canc: 0 };
  let descontos = 0, descQtd = 0;
  for (const o of dados.os || []) {
    const g = por[o.unidade];
    for (const p of o.pagamentos || []) if (dentro(ymdOf(p.em)) && g) g.rec += p.valor || 0;
    if (g && dentro(o.entradaYmd)) { g.os++; g.pares += (o.itens || []).length; if (o.desconto > 0) { descontos += o.desconto; descQtd++; } }
    if (g && o.cancel?.em && dentro(ymdOf(o.cancel.em))) g.canc++;
    for (const it of o.itens || []) {
      if (g && (it.hist || []).some(h => h.e === 'entregue' && dentro(ymdOf(h.em)))) g.ent++;
      const q = quandoFicouPronto(it, U[o.unidade]); if (g && q && dentro(ymdOf(q))) { g.prontos++; if (ymdOf(q) <= it.prev) g.noPrazo++; }
    }
  }
  for (const v of dados.vendas || []) if (dentro(v.data) && por[v.unidade]) por[v.unidade].rec += v.valor || 0;
  let despTot = 0; for (const d of dados.desp || []) if (dentro(d.data)) despTot += d.valor || 0;
  const boxes = Object.values(por).map(g => ({ ...g, ticket: g.os ? Math.round(g.rec / g.os) : 0, pctPrazo: g.prontos ? Math.round(g.noPrazo * 100 / g.prontos) : null }));
  const total = boxes.reduce((a, g) => ({ rec: a.rec + g.rec, os: a.os + g.os, pares: a.pares + g.pares, ent: a.ent + g.ent, canc: a.canc + g.canc }), { rec: 0, os: 0, pares: 0, ent: 0, canc: 0 });
  // esta semana: entregas previstas por dia e feriados
  const semana = []; for (let i = 0; i < 7; i++) {
    const d = addDias(segAtual, i); let n = 0;
    for (const o of dados.os || []) if (o.status === 'aberta') for (const it of o.itens || []) if (it.etapa !== 'entregue' && it.prev === d) n++;
    const fechadas = caixas.filter(u => !isUtil(d, u)).map(u => u.nome);
    semana.push({ data: d, dia: diaSem(d), entregas: n, fechadas });
  }
  const diario = montarDiario(dados, agora);
  return {
    tipo: 'semanal', data: hoje, titulo: `Ateliê · semana de ${br(ini)} a ${br(fim)}`, periodo: { ini, fim },
    curto: `Semana passada: ${brl(total.rec)} recebidos, ${total.os} OS, ${total.ent} pares entregues.`,
    total, boxes, despesas: despTot, descontos: { valor: descontos, qtd: descQtd }, estaSemana: semana, nf: diario.nf, hojeTotais: diario.totais
  };
}

// texto simples (push) e HTML (e-mail)
function textoPush(r) {
  if (r.tipo === 'semanal') {
    const linhas = [r.curto]; for (const b of r.boxes || []) linhas.push(`${b.nome}: ${brl(b.rec)} · ${b.os} OS · ${b.ent} entregues`);
    linhas.push('Toque para ver a semana completa.'); return { title: r.titulo, body: linhas.join('\n') };
  }
  const linhas = [r.curto];
  for (const b of r.porBox || []) linhas.push(`${b.box}: ${b.itens.map(i => i.replace(/\s*\(.*\)$/, '')).join(' · ')}`);
  linhas.push('Toque para ver o detalhe.'); return { title: r.titulo, body: linhas.join('\n') };
}

function htmlEmail(r, link) {
  const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const h = []; h.push(`<h2 style="margin:0 0 6px;color:#13213f">${e(r.titulo)}</h2>`);
  if (r.tipo === 'diario') {
    h.push(`<p style="margin:0 0 12px"><b>${e(r.curto)}</b></p>`);
    for (const b of r.porBox) h.push(`<h3 style="margin:12px 0 4px">${e(b.box)}</h3><ul style="margin:0;padding-left:18px">${b.itens.map(i => `<li>${e(i)}</li>`).join('')}</ul>`);
    if (r.nf.pendentes) h.push(`<h3 style="margin:12px 0 4px">Notas fiscais</h3><p style="margin:0">${r.nf.pendentes} pendente(s). Mais antiga: ${e(r.nf.maisAntiga.num)} (${r.nf.maisAntiga.dias} dias).</p>`);
    h.push(`<h3 style="margin:12px 0 4px">${r.ontem.data === addDias(r.data, -1) ? 'Ontem' : 'Último dia aberto'} (${diaSem(r.ontem.data)}, ${br(r.ontem.data)})</h3><p style="margin:0">Recebido ${brl(r.ontem.recebido)} · ${r.ontem.osAbertas} OS abertas · ${r.ontem.paresEntregues} pares entregues. A receber em OS abertas: ${brl(r.aReceber)}.</p>`);
  } else {
    h.push(`<p style="margin:0 0 12px"><b>${e(r.curto)}</b></p><table cellpadding="6" style="border-collapse:collapse;font-size:14px"><tr style="background:#f7c531"><th align="left">Box</th><th align="right">Recebido</th><th align="right">OS</th><th align="right">Pares</th><th align="right">Entregues</th><th align="right">Ticket</th><th align="right">No prazo</th></tr>`);
    for (const b of r.boxes) h.push(`<tr style="border-bottom:1px solid #ddd"><td>${e(b.nome)}</td><td align="right">${brl(b.rec)}</td><td align="right">${b.os}</td><td align="right">${b.pares}</td><td align="right">${b.ent}</td><td align="right">${b.ticket ? brl(b.ticket) : '—'}</td><td align="right">${b.pctPrazo == null ? '—' : b.pctPrazo + '%'}</td></tr>`);
    h.push(`</table><p>Despesas lançadas: ${brl(r.despesas)} · Descontos: ${brl(r.descontos.valor)} em ${r.descontos.qtd} OS · Cancelamentos: ${r.total.canc}.</p>`);
    h.push(`<h3 style="margin:12px 0 4px">Esta semana</h3><ul style="margin:0;padding-left:18px">${r.estaSemana.map(d => `<li>${e(d.dia)} ${brCurto(d.data)}: ${d.entregas} entrega(s) prevista(s)${d.fechadas.length ? ` · fechado: ${e(d.fechadas.join(', '))}` : ''}</li>`).join('')}</ul>`);
    if (r.nf.pendentes) h.push(`<p><b>Notas fiscais pendentes:</b> ${r.nf.pendentes} (mais antiga: ${e(r.nf.maisAntiga.num)}, ${r.nf.maisAntiga.dias} dias).</p>`);
  }
  if (link) h.push(`<p style="margin-top:16px"><a href="${e(link)}">Abrir o sistema</a></p>`);
  return `<div style="font-family:Arial,sans-serif;color:#1d2433;max-width:640px">${h.join('')}</div>`;
}


// ---------- gatilhos do sino (INICIO-GATILHOS) ----------
// Cada gatilho vira uma notificação no sino da pessoa certa; se ninguém resolve, escala para o gerente (ou administrador).
// A chave evita repetir o mesmo aviso; quando o problema some, a notificação é marcada como resolvida.
const PRAZOS_PADRAO = { prontoAviso: 2, prontoEscala: 4, transitoH: 24, transitoEscalaH: 48, prazoEscala: 2, fechamentoHora: 16 };
function gerarGatilhos(dados, perfis, agora = Date.now()) {
  const P = { ...PRAZOS_PADRAO, ...(dados.cfg?.notif || {}) };
  const U = dados.unidades || {}; const hoje = ymdL(local(agora)); const amanha = addDias(hoje, 1); const hora = local(agora).getUTCHours();
  const ids = f => perfis.filter(f).map(p => p.id);
  const lojasDe = p => (p.unidades && p.unidades.length ? p.unidades : (p.unidade ? [p.unidade] : []));
  const donos = ids(p => p.papel === 'dono'); const gerentes0 = ids(p => p.papel === 'gerente');
  const gerentes = gerentes0.length ? gerentes0 : donos;
  // gerente sem lojas marcadas cuida de todas; com lojas, só das marcadas
  const gerentesDe = un => { const g = ids(p => p.papel === 'gerente' && (!lojasDe(p).length || lojasDe(p).includes(un))); return g.length ? g : donos; };
  const central0 = ids(p => p.papel === 'central'); const central = central0.length ? central0 : gerentes;
  const atend = un => { const a = ids(p => p.papel === 'atendente' && lojasDe(p).includes(un)); return a.length ? a : gerentesDe(un); };
  const out = []; const nome = o => o.cliente?.nome ? ` · ${o.cliente.nome}` : '';
  const add = (us, n) => { for (const u of new Set(us)) out.push({ usuario: u, nivel: 1, ...n }); };
  const pl = (n, s, p) => n === 1 ? s : p;
  const boxes = porBox(U); const abreHoje = !boxes.length || boxes.some(u => isUtil(hoje, u));
  if (abreHoje) for (const o of dados.os || []) {
    if (o.status !== 'aberta') continue; const u = U[o.unidade] || {}; const its = (o.itens || []).filter(it => it.etapa !== 'entregue');
    const link = 'os:' + o.id;
    // 1) passou do prazo sem ficar pronto
    const atr = its.filter(it => !prontoCliente(it, u) && it.prev && it.prev < hoje);
    if (atr.length) {
      const prev = atr.map(it => it.prev).sort()[0]; const dias = diasEntre(prev, hoje);
      const naCentral = atr.some(it => vaiCentral(it, u) && it.etapa !== 'recebido');
      const t = { tipo: 'prazo', titulo: `${o.numFmt}: ${atr.length} ${pl(atr.length, 'par passou', 'pares passaram')} do prazo`,
        texto: `Prazo era ${br(prev)} (${dias} ${pl(dias, 'dia', 'dias')} de atraso)${nome(o)}.`, link };
      add([...atend(o.unidade), ...(naCentral ? central : [])], { ...t, chave: `prazo:${o.id}:${prev}` });
      if (dias >= P.prazoEscala) add(gerentesDe(o.unidade), { ...t, nivel: 2, titulo: 'Escalado · ' + t.titulo, chave: `prazo2:${o.id}:${prev}` });
    }
    // 2) pronto e o cliente ainda não foi avisado
    const sem = its.filter(it => prontoCliente(it, u)).map(it => ({ it, q: quandoFicouPronto(it, u) }))
      .filter(x => x.q && !(o.envios || []).some(e => e.tipo === 'pronto' && e.em >= x.q));
    if (sem.length) {
      const q = sem.map(x => x.q).sort()[0]; const dias = diasEntre(ymdOf(q), hoje);
      if (dias >= P.prontoAviso) {
        const t = { tipo: 'pronto', titulo: `${o.numFmt}: pronto há ${dias} dias e o cliente não foi avisado`,
          texto: `${sem.length} ${pl(sem.length, 'par pronto', 'pares prontos')} desde ${br(ymdOf(q))}${nome(o)}. Avise pelo WhatsApp na OS.`, link };
        add(atend(o.unidade), { ...t, chave: `pronto:${o.id}:${ymdOf(q)}` });
        if (dias >= P.prontoEscala) add(gerentesDe(o.unidade), { ...t, nivel: 2, titulo: 'Escalado · ' + t.titulo, chave: `pronto2:${o.id}:${ymdOf(q)}` });
      }
    }
    // 3) enviado à central e não recebido
    const tr = its.filter(it => it.etapa === 'enviado').map(it => (it.hist || []).filter(h => h.e === 'enviado').pop()?.em).filter(Boolean);
    if (tr.length) {
      const em = tr.sort()[0]; const horas = (agora - Date.parse(em)) / 3600e3;
      if (horas >= P.transitoH) {
        const t = { tipo: 'transito', titulo: `${o.numFmt}: em trânsito há ${Math.floor(horas)}h`,
          texto: `${tr.length} ${pl(tr.length, 'par enviado', 'pares enviados')} à central em ${br(ymdOf(em))} e ainda não ${pl(tr.length, 'recebido', 'recebidos')}. Confira com o romaneio.`, link };
        add(central, { ...t, chave: `transito:${o.id}:${em}` });
        if (horas >= P.transitoEscalaH) add([...gerentesDe(o.unidade), ...donos], { ...t, nivel: 2, titulo: 'Escalado · ' + t.titulo, chave: `transito2:${o.id}:${em}` });
      }
    }
  }
  // 4) contas a pagar
  for (const d of dados.desp || []) {
    if (d.status !== 'apagar' || !d.venc) continue;
    const q = d.venc === amanha ? 'amanha' : d.venc === hoje ? 'hoje' : d.venc < hoje ? 'vencida' : null; if (!q) continue;
    const desc = d.desc || d.cat || 'Conta';
    add([...donos, ...(d.unidade ? gerentesDe(d.unidade) : gerentes)], { tipo: 'desp', nivel: q === 'vencida' ? 2 : 1,
      titulo: q === 'amanha' ? `Conta vence amanhã: ${desc}` : q === 'hoje' ? `Conta vence hoje: ${desc}` : `Conta vencida: ${desc}`,
      texto: `${brl(d.valor || 0)} · vencimento ${br(d.venc)}${d.parc ? ` · parcela ${d.parc}${d.de ? '/' + d.de : ''}` : ''}.`, link: '#financeiro', chave: `desp:${d.id}:${q}` });
  }
  // 5) fechamento da semana da equipe (sexta)
  const temEquipe = Object.values(dados.equipe || {}).some(e => e.ativo !== false && (e.regras || []).some(r => r.tipo && r.tipo !== 'nenhum' && r.desde <= hoje));
  const dow = fromYmd(hoje).getUTCDay();
  if (temEquipe) {
    const sexta = dow === 5 ? hoje : dow === 6 ? addDias(hoje, -1) : null;
    const fechada = sexta && dados.fechsem?.[sexta]?.fechado;
    if (sexta && !fechada) {
      const t = { tipo: 'fechamento', titulo: `Fechar a semana da equipe (sexta ${br(sexta).slice(0, 5)})`, texto: 'Os pagamentos da semana ainda não foram fechados em Equipe e produção.', link: '#equipe' };
      if (dow === 5 && hora >= P.fechamentoHora) add(gerentes, { ...t, chave: `fech:${sexta}` });
      if (dow === 6 && hora >= 10) add(donos, { ...t, nivel: 2, titulo: 'Escalado · ' + t.titulo, chave: `fech2:${sexta}` });
    }
  }
  return out;
}
// (FIM-GATILHOS)

// ---------- servidor ----------
const URL_APP = 'https://lucianotmelo.github.io/ateliedotenis/';
function chaveServidor(): string {
  const k = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_SECRET_KEY'); if (k) return k;
  try { const j = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); return j.default || (Object.values(j)[0] as string) || ''; } catch { return ''; }
}
const db = createClient(Deno.env.get('SUPABASE_URL')!, chaveServidor(), { auth: { persistSession: false } });
const cors = { 'Access-Control-Allow-Origin': URL_APP.replace(/\/ateliedotenis\/$/, ''), 'Access-Control-Allow-Headers': 'authorization, content-type, x-client-info, apikey', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'content-type': 'application/json; charset=utf-8' } });

async function segredo(chave: string) { const { data } = await db.from('app_segredos').select('valor').eq('chave', chave).maybeSingle(); return data?.valor as string | undefined; }
async function chavesVapid() {
  let pub = await segredo('vapid_publica'), priv = await segredo('vapid_privada');
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys(); pub = k.publicKey; priv = k.privateKey;
    const { error } = await db.from('app_segredos').upsert([{ chave: 'vapid_publica', valor: pub }, { chave: 'vapid_privada', valor: priv }], { onConflict: 'chave', ignoreDuplicates: true });
    if (error) throw new Error('Não foi possível guardar as chaves de notificação: ' + error.message);
    pub = await segredo('vapid_publica'); priv = await segredo('vapid_privada');
  }
  webpush.setVapidDetails('mailto:contato@ateliedotenis.com.br', pub!, priv!);
  return pub!;
}

async function carregarDados() {
  const limite = new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10);
  const { data: docs, error } = await db.from('docs').select('path,col,data').in('col', ['os', 'unidades', 'cfg', 'vendas', 'desp', 'equipe', 'fechsem']);
  if (error) throw error;
  const d: any = { unidades: {}, cfg: {}, os: [], vendas: [], desp: [], equipe: {}, fechsem: {} };
  for (const r of docs || []) {
    const id = r.path.split('/')[1]; const v = { id, ...(r.data || {}) };
    if (r.col === 'unidades') d.unidades[id] = v;
    else if (r.col === 'cfg' && id === 'geral') d.cfg = v;
    else if (r.col === 'os') { if (v.status === 'aberta' || (v.entradaYmd || '') >= limite || (v.nf?.precisa && v.nf?.status !== 'emitida')) d.os.push(v); }
    else if (r.col === 'vendas' && (v.data || '') >= limite) d.vendas.push(v);
    else if (r.col === 'desp' && ((v.data || '') >= limite || v.status === 'apagar')) d.desp.push(v);
    else if (r.col === 'equipe') d.equipe[id] = v;
    else if (r.col === 'fechsem') d.fechsem[id] = v;
  }
  return d;
}

async function enviarPush(usuarios: string[], payload: Record<string, unknown>) {
  if (!usuarios.length) return { enviados: 0, removidos: 0 };
  await chavesVapid();
  const { data: subs } = await db.from('push_inscricoes').select('id,endpoint,p256dh,auth').in('usuario', usuarios);
  let enviados = 0, removidos = 0;
  await Promise.all((subs || []).map(async s => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 6 * 3600 }); enviados++; }
    catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) { await db.from('push_inscricoes').delete().eq('id', s.id); removidos++; } }
  }));
  return { enviados, removidos };
}

async function rodarAgendado() {
  const dados = await carregarDados();
  const agora = Date.now(); const segunda = new Date(agora - 3 * 3600e3).getUTCDay() === 1;
  const { data: donos } = await db.from('perfis').select('id,nome,email').eq('papel', 'dono');
  const ids = (donos || []).map(p => p.id);
  // dia em que nenhuma loja abre (feriado): sem resumo diário; o semanal da segunda continua
  const hoje = ymdL(local(agora)); const boxes = porBox(dados.unidades || {});
  const abreHoje = !boxes.length || boxes.some(u => isUtil(hoje, u));
  const avisos = abreHoje ? [montarDiario(dados, agora)] : []; if (segunda) avisos.push(montarSemanal(dados, agora));
  const res = [];
  for (const a of avisos) {
    const t = textoPush(a);
    const r = await enviarPush(ids, { ...t, url: URL_APP + '#avisos', tag: 'ateliê-' + a.tipo });
    await db.from('avisos').insert({ tipo: a.tipo, data: a.data, titulo: a.titulo, curto: a.curto, conteudo: a, html: htmlEmail(a, URL_APP) });
    res.push({ tipo: a.tipo, ...r });
  }
  // limpeza: avisos guardados por 90 dias
  await db.from('avisos').delete().lt('criado', new Date(agora - 90 * 864e5).toISOString());
  return { ok: true, avisos: res, destinatarios: (donos || []).map(p => p.email) };
}


const TIPOS_RESOLVE = ['prazo', 'pronto', 'transito', 'desp', 'fechamento'];
async function rodarGatilhos() {
  const agora = Date.now();
  const [dados, { data: perfis }] = await Promise.all([carregarDados(), db.from('perfis').select('id,papel,unidade,unidades')]);
  const lista = gerarGatilhos(dados, perfis || [], agora);
  let novas = 0;
  for (let i = 0; i < lista.length; i += 200) {
    const { data, error } = await db.from('notificacoes').upsert(lista.slice(i, i + 200), { onConflict: 'usuario,chave', ignoreDuplicates: true }).select('id');
    if (error) throw error; novas += (data || []).length;
  }
  // resolvidas: o problema sumiu e a notificação ainda estava como não lida
  const ativas = new Set(lista.map(n => n.usuario + '|' + n.chave));
  const { data: abertas } = await db.from('notificacoes').select('id,usuario,chave').is('lida_em', null).in('tipo', TIPOS_RESOLVE);
  const resolver = (abertas || []).filter(n => !ativas.has(n.usuario + '|' + n.chave)).map(n => n.id);
  if (resolver.length) await db.from('notificacoes').update({ lida_em: new Date(agora).toISOString(), resolvida: true }).in('id', resolver);
  const push = await enviarPendentes();
  return { ok: true, gatilhos: lista.length, novas, resolvidas: resolver.length, push };
}
// push das notificações novas (gatilhos e alertas), respeitando o que cada pessoa desligou
async function enviarPendentes() {
  const desde = new Date(Date.now() - 6 * 3600e3).toISOString();
  const { data: pend } = await db.from('notificacoes').select('id,usuario,tipo,titulo,texto,link').is('push_em', null).is('lida_em', null).gte('criado', desde).order('criado').limit(500);
  if (!pend?.length) return { enviados: 0 };
  const { data: prefs } = await db.from('notif_prefs').select('usuario,sem_push').in('usuario', [...new Set(pend.map(n => n.usuario))]);
  const off = Object.fromEntries((prefs || []).map(p => [p.usuario, new Set(p.sem_push || [])]));
  const porUsuario = {};
  for (const n of pend) if (!off[n.usuario]?.has(n.tipo)) (porUsuario[n.usuario] = porUsuario[n.usuario] || []).push(n);
  let enviados = 0;
  for (const [u, ns] of Object.entries(porUsuario) as [string, any[]][]) {
    const url = URL_APP + '#sino';
    const payload = ns.length === 1 ? { title: ns[0].titulo, body: ns[0].texto || '', url, tag: 'ateliê-sino-' + ns[0].id }
      : { title: `Ateliê do Tênis · ${ns.length} notificações novas`, body: ns.slice(0, 4).map(n => n.titulo).join('\n') + (ns.length > 4 ? `\ne mais ${ns.length - 4}` : ''), url, tag: 'ateliê-sino' };
    enviados += (await enviarPush([u], payload)).enviados;
  }
  await db.from('notificacoes').update({ push_em: new Date().toISOString() }).in('id', pend.map(n => n.id));
  return { enviados, notificacoes: pend.length };
}


// ---------- usuários (só administrador) ----------
// A conta só nasce pelo sistema: o administrador informa nome, e-mail, função e loja; o servidor cria com senha provisória.
const PAPEIS_OK = ['dono', 'gerente', 'atendente', 'central', 'contador'];
function senhaProvisoria() {
  const L = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', D = '23456789', T = L + D; const b = crypto.getRandomValues(new Uint32Array(12));
  const s = Array.from(b, (x, i) => (i === 0 ? L : i === 1 ? D : T)[x % (i === 0 ? L.length : i === 1 ? D.length : T.length)]);
  for (let i = s.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [s[i], s[j]] = [s[j], s[i]]; }
  return s.join('');
}
function senhaRuim(s: string) {
  if (s.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (s.length > 72) return 'A senha pode ter no máximo 72 caracteres.';
  if (!/[A-Za-zÀ-ÿ]/.test(s) || !/\d/.test(s)) return 'A senha precisa ter letras e números.';
  return '';
}
async function acaoUsuarios(uid: string, corpo: any) {
  const { data: eu } = await db.from('perfis').select('papel').eq('id', uid).maybeSingle();
  if (eu?.papel !== 'dono') return json({ erro: 'Só um administrador pode fazer isso.' }, 403);
  if (corpo.acao === 'criarUsuario') {
    const email = String(corpo.email || '').trim().toLowerCase(); const nome = String(corpo.nome || '').trim().replace(/\s+/g, ' ');
    const papel = String(corpo.papel || '');
    const unidades = [...new Set((Array.isArray(corpo.unidades) ? corpo.unidades : (corpo.unidade ? [corpo.unidade] : [])).map(String))];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) return json({ erro: 'E-mail inválido.' }, 400);
    if (nome.length < 2 || nome.length > 80) return json({ erro: 'Informe o nome (2 a 80 letras).' }, 400);
    if (!PAPEIS_OK.includes(papel)) return json({ erro: 'Escolha a função.' }, 400);
    if (papel === 'atendente' && !unidades.length) return json({ erro: 'Marque pelo menos uma loja da atendente.' }, 400);
    const lojas = ['atendente', 'gerente'].includes(papel) ? unidades : [];
    if (lojas.length) {
      const { data: us } = await db.from('docs').select('path').in('path', lojas.map(u => 'unidades/' + u));
      if ((us || []).length !== lojas.length) return json({ erro: 'Loja inválida.' }, 400);
    }
    const { error: e1 } = await db.from('pre_cadastro').upsert({ email, nome, papel, unidade: lojas[0] || null, unidades: lojas }, { onConflict: 'email' });
    if (e1) return json({ erro: 'Não foi possível preparar o cadastro: ' + e1.message }, 500);
    const senha = corpo.senha ? String(corpo.senha) : senhaProvisoria();
    const ruim = senhaRuim(senha); if (ruim) { await db.from('pre_cadastro').delete().eq('email', email); return json({ erro: ruim }, 400); }
    const { data: cr, error: e2 } = await db.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome } });
    if (e2) { await db.from('pre_cadastro').delete().eq('email', email);
      return json({ erro: /already|registered|exists/i.test(e2.message) ? 'Este e-mail já tem conta. Para mudar a função, use a lista abaixo.' : 'Não foi possível criar a conta: ' + e2.message }, 400); }
    return json({ ok: true, id: cr.user?.id, gerada: !corpo.senha ? senha : undefined });
  }
  if (corpo.acao === 'novaSenhaUsuario') {
    const id = String(corpo.id || ''); if (!id || id === uid) return json({ erro: 'Escolha outra pessoa.' }, 400);
    const senha = corpo.senha ? String(corpo.senha) : senhaProvisoria();
    const ruim = senhaRuim(senha); if (ruim) return json({ erro: ruim }, 400);
    const { error } = await db.auth.admin.updateUserById(id, { password: senha });
    if (error) return json({ erro: 'Não foi possível trocar a senha: ' + error.message }, 400);
    await db.from('perfis').update({ precisa_trocar: true }).eq('id', id);
    return json({ ok: true, gerada: !corpo.senha ? senha : undefined });
  }
  return json({ erro: 'ação desconhecida' }, 400);
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = new URL(req.url); const token = await segredo('token_avisos');
  try {
    if (req.method === 'GET') {
      if (url.searchParams.has('vapid')) return json({ chave: await chavesVapid() });
      if (!token || url.searchParams.get('token') !== token) return json({ erro: 'não autorizado' }, 401);
      const { data } = await db.from('avisos').select('tipo,data,titulo,curto,html,criado').order('criado', { ascending: false }).limit(2);
      const { data: donos } = await db.from('perfis').select('nome,email').eq('papel', 'dono');
      return json({ avisos: data, destinatarios: (donos || []).map(p => p.email) });
    }
    if (req.headers.get('x-token') && req.headers.get('x-token') === token) {
      const c = await req.json().catch(() => ({}));
      return json(c.acao === 'gatilhos' ? await rodarGatilhos() : await rodarAgendado());
    }
    // chamada do app: teste de notificação para o próprio usuário
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer /i, '');
    const { data: u } = await db.auth.getUser(jwt);
    if (!u?.user) return json({ erro: 'não autorizado' }, 401);
    const corpo = await req.json().catch(() => ({}));
    if (corpo.acao === 'criarUsuario' || corpo.acao === 'novaSenhaUsuario') return await acaoUsuarios(u.user.id, corpo);
    if (corpo.acao === 'teste') return json(await enviarPush([u.user.id], { title: 'Ateliê do Tênis', body: 'Notificações ativadas neste aparelho.', url: URL_APP, tag: 'ateliê-teste' }));
    return json({ erro: 'ação desconhecida' }, 400);
  } catch (e: any) { return json({ erro: String(e?.message || e) }, 500); }
});
