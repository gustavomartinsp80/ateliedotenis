// Ateliê do Tênis · função "avisos" (Supabase Edge Function)
// - POST com cabeçalho x-token (chamada pelo agendador do banco): monta o aviso diário (e o semanal às segundas),
//   envia notificação push aos donos e guarda o aviso na tabela public.avisos.
// - GET ?token=...: devolve o último aviso (usado pelo e-mail).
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
  const { data: docs, error } = await db.from('docs').select('path,col,data').in('col', ['os', 'unidades', 'cfg', 'vendas', 'desp']);
  if (error) throw error;
  const d: any = { unidades: {}, cfg: {}, os: [], vendas: [], desp: [] };
  for (const r of docs || []) {
    const id = r.path.split('/')[1]; const v = { id, ...(r.data || {}) };
    if (r.col === 'unidades') d.unidades[id] = v;
    else if (r.col === 'cfg' && id === 'geral') d.cfg = v;
    else if (r.col === 'os') { if (v.status === 'aberta' || (v.entradaYmd || '') >= limite || (v.nf?.precisa && v.nf?.status !== 'emitida')) d.os.push(v); }
    else if (r.col === 'vendas' && (v.data || '') >= limite) d.vendas.push(v);
    else if (r.col === 'desp' && (v.data || '') >= limite) d.desp.push(v);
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

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = new URL(req.url); const token = await segredo('token_avisos');
  try {
    if (req.method === 'GET') {
      if (url.searchParams.has('vapid')) return json({ chave: await chavesVapid() });
      if (url.searchParams.has('diag')) { const { error } = await db.from('app_segredos').select('chave').limit(1); return json({ env: Object.keys(Deno.env.toObject()).filter(k => /SUPABASE|KEY/.test(k)), chaveTam: chaveServidor().length, chaveTipo: chaveServidor().slice(0, 8).replace(/[A-Za-z0-9]{4}$/, '…'), leituraSegredos: error ? error.message : 'ok' }); }
      if (!token || url.searchParams.get('token') !== token) return json({ erro: 'não autorizado' }, 401);
      const { data } = await db.from('avisos').select('tipo,data,titulo,curto,html,criado').order('criado', { ascending: false }).limit(2);
      const { data: donos } = await db.from('perfis').select('nome,email').eq('papel', 'dono');
      return json({ avisos: data, destinatarios: (donos || []).map(p => p.email) });
    }
    if (req.headers.get('x-token') && req.headers.get('x-token') === token) return json(await rodarAgendado());
    // chamada do app: teste de notificação para o próprio usuário
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer /i, '');
    const { data: u } = await db.auth.getUser(jwt);
    if (!u?.user) return json({ erro: 'não autorizado' }, 401);
    const corpo = await req.json().catch(() => ({}));
    if (corpo.acao === 'teste') return json(await enviarPush([u.user.id], { title: 'Ateliê do Tênis', body: 'Notificações ativadas neste aparelho.', url: URL_APP, tag: 'ateliê-teste' }));
    return json({ erro: 'ação desconhecida' }, 400);
  } catch (e: any) { return json({ erro: String(e?.message || e) }, 500); }
});
