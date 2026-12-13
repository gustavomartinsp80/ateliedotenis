// Ateliê do Tênis · função "avisos" (Supabase Edge Function)
// - POST com cabeçalho x-token (chamada pelo agendador do banco): monta o aviso diário (e o semanal às segundas),
//   envia notificação push aos donos e guarda o aviso na tabela public.avisos.
// - GET ?token=...: devolve o último aviso (usado pelo e-mail).
// - POST {acao:"teste"} com o login do usuário: envia uma notificação de teste para os aparelhos dele.
// As chaves do push (VAPID) são criadas aqui na primeira execução e ficam só no banco.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { montarDiario, montarSemanal, textoPush, htmlEmail } from './resumo.js';

const URL_APP = 'https://lucianotmelo.github.io/ateliedotenis/';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = { 'Access-Control-Allow-Origin': URL_APP.replace(/\/ateliedotenis\/$/, ''), 'Access-Control-Allow-Headers': 'authorization, content-type, x-client-info, apikey', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'content-type': 'application/json; charset=utf-8' } });

async function segredo(chave: string) { const { data } = await db.from('app_segredos').select('valor').eq('chave', chave).maybeSingle(); return data?.valor as string | undefined; }
async function chavesVapid() {
  let pub = await segredo('vapid_publica'), priv = await segredo('vapid_privada');
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys(); pub = k.publicKey; priv = k.privateKey;
    await db.from('app_segredos').upsert([{ chave: 'vapid_publica', valor: pub }, { chave: 'vapid_privada', valor: priv }], { onConflict: 'chave', ignoreDuplicates: true });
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
  const avisos = [montarDiario(dados, agora)]; if (segunda) avisos.push(montarSemanal(dados, agora));
  const res = [];
  for (const a of avisos) {
    const t = textoPush(a);
    const r = await enviarPush(ids, { ...t, url: URL_APP + '#painel', tag: 'ateliê-' + a.tipo });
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
