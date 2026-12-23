/* não deixa o sistema ser aberto dentro de outro site (clickjacking) */
if(window.top!==window.self){try{window.top.location=window.self.location.href}catch(e){document.documentElement.innerHTML=''}}
{
/* ============ utilidades ============ */
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FMT_BRL=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});const brl=c=>FMT_BRL.format((c||0)/100);
const parseBRL=s=>{s=String(s??'').trim().replace(/[^\d,.-]/g,'');if(!s)return 0;if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');const n=parseFloat(s);return isNaN(n)?0:Math.round(n*100)};
const fmtIn=c=>c==null||c===''?'':(c/100).toFixed(2).replace('.',',');
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const hoje=()=>ymd(new Date());
const mesAtual=()=>hoje().slice(0,7);
const fromYmd=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const br=s=>s?`${s.slice(8,10)}/${s.slice(5,7)}/${s.slice(0,4)}`:'—';
const brCurto=s=>s?`${s.slice(8,10)}/${s.slice(5,7)}`:'—';
const YMD_C=new Map();const ymdOf=iso=>{let r=YMD_C.get(iso);if(r===undefined){r=ymd(new Date(iso));if(YMD_C.size>50000)YMD_C.clear();YMD_C.set(iso,r)}return r};
const brdt=iso=>{if(!iso)return'—';const d=new Date(iso);return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`};
const rid=()=>Math.random().toString(36).slice(2,10);
const clone=o=>JSON.parse(JSON.stringify(o));
const digits=s=>String(s||'').replace(/\D/g,'');
// telefone estrangeiro: guardado com 00 + código do país (ex.: 00436643965104 = +43 664 3965104); digitar +43... também vale
const telNorm=s=>{const d=digits(s);return /^\s*\+/.test(s||'')&&!d.startsWith('55')?'00'+d:d};
const DDI2=new Set('20 27 30 31 32 33 34 36 39 40 41 43 44 45 46 47 48 49 51 52 53 54 56 57 58 60 61 62 63 64 65 66 81 82 84 86 90 91 92 93 94 95 98'.split(' '));
const foneInt=d=>{const r=d.slice(2);const n=/^[17]/.test(r)?1:DDI2.has(r.slice(0,2))?2:3;const cc=r.slice(0,n),x=r.slice(n);return `+${cc} ${x.length>7?x.slice(0,3)+' '+x.slice(3):x}`};
const fone=s=>{let d=digits(s);if(d.startsWith('00')&&d.length>=10)return foneInt(d);if(d.length>=12&&d.startsWith('55'))d=d.slice(2);if(d.length===11)return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`;if(d.length===10)return `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`;return s||''};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const mesNome=ym=>`${MESES[+ym.slice(5,7)-1]}/${ym.slice(0,4)}`;
const Q=t=>`<button type="button" class="q" data-help="${esc(t)}" aria-label="Ajuda">?</button>`;
function toast(t,ms=3200){const el=$('#toast');el.textContent=t;el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>el.hidden=true,ms)}

/* ============ estado ============ */
const S={db:null,user:null,dl:null,assets:null,uid:null,isOwner:false,
  cfg:null,unid:{},serv:{},usu:{},marcas:{},os:{},desp:{},vend:{},fech:{},equipe:{},prod:{},fechsem:{},ready:{},
  unitSel:'todas',view:null,modal:null,pending:false,nf:null,lastSaved:null,
  cfgTab:'servicos',finMes:mesAtual(),caixaDia:hoje(),ordQ:'',ordSt:'abertas',payForm:{},entregaWarn:false,names:{},pn:{}};
try{S.unitSel=localStorage.getItem('at_unit')||'todas'}catch(e){}

const ETAPA={recebido:'Recebido',enviado:'Enviado à central',servico:'Em serviço',pronto:'Pronto',devolvido:'No box p/ retirada',entregue:'Entregue'};
const FLUXO_BOX=['recebido','enviado','servico','pronto','devolvido','entregue'];
const FLUXO_LOCAL=['recebido','servico','pronto','entregue'];
const fluxo=u=>u?.local?FLUXO_LOCAL:FLUXO_BOX;
const etapaNome=(e,u)=>u?.local&&e==='pronto'?'Pronto p/ retirada':ETAPA[e]||e;
const nicho=o=>{const n=parseInt(o?.num??String(o?.numFmt||'').replace(/\D/g,'').slice(-4),10);return isNaN(n)?'':String(n%10)};
const nichoTag=(o,curto)=>{const n=nicho(o);return n===''?'':`<span class="nicho" title="Prateleira de prontos: o par fica no nicho do último número da OS">${curto?'':'Nicho '}<b>${n}</b></span>`};
const prontoCliente=(it,u)=>u?.local?it.etapa==='pronto':it.etapa==='devolvido';
const vaiCentral=(it,u)=>it&&it.central!==undefined?!!it.central:!u?.local;
function uv(it,u){if(!u)return u;const o=Object.create(u);o.local=!vaiCentral(it,u);return o}
const temCentral=()=>Object.values(S.unid).some(u=>u.tipo==='central'&&u.ativa!==false);
const siglaDe=u=>(u?.sigla||(u?.prefixo||'').replace(/-$/,'')||'').toUpperCase();
const CORES_ETQ=[['#f7c531','Amarelo'],['#1f6fd1','Azul'],['#1d9a5b','Verde'],['#d23a2a','Vermelho'],['#7b4bc4','Roxo'],['#f07f1a','Laranja'],['#13213f','Marinho']];
function localPar(it,u){const c=vaiCentral(it,u);const e=it.etapa;if(e==='entregue')return 'Com o cliente';if(!c)return 'No box '+(u?.nome||'');if(e==='recebido')return 'No box '+(u?.nome||'')+', a enviar';if(e==='enviado')return 'A caminho da central';if(e==='servico'||e==='pronto')return 'Na central';if(e==='devolvido')return 'No box '+(u?.nome||'')+', pronto';return ''}
function readyIso(it,u){const alvo=u?.local?'pronto':'devolvido';const x=(it.hist||[]).filter(h=>h.e===alvo).pop();return x?.em||null}
const MOTIVOS_PREV=['Feriado','Pedido do cliente','Falta de material','Atraso na produção','Serviço mais demorado'];
function podeMudarPrev(o,it){return o.status==='aberta'&&it.etapa!=='entregue'&&['atendente','gerente','dono'].includes(papel())}
function htmlPrevEd(o,it,i){const e=S.prevEd;if(!e||e.i!==i)return '';
  return `<div class="prev-ed"><b>Mudar a previsão de entrega deste par</b>
   <div class="row" style="gap:10px;align-items:flex-end;flex-wrap:wrap;margin-top:8px"><label style="flex:0 0 auto"><span>Nova data${REQ}</span><input type="date" id="prevData" min="${hoje()}" value="${esc(e.data||it.prev)}"></label>
   <label style="flex:1 1 220px"><span>Motivo${REQ}</span><input id="prevMot" maxlength="200" placeholder="Ex.: feriado na quinta, cliente pediu para sexta" value="${esc(e.motivo||'')}"></label></div>
   <div class="row prev-sug" style="gap:6px;margin-top:6px">${MOTIVOS_PREV.map(m=>`<button type="button" class="btn s" data-act="prevSug" data-m="${esc(m)}">${esc(m)}</button>`).join('')}</div>
   <div class="row" style="margin-top:10px;gap:8px"><button class="btn p" data-act="prevOK" data-i="${i}">Salvar nova previsão</button><button class="btn" data-act="prevNao">Cancelar</button></div>
   <p class="note" style="margin:8px 0 0">Fica registrado na OS e na auditoria quem mudou, quando e por quê. Depois, avise o cliente pelo WhatsApp.</p></div>`}
function htmlPrevHist(it){const h=it.prevHist||[];if(!h.length)return '';
  return `<div class="prev-hist">${h.slice().reverse().map(x=>`<div>Previsão alterada de <b>${br(x.de)}</b> para <b>${br(x.para)}</b> em ${brdt(x.em).replace(' ',' às ')}${quemEnv(x)} · motivo: ${esc(x.motivo)}</div>`).join('')}</div>`}
async function salvarPrev(id,i){const o=S.os[id];if(!o)return;const it=o.itens[i];const d=($('#prevData')?.value||'').trim();const m=($('#prevMot')?.value||'').trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)){toast('Escolha a nova data.');return}
  if(d<hoje()){toast('A nova previsão não pode ser antes de hoje.');return}
  if(d===it.prev){toast('A data escolhida é a mesma da previsão atual.');return}
  if(m.length<3){toast('Escreva o motivo da mudança.');S.prevEd={...S.prevEd,data:d};return}
  const itens=o.itens.map((x,k)=>k===i?{...x,prev:d,prevHist:[...(x.prevHist||[]),{de:x.prev,para:d,motivo:m,em:new Date().toISOString(),por:S.uid}]}:x);
  const prev=itens.map(x=>x.prev).filter(Boolean).sort().pop();
  if(await w('os/'+o.id,{itens,prev},'update')){S.prevEd=null;S.pn[S.uid]=S.pn[S.uid]||(S.usu?.[S.uid]?.nome||'').split(' ')[0];toast('Previsão alterada para '+br(d)+'. Avise o cliente pelo WhatsApp.')}}
function ultEnvio(o,tipo,desde){return (o.envios||[]).filter(e=>e.tipo===tipo&&(!desde||e.em>=desde)).pop()}
let _nomesFila=new Set(),_nomesT=0;
function pedirNome(id){if(!id||!S.user||id in S.pn||_nomesFila.has(id))return;_nomesFila.add(id);clearTimeout(_nomesT);_nomesT=setTimeout(async()=>{const ids=[..._nomesFila];_nomesFila=new Set();try{const ps=await S.user.profiles(ids);ids.forEach(x=>S.pn[x]=(ps[x]?.name||'').split(' ')[0]);schedule()}catch(e){ids.forEach(x=>S.pn[x]='')}},150)}
function quemEnv(e){pedirNome(e?.por);const n=S.pn?.[e?.por];return n?' por '+esc(String(n).split(' ')[0]):''}
function carimbo(e,txt,bl){return e?`<span class="env-ok${bl?' env-bl':''}" title="Registrado quando o botão foi clicado">✓ ${txt} em ${brdt(e.em).replace(' ',' às ')}${quemEnv(e)}</span>`:''}
function envPronto(o,it,u){return ultEnvio(o,'pronto',readyIso(it,u)||undefined)}
function avisado(o,it,u){const r=readyIso(it,u);if(!r)return false;return (o.envios||[]).some(e=>e.tipo==='pronto'&&e.em>=r)}
const TIPOS=['Tênis','Sapato','Sapatilha','Bota','Sandália','Chinelo','Bolsa','Camisa','Blusa','Calça','Bermuda','Saia','Vestido','Macacão','Jaqueta','Outro'];
const CATS_DESP=['Aluguel e condomínio','Pessoal','Produtos e insumos','Energia e água','Internet e telefone','Marketing','Manutenção e equipamentos','Logística (motoboy)','Impostos','Contador','Tarifas bancárias','Outros'];
const PAPEIS={dono:'Administrador',gerente:'Gerente',atendente:'Atendente do box',central:'Central de Operações',contador:'Contador'};

/* ============ regras de negócio ============ */
function isUtil(d,u){const w=d.getDay();if(u?.horario){if(!u.horario[w]?.aberto)return false}else{if(w===0&&!u?.domingo)return false;if(w===6&&u?.sabado===false)return false}if((u?.feriados||[]).includes(ymd(d)))return false;return true}
function addUteis(start,n,u){const d=fromYmd(start);let c=0,g=0;while(c<n&&g<400){d.setDate(d.getDate()+1);g++;if(isUtil(d,u))c++}return ymd(d)}
const proxUtil=u=>addUteis(hoje(),1,u);
function precoServ(s,data=hoje()){const h=(s.hist||[]).slice().sort((a,b)=>a.desde<b.desde?-1:1);if(!h.length)return null;let p=h[0].preco;for(const x of h)if(x.desde<=data)p=x.preco;return p}
const taxas=()=>S.cfg?.taxas||[{id:'dinheiro',nome:'Dinheiro',pct:0}];
const taxaPorId=id=>taxas().find(t=>t.id===id)||{id,nome:id,pct:0};
const somaPag=o=>(o.pagamentos||[]).reduce((a,p)=>a+p.valor,0);
const saldo=o=>Math.max(0,(o.total||0)-somaPag(o));
const descItem=it=>[it.tipo,it.cor,it.marca,it.tam?('nº '+it.tam):''].filter(Boolean).join(' · ');
function fechado(un,ym){return !!S.fech[`${un}_${ym}`]?.fechado}

function papel(){return S.usu[S.uid]?.papel||null}
function minhasUnidades(){const u=S.usu[S.uid];return u?.unidades?.length?u.unidades:(u?.unidade?[u.unidade]:[])}
function minhaUnidade(){const m=minhasUnidades();return m.includes(S.unitSel)?S.unitSel:(m[0]||null)}
// atendente sempre presa às lojas dela; gerente só quando tem lojas escolhidas (sem lojas = todas)
function lojasRestritas(){const p=papel();return p==='atendente'||(p==='gerente'&&minhasUnidades().length>0)}
const nomesLojas=ids=>ids.map(i=>S.unid[i]?.nome||i).join(', ');
const lojasDoUsu=u=>u?.unidades?.length?u.unidades:(u?.unidade?[u.unidade]:[]);
// lojas com marcação múltipla (atendente: pelo menos uma; gerente: nenhuma = todas)
function chkLojas(attr,sel,dis){const bx=Object.values(S.unid).filter(x=>x.tipo!=='central').sort((a,b)=>(a.ordem||0)-(b.ordem||0));
  return `<div class="lojas-chk">${bx.map(x=>`<label class="chk"><input type="checkbox" ${attr} value="${esc(x.id)}"${sel.includes(x.id)?' checked':''}${dis?' disabled':''}> ${esc(x.nome)}</label>`).join('')}</div>`}
function unidadesVisiveis(){const p=papel();const all=Object.values(S.unid).sort((a,b)=>(a.ordem||0)-(b.ordem||0));if(lojasRestritas()){const m=minhasUnidades();return all.filter(u=>m.includes(u.id))}return all}
function filtroUnid(){if(lojasRestritas()){const m=minhasUnidades();if(m.length===1)return m[0];return m.includes(S.unitSel)?S.unitSel:'todas'}return S.unitSel}
const boxesAtivos=()=>Object.values(S.unid).filter(u=>u.tipo!=='central'&&u.ativa!==false).sort((a,b)=>(a.ordem||0)-(b.ordem||0));
const boxesPermitidos=()=>{const b=boxesAtivos();if(!lojasRestritas())return b;const m=minhasUnidades();return b.filter(u=>m.includes(u.id))};

function podeMover(de,para,u){
  const p=papel();if(p==='dono'||p==='gerente')return true;
  if(p==='atendente'){if(u?.local)return true;return [['recebido','enviado'],['enviado','recebido'],['pronto','devolvido'],['devolvido','entregue']].some(([a,b])=>a===de&&b===para)}
  if(p==='central')return [['enviado','servico'],['servico','pronto'],['servico','enviado'],['pronto','servico']].some(([a,b])=>a===de&&b===para);
  return false}

/* ============ banco ============ */
async function w(path,data,mode='set'){
  try{const r=S.db.doc(path);if(mode==='set')await r.set(data);else if(mode==='update')await r.update(data);else if(mode==='delete')await r.delete();return true}
  catch(e){console.error(e);toast(e?.code==='invalid_argument'?'Sem permissão para salvar isso (ou dado inválido).':e?.code==='quota_exceeded'?'Limite do banco atingido: avise o administrador.':'Não foi possível salvar. Tente de novo.');return false}}
function subCol(name,key,q){
  const t=setTimeout(()=>{if(!S.ready[key]){S.slow=true;schedule()}},10000);
  (q||S.db.collection(name)).onSnapshot(s=>{const m=s.mudanca;
    // alteração de um documento: atualiza só ele (antes recopiava a coleção inteira a cada mudança)
    if(m&&S.ready[key]&&S[key]){if(m.data==null)delete S[key][m.id];else S[key][m.id]={id:m.id,...clone(m.data)}}
    else S[key]=Object.fromEntries(s.docs.map(d=>[d.id,{id:d.id,...clone(d.data())}]));
    S.dataVer=(S.dataVer||0)+1;if(!s.metadata.fromCache){S.ready[key]=true;clearTimeout(t)}schedule()},
   e=>{clearTimeout(t);S.ready[key]=true;S.dbErr=e?.code;schedule()})}
function subDoc(path,key){
  S.db.doc(path).onSnapshot(s=>{S[key]=s.exists?clone(s.data()):null;S.dataVer=(S.dataVer||0)+1;if(!s.metadata.fromCache)S.ready[key]=true;schedule()},e=>{S.ready[key]=true;schedule()})}
async function proximoNumero(un){return await window.AtelieDB.proximoNumero(un)}

/* ============ render principal ============ */
let rq=0;
function schedule(){if(rq)return;rq=requestAnimationFrame(()=>{rq=0;const a=document.activeElement;if(a&&a.matches('input,select,textarea')&&!a.matches('[type=file]')&&(a.closest('#app')||a.closest('#modal'))){S.pending=true;return}renderAll()})}
document.addEventListener('focusout',()=>{if(S.pending){S.pending=false;setTimeout(schedule,60)}});

const TELAS=[['painel','Painel'],['avisos','Avisos do dia'],['relatorios','Relatórios'],['clientes','Clientes'],['nova','Nova OS'],['ordens','Ordens'],['producao','Fluxo dos pares'],['caixa','Caixa'],['financeiro','Financeiro'],['equipe','Equipe e produção'],['notas','Notas fiscais'],['config','Configurações'],['auditoria','Auditoria'],['ajuda','Central de ajuda']];
// telas que cada perfil pode receber (respeita o que o banco deixa cada perfil gravar)
const PERM_OPC={gerente:['painel','nova','ordens','producao','caixa','clientes','relatorios','financeiro','equipe','notas'],atendente:['painel','nova','ordens','producao','caixa','clientes','relatorios','financeiro','notas'],central:['producao','painel','ordens','clientes','relatorios','financeiro','notas'],contador:['painel','ordens','clientes','relatorios','financeiro','notas']};
const PERM_PAD={gerente:['painel','nova','ordens','producao','caixa','clientes','relatorios','financeiro','equipe','notas'],atendente:['painel','nova','ordens','producao','caixa'],central:['producao','painel','ordens'],contador:['financeiro','relatorios','notas']};
const PERM_ROT={atendente:{caixa:'Caixa do dia'},central:{producao:'Produção',painel:'Prazos'}};
const PAPEIS_PERM=[['gerente','Gerente'],['atendente','Atendente'],['central','Central'],['contador','Contador']];
function permDe(p){const c=S.cfg?.permissoes?.[p];const op=PERM_OPC[p]||[];return Array.isArray(c)?c.filter(x=>op.includes(x)):(PERM_PAD[p]||[])}
function viewsDoPapel(){const p=papel();if(!p)return [];if(p==='dono')return TELAS;
  const ok=new Set(permDe(p));const pad=PERM_PAD[p]||[];const ord=[...pad,...TELAS.map(t=>t[0]).filter(k=>!pad.includes(k))];
  return [...ord.filter(k=>ok.has(k)).map(k=>[k,PERM_ROT[p]?.[k]||TELAS.find(t=>t[0]===k)[1]]),['ajuda','Central de ajuda']]}

const ICON={ajuda:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.5M12 16.8h.01"/>',relogio:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',painel:'<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/>',nova:'<path d="M12 5v14M5 12h14"/>',ordens:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
 producao:'<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01"/>',caixa:'<path d="M3 7h18v12H3zM3 11h18M7 15h3"/>',relatorios:'<path d="M5 20V10M12 20V4M19 20v-7"/>',
 financeiro:'<path d="M4 7h16v12H4zM16 13h2M4 7l3-3h10l3 3"/>',notas:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',auditoria:'<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM9 12l2 2 4-4"/>',config:'<path d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
 mais:'<path d="M5 12h.01M12 12h.01M19 12h.01"/>',equipe:'<path d="M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20a6 6 0 0 1 12 0M14 14.3A6 6 0 0 1 22 20"/>',clientes:'<path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3"/>',usu1:'<path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM4 21a8 8 0 0 1 16 0"/>',sino:'<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',avisos:'<path d="M3 10v4h3l6 4V6l-6 4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',lavar:'<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',marca:'<path d="M3 12V4h8l10 10-8 8zM7.5 8h.01"/>',loja:'<path d="M4 9l1.5-5h13L20 9M4 9h16v11H4zM9 20v-6h6v6M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/>',msg:'<path d="M4 5h16v11H8l-4 4z"/>',usu:'<path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3"/>',banco:'<path d="M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',senha:'<path d="M15 7a4 4 0 1 1-3.9 4.9L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0 1 15 7zM16 10h.01"/>',sair:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',busca:'<path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4"/>',lista:'<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',seta:'<path d="M15 6l-6 6 6 6"/>'};
const GRUPOS=[['Operação',['painel','avisos','nova','ordens','producao','caixa']],['Gestão',['relatorios','clientes','financeiro','equipe','notas']],['Sistema',['config','auditoria','ajuda']]];
function navGrupos(vs,v,extra=''){const nome=Object.fromEntries(vs);const usados=new Set();let h='';
  const item=k=>`<a href="#${k}" class="sd-i${k===v?' on':''}" title="${esc(nome[k])}"${k===v?' aria-current="page"':''}${extra}>${ico(k)}<span>${esc(nome[k])}</span></a>`;
  GRUPOS.forEach(([g,ks])=>{const its=vs.map(x=>x[0]).filter(k=>ks.includes(k));if(!its.length)return;its.forEach(k=>usados.add(k));h+=`<div class="sd-g">${g}</div>`+its.map(item).join('')});
  const resto=vs.map(x=>x[0]).filter(k=>!usados.has(k));if(resto.length)h+=resto.map(item).join('');return h}
function avatar(u,cls=''){const n=(u?.nome||u?.email||'?').trim();const ini=n.split(/\s+/).filter(Boolean).map(x=>x[0]).slice(0,2).join('').toUpperCase();
  return u?.foto?`<img class="av ${cls}" src="${esc(u.foto)}" alt="">`:`<span class="av ${cls}" aria-hidden="true">${esc(ini)}</span>`}
function navConta(){const b=(act,ic,n)=>`<button type="button" class="sd-i" data-act="${act}" title="${n}">${ico(ic)}<span>${n}</span></button>`;
  return `<div class="sd-g">Conta</div><a href="#perfil" class="sd-i${S.view==='perfil'?' on':''}" title="Meu perfil" data-act="fecharMais">${ico('usu1')}<span>Meu perfil</span></a>${b('sair','sair','Sair')}`}
function renderSide(vs,v){const s=$('#side');if(!s)return;const p=papel();const ok=!!(S.uid&&p&&!S.login&&!S.recuperar);s.hidden=!ok;document.body.classList.toggle('comside',ok);if(!ok)return;
  const eu=S.usu?.[S.uid];
  s.innerHTML=`<div class="sd-top"><img src="logo.jpg" alt="Ateliê do Tênis"><button type="button" class="sd-x" data-act="sideMini" title="Recolher ou expandir o menu" aria-label="Recolher ou expandir o menu"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON.seta}</svg></button></div>
  <div class="sd-g" style="padding-top:4px">Tema</div><div class="sd-tema">${seletorTema()}</div>
  <nav class="sd-nav">${navGrupos(vs,v)}</nav>
  <div class="sd-eu${v==='perfil'?' on':''}"><a href="#perfil" class="sd-eu-a" title="Meu perfil">${avatar(eu)}<span class="sd-eu-t"><b>${esc(eu?.nome||'')}</b><span>${esc(PAPEIS[p]||'')}${lojasRestritas()?' · '+esc(nomesLojas(minhasUnidades())):''}</span></span></a><button type="button" class="btn s sd-sair" data-act="sair" title="Sair">Sair</button></div>`}
try{if(localStorage.getItem('atelie-side')==='mini')document.body.classList.add('sidemini')}catch(e){}
const ico=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]||ICON.mais}</svg>`;
const BNAV={dono:['painel','ordens','nova','producao'],atendente:['painel','ordens','nova','caixa'],central:['producao','painel','ordens'],contador:['financeiro','relatorios','notas']};
function renderBnav(vs,v){const b=$('#bnav');if(!b)return;const p=papel();if(!S.uid||!p||S.login||S.recuperar){b.hidden=true;document.body.classList.remove('combnav');return}
  const nome=Object.fromEntries(vs);const prim=(BNAV[p]||[]).filter(k=>nome[k]);const resto=vs.filter(([k])=>!prim.includes(k));
  const emMais=resto.some(([k])=>k===v);
  b.innerHTML=prim.map(k=>`<a href="#${k}" class="${k===v?'on':''} ${k==='nova'?'bn-nova':''}" aria-label="${esc(nome[k])}"${k===v?' aria-current="page"':''}>${ico(k)}<span>${esc(k==='nova'?'Nova OS':k==='producao'&&p!=='central'?'Fluxo':nome[k])}</span></a>`).join('')+
    `<button type="button" data-act="abrirMais" class="${emMais?'on':''}" aria-label="Mais opções">${ico('mais')}<span>Mais</span></button>`;
  b.hidden=false;document.body.classList.add('combnav')}

/* ===== sino: notificações de cada pessoa (gatilhos do servidor e alertas de segurança) ===== */
const TIPOS_NOTIF={prazo:['Prazo vencido sem ficar pronto',['atendente','central','gerente','dono']],pronto:['Pronto e o cliente não foi avisado',['atendente','gerente','dono']],
  transito:['Enviado à central e não recebido',['central','gerente','dono']],desp:['Contas a pagar vencendo ou vencidas',['gerente','dono']],
  fechamento:['Fechamento da semana da equipe',['gerente','dono']],seguranca:['Alertas de segurança (desconto alto, OS retroativa, acessos)',['dono']]};
const PRAZOS_NOTIF={prontoAviso:2,prontoEscala:4,transitoH:24,transitoEscalaH:48,prazoEscala:2,fechamentoHora:16};
const prazosNotif=()=>({...PRAZOS_NOTIF,...(S.cfg?.notif||{})});
const tiposDoPapel=p=>Object.entries(TIPOS_NOTIF).filter(([,v])=>v[1].includes(p)).map(([k])=>k);
async function carregarSino(){if(!S.uid||!window.AtelieDB?.notificacoes)return;try{S.sino=await window.AtelieDB.notificacoes();S.sinoErro=false}catch(e){S.sinoErro=true;S.sino=S.sino||[]}
  atSino()}
function sinoNaoLidas(){return (S.sino||[]).filter(n=>!n.lida_em)}
function atSino(){const n=sinoNaoLidas().length;const b=$('#btNotif');if(b){let c=b.querySelector('.sn-n');if(n){if(!c){c=document.createElement('span');c.className='sn-n';b.appendChild(c)}c.textContent=n>99?'99+':n}else c?.remove();
  b.title=n?`${n} notificaç${n>1?'ões':'ão'} não lida${n>1?'s':''}`:'Notificações';b.setAttribute('aria-label',b.title)}
  if(S.sinoAberto)renderSino()}
const fdh=iso=>{const d=new Date(iso);return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})+', '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})};
function renderSino(){let el=$('#sino');if(!S.sinoAberto){el?.remove();return}
  if(!el){el=document.createElement('div');el.id='sino';el.setAttribute('role','dialog');el.setAttribute('aria-label','Notificações');document.body.appendChild(el)}
  const ab=S.sinoAba||'nao';const nl=sinoNaoLidas();const li=(S.sino||[]).filter(n=>n.lida_em);const l=ab==='nao'?nl:li;
  el.innerHTML=`<div class="sn-h"><b>Notificações</b>${nl.length?`<button class="btn s" data-act="sinoTodas">Marcar todas como lidas</button>`:''}<button class="btn s sn-x" data-act="sinoFechar" aria-label="Fechar">✕</button></div>
   <div class="sn-tabs"><button class="${ab==='nao'?'on':''}" data-act="sinoAba" data-k="nao">Não lidas (${nl.length})</button><button class="${ab==='lidas'?'on':''}" data-act="sinoAba" data-k="lidas">Lidas (${li.length})</button></div>
   <div class="sn-l">${S.sino==null?'<p class="empty">Carregando…</p>':S.sinoErro&&!l.length?'<p class="empty">Não foi possível carregar. Confira a internet.</p>':!l.length?`<p class="empty">${ab==='nao'?'Nada pendente por aqui.':'Nenhuma notificação lida.'}</p>`
    :l.map(n=>`<div class="sn-i ${n.lida_em?'':'nl'} ${n.nivel>1?'esc':''}" data-sino="${n.id}" tabindex="0"><span class="sn-d" aria-hidden="true"></span><div class="sn-c"><b>${esc(n.titulo)}</b>${n.texto?`<span>${esc(n.texto)}</span>`:''}<small>${fdh(n.criado)}${n.resolvida?' · <span class="chip ab-ok">resolvida</span>':''}${n.nivel>1?' · escalada':''}</small></div>${n.lida_em?'':`<button class="btn s" data-act="sinoLer" data-id="${n.id}" title="Marcar como lida" aria-label="Marcar como lida">✕</button>`}</div>`).join('')}</div>
   <div class="sn-f"><button class="btn s" data-act="sinoConfig">Configurar notificações</button></div>`}
function abrirSino(){S.sinoAberto=!S.sinoAberto;S.sinoAba='nao';renderSino();if(S.sinoAberto)carregarSino()}
async function lerSino(ids,todas){const ag=new Date().toISOString();(S.sino||[]).forEach(n=>{if(!n.lida_em&&(todas||ids.includes(n.id)))n.lida_em=ag});atSino();
  try{await window.AtelieDB.marcarNotif(ids,todas);if(papel()==='dono'&&(S.sino||[]).some(n=>n.tipo==='seguranca'))carregarAlertas()}catch(e){toast('Não foi possível marcar. Tente de novo.');carregarSino()}}
function abrirLinkSino(n){S.sinoAberto=false;renderSino();if(!n.link)return;if(n.link.startsWith('os:')){const id=n.link.slice(3);if(S.os?.[id])abrirOS(id);else toast('Esta OS não está disponível para você.')}else location.hash=n.link}
function iniciarSino(){carregarSino();if(window.__snTimer)return;window.__snTimer=setInterval(carregarSino,120e3);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)carregarSino()});
  try{window.AtelieDB.ouvirNotif?.(S.uid,()=>{clearTimeout(window.__snDeb);window.__snDeb=setTimeout(carregarSino,800)})}catch(e){}}
function htmlPrefsNotif(){const tp=tiposDoPapel(papel());if(!tp.length)return '';const off=new Set(S.ntPrefs||[]);
  return `<h3 style="margin-top:16px">O que chega no celular</h3><p class="note">No sino aparece tudo. Desmarque o que não quer receber como notificação no celular.</p>
   ${S.ntPrefs==null?'<p class="note">Carregando…</p>':tp.map(k=>`<label class="chk"><input type="checkbox" data-ntpref="${k}" ${off.has(k)?'':'checked'}> ${esc(TIPOS_NOTIF[k][0])}</label>`).join('')}`}
async function carregarPrefsNotif(){try{S.ntPrefs=await window.AtelieDB.prefsNotif(S.uid)}catch(e){S.ntPrefs=[]}atNotif()}
function htmlPrazosNotif(){if(papel()!=='dono')return '';const P=prazosNotif();const i=(k,t,suf,min,max)=>`<label>${t}<span class="row" style="gap:6px;align-items:center"><input type="number" inputmode="numeric" id="np_${k}" value="${P[k]}" min="${min}" max="${max}" style="width:90px"> ${suf}</span></label>`;
  return `<h3 style="margin-top:16px">Prazos dos gatilhos${Q('Quando cada aviso é criado e quando ele sobe (escala) para o gerente. Se não houver gerente cadastrado, quem recebe é o administrador. Se não houver ninguém da central, o aviso da central vai para o gerente.')}</h3>
   <div class="g2">${i('prontoAviso','Avisar o box quando o par está pronto há','dias sem aviso ao cliente',1,30)}${i('prontoEscala','Escalar para o gerente com','dias sem aviso',1,60)}
   ${i('transitoH','Avisar a central quando o par está em trânsito há','horas',2,240)}${i('transitoEscalaH','Escalar para gerente e administrador com','horas',2,480)}
   ${i('prazoEscala','Escalar prazo vencido para o gerente com','dias de atraso',1,30)}${i('fechamentoHora','Lembrar o fechamento da semana na sexta a partir das','horas',8,21)}</div>
   <div class="row" style="margin-top:12px"><button class="btn p s" data-act="salvarPrazosNotif">Salvar prazos</button></div>
   <h3 style="margin-top:16px">O que o sistema faz sozinho</h3>
   <table class="stack cm"><thead><tr><th>Quando</th><th>O quê</th><th>Para quem</th></tr></thead><tbody>
   <tr><td class="cm-t">A cada 15 min, das 7h às 22h</td><td>Confere os gatilhos e cria as notificações do sino; manda no celular as novas. O que já foi resolvido sai sozinho das não lidas.</td><td>Cada pessoa conforme a função</td></tr>
   <tr><td class="cm-t">Na hora</td><td>Alertas de segurança (desconto acima de 20%, OS retroativa, pagamento alterado, aparelho ou rede nova, entrada de madrugada, muitas exclusões, usuários).</td><td>Administradores</td></tr>
   <tr><td class="cm-t">Seg. a sáb., 7h30</td><td>Resumo do dia (atrasados, vencendo, prontos parados, trânsito, NF). Às segundas, também o resumo da semana.</td><td>Administradores</td></tr>
   <tr><td class="cm-t">Todo dia, de madrugada</td><td>Apaga notificações lidas há mais de 60 dias.</td><td>—</td></tr>
   <tr><td class="cm-t">Dia 1º de cada mês</td><td>Apaga registros de auditoria com mais de 24 meses.</td><td>—</td></tr></tbody></table>`}

/* ===== notificações push ===== */
const FN_AVISOS=()=>(window.ATELIE_CONFIG?.url||'')+'/functions/v1/avisos';
const ehIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent);
const instalado=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const suportaPush=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
function b64u8(b){const p='='.repeat((4-b.length%4)%4);const r=atob((b+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from([...r].map(c=>c.charCodeAt(0)))}
async function regSW(){if(!('serviceWorker' in navigator))return null;try{return await navigator.serviceWorker.register('sw.js')}catch(e){return null}}
function atNotif(){if(S.modal?.t==='notif')renderModal();else if(S.view==='config')renderAll()}
async function estadoPush(){S.ntAtivo=false;try{const r=await navigator.serviceWorker?.getRegistration();const sub=await r?.pushManager?.getSubscription();S.ntAtivo=!!sub&&Notification.permission==='granted'}catch(e){}atNotif()}
function htmlNotif(inline){const p=papel();
  let corpo='';
  if(ehIOS()&&!instalado())corpo=`<p class="warn">No iPhone, as notificações só funcionam com o sistema instalado na tela de início. No Safari, toque em <b>Compartilhar</b> › <b>Adicionar à Tela de Início</b>, abra o sistema pelo ícone e volte aqui.</p>`;
  else if(!suportaPush())corpo=`<p class="warn">Este navegador não aceita notificações. No computador, use Chrome, Edge ou Safari atualizado; no celular, instale o sistema na tela de início.</p>`;
  else if(typeof Notification!=='undefined'&&Notification.permission==='denied')corpo=`<p class="err">As notificações foram bloqueadas para este site. Libere nas configurações do navegador (ou do iPhone, em Ajustes › Notificações › Ateliê) e volte aqui.</p>`;
  else corpo=S.ntAtivo?`<p class="note">Ativadas neste aparelho.</p><div class="row"><button class="btn p" data-act="testePush">Enviar notificação de teste</button><button class="btn" data-act="desativarPush">Desativar neste aparelho</button></div>`
    :`<div class="row"><button class="btn p" data-act="ativarPush">Ativar notificações neste aparelho</button></div>`;
  return `${inline?'':'<h2>Notificações</h2>'}
  <p>O <b>sino</b> no topo da tela junta os avisos que pedem ação${tiposDoPapel(p).length?': '+tiposDoPapel(p).map(k=>TIPOS_NOTIF[k][0].charAt(0).toLowerCase()+TIPOS_NOTIF[k][0].slice(1)).join('; ')+'.':'.'} Se ninguém resolve, o aviso sobe para o gerente. Com as notificações ativadas neste aparelho, eles chegam também no celular ou no computador.</p>
  ${p==='dono'?'<p>Todo dia de segunda a sábado, às 7h30, chega também o resumo do dia (atrasados, que vencem hoje, prontos parados, possíveis pares perdidos no trajeto e notas fiscais pendentes); às segundas, o resumo da semana.</p>':''}
  ${corpo}${S.ntMsg?`<p class="${S.ntErro?'err':'warn'}" style="margin-top:10px">${esc(S.ntMsg)}</p>`:''}
  ${htmlPrefsNotif()}${inline?htmlPrazosNotif():''}
  <p class="note" style="margin-top:12px">Cada aparelho (celular, computador) precisa ser ativado uma vez.</p>${p==='dono'?'<p><a class="btn s" href="#avisos" data-act="fecharMais">Ver os avisos do dia</a></p>':''}`}
async function ativarPush(){S.ntErro=false;S.ntMsg='Ativando…';atNotif();
  try{const perm=await Notification.requestPermission();if(perm!=='granted')throw new Error('Permissão não concedida.');
    const reg=await regSW();if(!reg)throw new Error('Não foi possível preparar o aparelho.');await navigator.serviceWorker.ready;
    const r=await fetch(FN_AVISOS()+'?vapid=1');const {chave}=await r.json();if(!chave)throw new Error('Servidor de notificações indisponível.');
    let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u8(chave)});
    const j=sub.toJSON();const {error}=await window.AtelieDB.sb.from('push_inscricoes').upsert({usuario:S.uid,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,aparelho:aparelho(navigator.userAgent)},{onConflict:'endpoint'});if(error)throw error;
    S.ntAtivo=true;S.ntMsg='Pronto. Enviando uma notificação de teste…';atNotif();await testePush(true)}
  catch(e){S.ntErro=true;S.ntMsg=e.message||'Não foi possível ativar.';atNotif()}}
const senhaFraca=v=>v.length<8?'A senha provisória precisa ter pelo menos 8 caracteres.':v.length>72?'A senha pode ter no máximo 72 caracteres.':(!/[A-Za-zÀ-ÿ]/.test(v)||!/\d/.test(v))?'A senha provisória precisa ter letras e números.':'';
async function chamarServidor(corpo){const s=(await window.AtelieDB.sb.auth.getSession()).data.session;if(!s)throw new Error('Sessão expirada. Entre de novo.');
  let r;try{r=await fetch(FN_AVISOS(),{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+s.access_token},body:JSON.stringify(corpo)})}catch(e){throw new Error('Sem conexão com o servidor. Confira a internet.')}
  const j=await r.json().catch(()=>({}));if(!r.ok||j.erro)throw new Error(j.erro||'O servidor recusou o pedido.');return j}
async function testePush(silencioso){try{const s=(await window.AtelieDB.sb.auth.getSession()).data.session;
  const r=await fetch(FN_AVISOS(),{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+s.access_token},body:JSON.stringify({acao:'teste'})});const j=await r.json();
  if(!r.ok||!j.enviados)throw new Error(j.erro||'O servidor não conseguiu entregar a notificação.');S.ntErro=false;S.ntMsg='Notificação de teste enviada. Se não aparecer em alguns segundos, confira se o aparelho não está em modo Não Perturbe.'}
  catch(e){S.ntErro=true;S.ntMsg=e.message||'Falha no teste.'}atNotif()}
async function desativarPush(){try{const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager.getSubscription();if(sub){await window.AtelieDB.sb.from('push_inscricoes').delete().eq('endpoint',sub.endpoint);await sub.unsubscribe()}S.ntAtivo=false;S.ntErro=false;S.ntMsg='Desativadas neste aparelho.'}catch(e){S.ntErro=true;S.ntMsg='Não foi possível desativar.'}atNotif()}
function abrirAvisos(){S.modal=null;renderModal();if(location.hash!=='#avisos')location.hash='#avisos';else renderAll()}
async function carregarAvisos(){if(S.avisosCarregando)return;S.avisosCarregando=true;S.avisosErro=false;
  try{const {data,error}=await window.AtelieDB.sb.from('avisos').select('id,tipo,data,titulo,curto,conteudo,html,criado').order('criado',{ascending:false}).limit(30);if(error)throw error;S.avisosLista=data||[]}
  catch(e){S.avisosLista=[];S.avisosErro=true}
  S.avisosCarregando=false;if(S.view==='avisos')renderAll()}
function htmlAvisos(){return ''}
const DSEM_MIN=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const diaSemana=d=>d?DSEM_MIN[fromYmd(d).getDay()]:'';
const horaDe=iso=>{try{return new Date(iso).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Fortaleza'})}catch(e){return ''}};
function vAvisos(){
  const topo=`<div class="pg-top"><div><h1 style="margin:0">Avisos do dia</h1><p class="pg-sub">O resumo que chega às 7h30, de segunda a sábado, antes de as lojas abrirem: o que vence hoje, o que atrasou e o movimento do último dia aberto. Às segundas vem também o resumo da semana anterior. Em feriado com todas as lojas fechadas não há resumo do dia. Ficam guardados por 90 dias.</p></div><div class="row"><a class="btn" href="#painel">Ver a situação de agora</a><button class="btn" data-act="recarregarAvisos">Atualizar</button></div></div>`;
  const l=S.avisosLista;
  if(!l){setTimeout(carregarAvisos,0);return topo+'<div class="card"><p class="empty">Carregando os avisos…</p></div>'}
  if(!l.length)return topo+`<div class="card"><p class="empty">${S.avisosErro?'Não foi possível carregar os avisos. Tente Atualizar.':'Nenhum aviso gerado ainda. O primeiro chega às 7h30 do próximo dia útil.'}</p></div>`;
  const sel=(S.avisoSel&&l.find(a=>a.id===S.avisoSel))||l[0];
  const lista=l.map(a=>`<button type="button" class="av-it${a.id===sel.id?' on':''}" data-act="verAviso" data-id="${a.id}"><span class="av-d"><b>${br(a.data)}</b><span>${diaSemana(a.data)}</span></span><span class="av-tag ${a.tipo==='semanal'?'sem':''}">${a.tipo==='semanal'?'Semana':'Dia'}</span><span class="av-c">${esc(a.curto||a.titulo||'')}</span></button>`).join('');
  return topo+`<div class="av-wrap"><aside class="av-lista card" aria-label="Avisos anteriores"><p class="cfg-cap" style="margin:0 0 8px">Anteriores</p>${lista}</aside><section class="av-det">${detalheAviso(sel)}</section></div>`}
function detalheAviso(a){const c=a.conteudo;
  const cab=`<div class="card av-cab"><div><p class="cfg-cap" style="margin:0">${a.tipo==='semanal'?'Resumo da semana':'Resumo do dia'}</p><h2 style="margin:4px 0 2px">${a.tipo==='semanal'&&c?.periodo?`Semana de ${br(c.periodo.ini)} a ${br(c.periodo.fim)}`:`${diaSemana(a.data).replace(/^./,x=>x.toUpperCase())}, ${br(a.data)}`}</h2><p class="note" style="margin:0">Gerado às ${horaDe(a.criado)}</p></div></div>`;
  if(!c)return cab+`<div class="card aviso-html">${a.html||esc(a.titulo||'')}</div>`;
  return cab+(a.tipo==='semanal'?avSemanal(c):avDiario(c))}
const kp=(cls,n,v,sub)=>`<div class="kpi ${cls}"><span>${n}</span><b>${v}</b>${sub?`<span class="sub">${sub}</span>`:''}</div>`;
function avDiario(c){const t=c.totais||{};const nf=c.nf||{};const o=c.ontem||{};
  const tudoOk=!(t.atrasados||t.hoje||t.parados||t.transito||nf.pendentes);
  let h=`<p class="${tudoOk?'okbox':'warn'}" style="margin:0 0 14px">${esc(c.curto||'')}</p>`;
  h+=`<div class="kgrid" style="margin-top:0">${kp('red','Atrasados',t.atrasados||0)}${kp('o','Vencem hoje',t.hoje||0)}${kp('n','Próximo dia útil',t.amanha||0)}${kp('g','Prontos parados',t.parados||0,t.semAviso?`${t.semAviso} sem aviso ao cliente`:'há 3 dias ou mais')}${kp('b','Em trânsito +24h',t.transito||0,'conferir com a central')}${kp('y','NF pendentes',nf.pendentes||0,nf.maisAntiga?`mais antiga: ${esc(nf.maisAntiga.num)} · ${nf.maisAntiga.dias}d`:'')}</div>`;
  const pb=c.porBox||[];
  h+=`<div class="g2">`;
  h+=`<div class="card"><h3>Por unidade</h3>${pb.length?pb.map(b=>`<div class="av-box"><b>${esc(b.box)}</b><ul>${(b.itens||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`).join(''):'<p class="empty" style="padding:6px 0">Nenhuma pendência nas unidades.</p>'}</div>`;
  h+=`<div class="card"><h3>${o.data&&c.data&&diasEntre(o.data,c.data)>1?'Último dia aberto':'Ontem'}${o.data?` <span class="note">${diaSemana(o.data)}, ${br(o.data)}</span>`:''}</h3><div class="mini"><div><span>Recebido</span><b>${brl(o.recebido)}</b></div><div><span>OS abertas</span><b>${o.osAbertas||0}</b></div><div><span>Pares entregues</span><b>${o.paresEntregues||0}</b></div><div><span>A receber em OS abertas</span><b>${brl(c.aReceber)}</b></div></div></div>`;
  h+=`</div>`;
  if((nf.lista||[]).length)h+=`<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Notas fiscais pendentes</h3><a class="btn s" href="#notas">Abrir notas fiscais</a></div><table class="stack" style="margin-top:8px"><thead><tr><th>OS</th><th>Unidade</th><th class="num">Dias desde a entrada</th></tr></thead><tbody>${nf.lista.map(x=>`<tr><td data-l="OS"><b>${esc(x.num)}</b></td><td data-l="Unidade">${esc(S.unid[x.un]?.nome||x.un||'—')}</td><td data-l="Dias" class="num">${x.dias}</td></tr>`).join('')}</tbody></table></div>`;
  return h}
function avSemanal(c){const t=c.total||{};const bx=c.boxes||[];const ws=c.estaSemana||[];
  let h=`<p class="warn" style="margin:0 0 14px">${esc(c.curto||'')}</p>`;
  h+=`<div class="kgrid" style="margin-top:0">${kp('y','Recebido',brl(t.rec))}${kp('n','OS abertas',t.os||0)}${kp('','Pares recebidos',t.pares||0)}${kp('g','Pares entregues',t.ent||0)}${kp('red','Cancelamentos',t.canc||0)}${kp('o','Despesas',brl(c.despesas),c.descontos?.qtd?`descontos ${brl(c.descontos.valor)} em ${c.descontos.qtd} OS`:'')}</div>`;
  h+=`<div class="card"><h3>Por unidade</h3><table class="stack cm"><thead><tr><th>Unidade</th><th class="num">Recebido</th><th class="num">OS</th><th class="num">Pares</th><th class="num">Entregues</th><th class="num">Ticket médio</th><th class="num">No prazo</th></tr></thead><tbody>${bx.map(b=>`<tr><td data-l="Unidade"><b>${esc(b.nome)}</b></td><td data-l="Recebido" class="num">${brl(b.rec)}</td><td data-l="OS" class="num">${b.os}</td><td data-l="Pares" class="num">${b.pares}</td><td data-l="Entregues" class="num">${b.ent}</td><td data-l="Ticket médio" class="num">${b.ticket?brl(b.ticket):'—'}</td><td data-l="No prazo" class="num">${b.pctPrazo==null?'—':b.pctPrazo+'%'}</td></tr>`).join('')}</tbody></table></div>`;
  if(ws.length)h+=`<div class="card"><h3>Esta semana</h3><div class="av-sem">${ws.map(d=>`<div class="av-dia${d.data===hoje()?' hj':''}"><span>${esc(d.dia||diaSemana(d.data))}</span><b>${br(d.data).slice(0,5)}</b><em>${d.entregas} entrega(s)</em>${(d.fechadas||[]).length?`<small>Fechado: ${esc(d.fechadas.join(', '))}</small>`:''}</div>`).join('')}</div></div>`;
  return h}
/* ===== Meu perfil ===== */
function vPerfil(){const eu=S.usu?.[S.uid]||{};const p=papel();const em=S.email||eu.email||'';const msg=S.snMsg&&!S.modal?`<p class="${S.snErro?'err':'okbox'}">${esc(S.snMsg)}</p>`:'';
  const olho=id=>`<button type="button" class="lg-olho" data-act="verSenha" data-id="${id}" aria-label="Mostrar senha"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button>`;
  return `<div><h1 style="margin:0">Meu perfil</h1><p class="pg-sub">Sua foto, seu nome na tela e sua senha de acesso.</p></div>
  <div class="pf-grid">
   <div class="card"><h3>Foto e nome</h3>
    <div class="pf-foto">${avatar(eu,'xl')}<div class="pf-fbt"><label class="btn">Trocar foto<input type="file" id="pfFoto" accept="image/*" hidden></label>${eu.foto?'<button type="button" class="btn" data-act="pfTirarFoto">Remover foto</button>':''}</div></div>
    <form id="pfForm"><label style="margin-top:16px"><span>Nome de exibição${REQ}</span><input id="pfNome" value="${esc(eu.nome||'')}" maxlength="80" autocomplete="name" required></label><p class="note" style="margin:4px 0 0">É o nome que aparece no menu, na auditoria e nas OS que você registra.</p>
    <p class="cfg-cap" style="margin:16px 0 4px">E-mail de acesso</p><p style="margin:0">${esc(em)} · ${esc(PAPEIS[p]||'')}${lojasRestritas()?' · '+esc(nomesLojas(minhasUnidades())):''}</p><p class="note" style="margin:4px 0 0">O e-mail, a função e a unidade são alterados por um administrador em Configurações › Usuários.</p>
    ${S.pfMsg?`<p class="${S.pfErro?'err':'okbox'}" style="margin-top:12px">${esc(S.pfMsg)}</p>`:''}
    <p style="margin:16px 0 0"><button class="btn p" type="submit">Salvar</button></p></form></div>
   <div class="card"><h3>Senha de acesso</h3>${msg}<form id="snForm">
    <label><span>Senha atual${REQ}</span><span class="lg-pw">${'<input id="snAtual" type="password" autocomplete="current-password" required>'}${olho('snAtual')}</span></label>
    <label style="margin-top:12px"><span>Senha nova${REQ}</span><span class="lg-pw"><input id="snNova" type="password" autocomplete="new-password" minlength="8" required>${olho('snNova')}</span></label>
    <label style="margin-top:12px"><span>Repita a senha nova${REQ}</span><span class="lg-pw"><input id="snNova2" type="password" autocomplete="new-password" minlength="8" required>${olho('snNova2')}</span></label>
    <p class="note" style="margin:8px 0 0">Pelo menos 8 caracteres, com letras e números. A senha atual é pedida para confirmar que é você.</p>
    <p style="margin:16px 0 0"><button class="btn p" type="submit">Alterar senha</button></p></form>
    <p class="note" style="margin-top:12px">Esqueceu a senha atual? Clique em Sair e use "Esqueci minha senha" na tela de entrada.</p></div>
  </div>`}
async function salvarNome(){const n=($('#pfNome')?.value||'').trim();S.pfErro=false;
  try{const {error}=await window.AtelieDB.sb.rpc('alterar_meu_nome',{novo:n});if(error)throw error;if(S.usu?.[S.uid])S.usu[S.uid].nome=n;S.pfMsg='Nome salvo.'}
  catch(e){S.pfErro=true;S.pfMsg=/entre 2 e 80/.test(e.message||'')?'O nome precisa ter entre 2 e 80 letras.':msgErro(e)}renderAll()}
function reduzFoto(file){return new Promise((ok,ko)=>{const r=new FileReader();r.onerror=()=>ko(new Error('Não foi possível ler a imagem.'));r.onload=()=>{const im=new Image();im.onerror=()=>ko(new Error('Arquivo não é uma imagem válida.'));im.onload=()=>{const L=256;const s=Math.min(im.width,im.height);const cv=document.createElement('canvas');cv.width=cv.height=L;const cx=cv.getContext('2d');cx.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,L,L);let q=.85,d=cv.toDataURL('image/jpeg',q);while(d.length>85000&&q>.4){q-=.1;d=cv.toDataURL('image/jpeg',q)}ok(d)};im.src=r.result};r.readAsDataURL(file)})}
async function salvarFoto(d){S.pfErro=false;try{const {error}=await window.AtelieDB.sb.rpc('alterar_minha_foto',{img:d||''});if(error)throw error;if(S.usu?.[S.uid])S.usu[S.uid].foto=d||'';S.pfMsg=d?'Foto atualizada.':'Foto removida.'}catch(e){S.pfErro=true;S.pfMsg=e.message==='Foto inválida.'?'Não foi possível usar essa imagem.':msgErro(e)}renderAll()}
document.addEventListener('submit',e=>{if(e.target.id==='pfForm'){e.preventDefault();salvarNome()}if(e.target.id==='cliForm'){e.preventDefault();if(S.modal?.t==='cli')salvarCli(S.modal.tel)}});
document.addEventListener('change',async e=>{if(e.target.id==='pfFoto'&&e.target.files?.[0]){try{salvarFoto(await reduzFoto(e.target.files[0]))}catch(er){S.pfErro=true;S.pfMsg=er.message;renderAll()}}});
function htmlMais(){const vs=viewsDoPapel();const p=papel();const eu=S.usu?.[S.uid];
  return `<h2>Menu</h2><a href="#perfil" class="mais-eu" data-act="fecharMais">${avatar(eu)}<span><b>${esc(eu?.nome||'')}</b><span class="note">${esc(PAPEIS[p]||'')}${lojasRestritas()?' · '+esc(nomesLojas(minhasUnidades())):''} · ver meu perfil</span></span></a>
  <div class="mais-lista"><div class="sd-g">Tema</div><div class="sd-tema" style="padding:0">${seletorTema()}</div>${navGrupos(vs,S.view,' data-act="fecharMais"')}${navConta()}</div>`}
function ajustaKpis(){const cel=innerWidth<=700;document.querySelectorAll('main .kpi b').forEach(b=>{let f=cel?24:28;b.style.setProperty('font-size',f+'px','important');while(f>15&&b.scrollWidth>b.clientWidth+1){f--;b.style.setProperty('font-size',f+'px','important')}})}
addEventListener('resize',()=>{clearTimeout(ajustaKpis.t);ajustaKpis.t=setTimeout(ajustaKpis,120)});
function renderAll(){document.body.classList.remove('carregando');setTimeout(checaSenha,0);requestAnimationFrame(ajustaKpis);setTimeout(ajustaKpis,400);document.body.dataset.papel=papel()||'';
  const p=papel();
  // cabeçalho
  const sel=$('#unitSel');
  if(lojasRestritas()&&minhasUnidades().length<=1){const u=S.unid[minhasUnidades()[0]];sel.innerHTML=`<option>${esc(u?.nome||'Sem unidade')}</option>`;sel.disabled=true}
  else{sel.disabled=false;const us=unidadesVisiveis();const estreito=innerWidth<=700;$('#busca').placeholder=estreito?'Buscar OS, lacre, cliente':'Buscar lacre, OS ou cliente';sel.innerHTML=`<option value="todas">${lojasRestritas()?(estreito?'Minhas':'Minhas lojas'):(estreito?'Todas':'Todas as unidades')}</option>`+us.map(u=>`<option value="${esc(u.id)}"${S.unitSel===u.id?' selected':''}>${esc(u.nome)}${u.ativa===false?' (inativa)':''}</option>`).join('');if(filtroUnid()==='todas')sel.value='todas'}
  $('#who').textContent=S.login||!S.uid?'':(p?PAPEIS[p]:'Sem acesso');$('#who').hidden=!S.uid;$('#sair').hidden=!S.uid;$('#minhaConta').hidden=!S.uid;$('#btNotif').hidden=!S.uid||!papel()||S.login||S.recuperar;$('#btAjuda').hidden=!S.uid||!p||S.login||S.recuperar;$('#unitSel').hidden=!S.uid||!p;$('#tabs').hidden=!S.uid;$('#busca').hidden=!p||p==='contador';
  const vs=viewsDoPapel();
  const hs=(location.hash||'').slice(1).split('/');let v=hs[0];if(v==='sino'){S.sinoAberto=true;setTimeout(()=>{renderSino();carregarSino()},0);v='';history.replaceState(null,'',location.pathname+location.search)}S.ajArt=v==='ajuda'?decodeURIComponent(hs.slice(1).join('/')):'';if(!vs.some(x=>x[0]===v)&&!(v==='perfil'&&p))v=vs[0]?.[0]||null;S.view=v;
  $('#tabsIn').innerHTML=vs.map(([k,n])=>`<a href="#${k}" class="${k===v?'on':''}">${n}</a>`).join('');ajustaAbas();renderBnav(vs,v);renderSide(vs,v);
  const app=$('#app');
  if(S.semConfig){app.innerHTML=`<div class="card"><h2>Configuração pendente</h2><p>Preencha o arquivo <b>config.js</b> com a URL do projeto Supabase e a chave pública (anon). Veja o LEIA-ME.</p></div>`;return}
  document.body.classList.toggle('tela-login',!!(S.login||S.recuperar));
  if(S.login||S.recuperar){app.innerHTML=vLogin();return}
  if(!S.db){app.innerHTML='<p class="empty boot">Carregando…</p>';return}
  if(false){app.innerHTML=`<div class="card"><h2>Banco de dados indisponível</h2><p>Abra este sistema logado no Claude. Se já estiver logado, recarregue a página.</p></div>`;return}
  if(!S.ready.unid||!S.ready.cfg||!S.ready.usu){app.innerHTML=`<p class="empty${S.slow?'':' boot'}">${S.slow?'O banco está demorando para responder. Os dados aparecem assim que ele voltar.':'Carregando dados…'}</p>`;return}
  if(!p){app.innerHTML=semAcesso();return}
  if(S.abrirAvisosAoCarregar){S.abrirAvisosAoCarregar=false;if(p==='dono')setTimeout(abrirAvisos,0)}
  if(v==='nova'&&S.nfRendered&&S.nf){renderModal();return}
  S.nfRendered=false;
  if(v==='ajuda'){const k=p+'|'+S.ajArt;if(S.ajRendered===k&&$('.aj')){renderModal();return}S.ajRendered=k}else S.ajRendered=null;
  app.innerHTML=({ajuda:vAjuda,perfil:vPerfil,clientes:vClientes,avisos:vAvisos,painel:vPainel,relatorios:vRelatorios,nova:vNova,ordens:vOrdens,producao:vProducao,caixa:vCaixa,financeiro:vFinanceiro,equipe:vEquipe,notas:vNotas,config:vConfig,auditoria:vAuditoria}[v]||(()=>''))();
  if(v==='nova')S.nfRendered=true;
  if(v==='ajuda')ajLigar();
  
  renderModal()}

function semAcesso(){return `<div class="card"><h2>Seu acesso ainda não foi liberado</h2><p>Peça ao responsável pelo Ateliê para cadastrar você em <b>Configurações › Usuários</b>, com a sua função e unidade.</p>${S.uid?'':'<p class="note">Não foi possível identificar seu usuário. Confirme que está logado no Claude.</p>'}</div>`}

/* ============ CENTRAL DE AJUDA ============
   Conteúdo em ajuda_conteudo.js (AJ_CATEGORIAS, AJ_ARTIGOS, AJ_TAREFAS) e pontos do passo a passo
   em ajuda_pontos.js (AJ_PONTOS), gerados pelo capturador com o cenário de demonstração.
   O "?" do topo abre a janela de busca; a página fica em #ajuda e cada artigo em #ajuda/slug. */
// o conteúdo da ajuda (≈70 KB) só é baixado quando alguém abre a ajuda
let AJ_CARGA=null;
function carregarAjuda(){if(window.AJ_ARTIGOS&&window.AJ_PONTOS)return Promise.resolve();if(AJ_CARGA)return AJ_CARGA;
  const v=(document.querySelector('script[src*="app.js"]')?.src.split('?v=')[1])||'';
  const um=f=>new Promise((ok,erro)=>{const el=document.createElement('script');el.src=f+(v?'?v='+v:'');el.onload=ok;el.onerror=erro;document.body.appendChild(el)});
  AJ_CARGA=Promise.all([window.AJ_ARTIGOS?0:um('ajuda_conteudo.js'),window.AJ_PONTOS?0:um('ajuda_pontos.js')]).then(()=>{AJ_IND=null;S.ajRendered=null;if(S.view==='ajuda')renderAll()}).catch(()=>{AJ_CARGA=null;toast('Não foi possível carregar a ajuda. Confira a internet.')});
  return AJ_CARGA}
const AJ_SEMAC=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const AJ_VAZIAS=new Set(('a o e de do da dos das em no na nos nas um uma uns umas para pra por que se me te eu voce como faco fazer faz '
 +'quero queria preciso posso consigo onde quando qual quais meu minha seu sua com ao aos as os ou mais isso esse essa este esta '
 +'sistema tela aqui la ja nao sim ter tem ser foi vai ir').split(' '));
const ajRaiz=p=>p.length>5?p.slice(0,5):p;
const ajPalavras=t=>AJ_SEMAC(t).replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(p=>p.length>1&&!AJ_VAZIAS.has(p)).map(ajRaiz);
const ajPode=x=>{const p=papel();if(!x)return false;if(x.admin&&p!=='dono')return false;return !x.papeis||x.papeis.includes(p)||p==='dono'};
const ajCats=()=>(window.AJ_CATEGORIAS||[]).filter(c=>(!c.admin||papel()==='dono')&&ajArts().some(a=>a.categoria===c.id));
const ajArts=()=>(window.AJ_ARTIGOS||[]).filter(ajPode);
const ajArt=slug=>ajArts().find(a=>a.slug===slug);
const ajTarefas=()=>(window.AJ_TAREFAS||[]).filter(x=>ajPode(x)&&ajArt(x.slug));
const ajCatNome=id=>(window.AJ_CATEGORIAS||[]).find(c=>c.id===id)?.titulo||'';
const ajPlano=c=>String(c||'').replace(/:::passos[^\n]*\n[\s\S]*?\n:::/g,' ').replace(/!\[[^\]]*\]\([^)]*\)/g,' ').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/[#>*`|]/g,' ').replace(/\s+/g,' ').trim();
let AJ_IND=null,AJ_IND_P=null;
function ajIndice(){const p=papel();if(AJ_IND&&AJ_IND_P===p)return AJ_IND;AJ_IND_P=p;const ts=ajTarefas();
  AJ_IND=ajArts().map(a=>({a,tar:new Set(ts.filter(x=>x.slug===a.slug).flatMap(x=>ajPalavras(x.quero))),tit:new Set(ajPalavras(a.titulo)),tags:new Set(ajPalavras((a.tags||[]).join(' ')+' '+(a.resumo||''))),corpo:new Set(ajPalavras(ajPlano(a.corpo)))}));return AJ_IND}
function ajTrecho(a,palavra){const pl=ajPlano(a.corpo);const i=palavra?AJ_SEMAC(pl).indexOf(palavra):-1;if(i<0)return a.resumo||pl.slice(0,110)+'…';return (i>40?'…':'')+pl.slice(Math.max(0,i-40),i+110)+'…'}
function ajBuscar(t){const ps=[...new Set(ajPalavras(t))];if(!ps.length)return[];const bruto=AJ_SEMAC(t).trim().split(/\s+/).find(p=>!AJ_VAZIAS.has(p))||'';
  return ajIndice().map(i=>{let peso=0,fortes=0,ach=0;for(const p of ps){if(i.tar.has(p)){peso+=12;fortes++;ach++}else if(i.tit.has(p)){peso+=10;fortes++;ach++}else if(i.tags.has(p)){peso+=6;fortes++;ach++}else if(i.corpo.has(p)){peso+=2;ach++}}
    if(!ach||(!fortes&&ach<ps.length))return null;peso+=Math.round(ach/ps.length*10);return {a:i.a,peso,trecho:ajTrecho(i.a,bruto)}}).filter(Boolean).sort((x,y)=>y.peso-x.peso)}
function ajDestacar(texto,busca){const rz=[...new Set(ajPalavras(busca))].filter(r=>r.length>=3);let h=esc(texto);if(!rz.length)return h;const pl=AJ_SEMAC(h);const m=[];
  for(const r of rz){let i=pl.indexOf(r);while(i>=0){m.push([i,i+r.length]);i=pl.indexOf(r,i+r.length)}}if(!m.length)return h;m.sort((a,b)=>a[0]-b[0]);let o='',pos=0;for(let [a,b] of m){if(a<pos)continue;while(b<h.length&&/[a-zà-ÿ]/i.test(h[b]))b++;o+=h.slice(pos,a)+'<mark>'+h.slice(a,b)+'</mark>';pos=b}return o+h.slice(pos)}
const ajLink=s=>'#ajuda/'+encodeURIComponent(s);
/* ---- janela de busca (o "?") ---- */
let AJB=null,ajbSel=0,ajbLista=[];
function ajbItens(){const alvo=AJB.querySelector('.ajb-lista');const q=AJB.querySelector('input').value.trim();let h='';
  if(!q){const tela=ajArts().filter(a=>(a.telas||[]).includes(S.view)).slice(0,4);const vis=new Set(tela.map(a=>a.slug));
    const mais=[];ajTarefas().forEach(x=>{if(!vis.has(x.slug)&&mais.length<6){vis.add(x.slug);mais.push({...ajArt(x.slug),tituloTarefa:x.quero})}});
    ajbLista=[...tela,...mais];let n=0;const it=a=>`<a class="ajb-item${n===ajbSel?' on':''}" data-n="${n++}" href="${ajLink(a.slug)}"><b>${esc(a.tituloTarefa||a.titulo)}</b><span class="ajb-onde">${ico('notas')}${esc(ajCatNome(a.categoria))}</span></a>`;
    if(tela.length)h+=`<div class="ajb-rot">Sobre esta tela</div>`+tela.map(it).join('');h+=`<div class="ajb-rot">Mais procurados</div>`+mais.map(it).join('')}
  else{ajbLista=ajBuscar(q).slice(0,8).map(r=>({...r.a,trecho:r.trecho}));
    h=ajbLista.length?`<div class="ajb-rot">Artigos</div>`+ajbLista.map((a,n)=>`<a class="ajb-item${n===ajbSel?' on':''}" data-n="${n}" href="${ajLink(a.slug)}"><b>${ajDestacar(a.titulo,q)}</b><span class="ajb-onde">${ico('notas')}${esc(ajCatNome(a.categoria))}</span><span class="ajb-trecho">${ajDestacar(a.trecho||a.resumo||'',q)}</span></a>`).join('')
      :`<div class="ajb-vazio">Não achei nada para “${esc(q)}”.<br>Diga de outro jeito o que você quer fazer: “abrir OS”, “avisar cliente”, “receber pagamento”, “imprimir etiqueta”.</div>`}
  alvo.innerHTML=h;alvo.querySelectorAll('[data-n]').forEach(el=>el.addEventListener('mouseenter',()=>{ajbSel=+el.dataset.n;ajbMarcar()}))}
function ajbMarcar(){AJB.querySelectorAll('[data-n]').forEach(el=>el.classList.toggle('on',+el.dataset.n===ajbSel));AJB.querySelector(`[data-n="${ajbSel}"]`)?.scrollIntoView({block:'nearest'})}
function ajbFechar(){if(AJB){AJB.remove();AJB=null;document.removeEventListener('keydown',ajbTeclas,true)}}
function ajbTeclas(e){if(!AJB)return;if(e.key==='Escape'){e.preventDefault();ajbFechar();return}
  if(e.key==='ArrowDown'){e.preventDefault();ajbSel=Math.min(ajbSel+1,ajbLista.length-1);ajbMarcar();return}
  if(e.key==='ArrowUp'){e.preventDefault();ajbSel=Math.max(ajbSel-1,0);ajbMarcar();return}
  if(e.key==='Enter'&&ajbLista[ajbSel]){e.preventDefault();const s=ajbLista[ajbSel].slug;ajbFechar();location.hash=ajLink(s)}}
function abrirAjuda(inicial=''){if(!S.uid||!papel())return;if(!window.AJ_ARTIGOS){carregarAjuda().then(()=>{if(window.AJ_ARTIGOS)abrirAjuda(inicial)});return}ajbFechar();ajbSel=0;AJB=document.createElement('div');AJB.className='ajb-fundo';
  AJB.innerHTML=`<div class="ajb" role="dialog" aria-modal="true" aria-label="Central de ajuda"><div class="ajb-topo"><div class="ajb-perg">Em que podemos ajudar?</div><div class="ajb-campo">${ico('busca')}<input placeholder="O que você quer fazer? Ex.: avisar o cliente" autocomplete="off" aria-label="Buscar na ajuda" value="${esc(inicial)}"><button type="button" class="ajb-esc" title="Fechar">Esc</button></div></div>
   <div class="ajb-lista"></div><div class="ajb-pe"><span>↑ ↓ para escolher · Enter para abrir</span><a href="#ajuda/todos" data-ajb-todos>Ver todos os artigos →</a></div></div>`;
  document.body.appendChild(AJB);AJB.addEventListener('mousedown',e=>{if(e.target===AJB)ajbFechar()});AJB.querySelector('.ajb-esc').addEventListener('click',ajbFechar);
  AJB.addEventListener('click',e=>{if(e.target.closest('a'))setTimeout(ajbFechar,0)});
  const c=AJB.querySelector('input');let t=null;c.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(()=>{ajbSel=0;ajbItens()},120)});
  document.addEventListener('keydown',ajbTeclas,true);ajbItens();c.focus()}

/* ---- busca dentro da página da ajuda (sem janela) ---- */
let ajqSel=0,ajqLista=[];
function ajqDesenhar(){const el=$('#ajRes'),c=$('#ajQ');if(!el||!c)return;const q=c.value.trim();let h='';
  if(!q){const vis=new Set();ajqLista=ajTarefas().filter(x=>!vis.has(x.slug)&&vis.add(x.slug)).slice(0,6).map(x=>({...ajArt(x.slug),tituloTarefa:x.quero}));
    h=`<div class="ajb-rot">Mais procurados</div>`+ajqLista.map((a,n)=>`<a class="ajb-item${n===ajqSel?' on':''}" data-n="${n}" href="${ajLink(a.slug)}"><b>${esc(a.tituloTarefa)}</b><span class="ajb-onde">${esc(ajCatNome(a.categoria))}</span></a>`).join('')}
  else{ajqLista=ajBuscar(q).slice(0,8).map(r=>({...r.a,trecho:r.trecho}));
    h=ajqLista.length?ajqLista.map((a,n)=>`<a class="ajb-item${n===ajqSel?' on':''}" data-n="${n}" href="${ajLink(a.slug)}"><b>${ajDestacar(a.titulo,q)}</b><span class="ajb-onde">${esc(ajCatNome(a.categoria))}</span><span class="ajb-trecho">${ajDestacar(a.trecho||a.resumo||'',q)}</span></a>`).join('')
      :`<div class="ajb-vazio">Não achei nada para “${esc(q)}”. Tente de outro jeito: “abrir OS”, “avisar cliente”, “receber pagamento”.</div>`}
  el.innerHTML=h;el.hidden=false}
function ajqMarcar(){$('#ajRes')?.querySelectorAll('[data-n]').forEach(e=>e.classList.toggle('on',+e.dataset.n===ajqSel));$(`#ajRes [data-n="${ajqSel}"]`)?.scrollIntoView({block:'nearest'})}
let ajqT=null;
document.addEventListener('input',e=>{if(e.target.dataset?.un&&e.target.tagName==='INPUT'){S.usuNovo=S.usuNovo||{};S.usuNovo[e.target.dataset.un]=e.target.value}if(e.target.id==='ajQ'){clearTimeout(ajqT);ajqT=setTimeout(()=>{ajqSel=0;ajqDesenhar()},100)}});
document.addEventListener('focusin',e=>{if(e.target.id==='ajQ'){ajqSel=0;ajqDesenhar()}});
document.addEventListener('focusout',e=>{if(e.target.id==='ajQ')setTimeout(()=>{const r=$('#ajRes');if(r&&!r.contains(document.activeElement))r.hidden=true},180)});
document.addEventListener('mouseover',e=>{const it=e.target.closest?.('#ajRes [data-n]');if(it){ajqSel=+it.dataset.n;ajqMarcar()}});
document.addEventListener('click',e=>{if(e.target.closest?.('#ajRes a')){const r=$('#ajRes');if(r)r.hidden=true;const c=$('#ajQ');if(c)c.value=''}});
document.addEventListener('keydown',e=>{if(e.target.id!=='ajQ')return;
  if(e.key==='ArrowDown'){e.preventDefault();ajqSel=Math.min(ajqSel+1,ajqLista.length-1);ajqMarcar()}
  else if(e.key==='ArrowUp'){e.preventDefault();ajqSel=Math.max(ajqSel-1,0);ajqMarcar()}
  else if(e.key==='Enter'&&ajqLista[ajqSel]){e.preventDefault();const sl=ajqLista[ajqSel].slug;e.target.value='';$('#ajRes').hidden=true;e.target.blur();location.hash=ajLink(sl)}
  else if(e.key==='Escape'){e.stopPropagation();$('#ajRes').hidden=true;e.target.blur()}});
/* ---- texto do artigo (marcação simples) ---- */
function ajInline(t){return esc(t).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/`([^`]+)`/g,'<code>$1</code>')
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(m,txt,href)=>{const h=href.startsWith('#')?href:ajLink(href);return `<a href="${esc(h)}">${txt}</a>`})}
let AJ_SEQ=0;
function ajSeqHTML(tit,linhas){const ps=linhas.map(l=>{const m=l.replace(/^\s*\d+\.\s*/,'').split('|').map(x=>x.trim());const pt=(window.AJ_PONTOS||{})[m[1]];return {img:'ajuda/'+m[0],x:pt?.x??null,y:pt?.y??null,texto:m.slice(2).join('|')}});
  const id='ajs'+(++AJ_SEQ);
  return `<div class="aj-seq" id="${id}" data-seq="${esc(JSON.stringify(ps))}"><div class="aj-seq-topo"><b>${esc(tit)}</b><span class="aj-seq-conta"></span><span style="flex:1"></span>
   <button type="button" class="aj-seq-btn" data-sq="ant" title="Passo anterior" aria-label="Passo anterior">‹</button><button type="button" class="aj-seq-btn aj-seq-play" data-sq="play" title="Reproduzir" aria-label="Reproduzir ou pausar">▶</button><button type="button" class="aj-seq-btn" data-sq="prox" title="Próximo passo" aria-label="Próximo passo">›</button><button type="button" class="aj-seq-btn" data-sq="zoom" title="Tela cheia" aria-label="Tela cheia">⤢</button></div>
   <div class="aj-seq-tela"><div class="aj-seq-in"><img src="${esc(ps[0].img)}" alt="${esc(tit)}" loading="lazy"><span class="aj-seq-alvo"></span><svg class="aj-seq-cursor" width="22" height="22" viewBox="0 0 24 24"><path d="M4 2l15 9.5-6.6 1.4L16 21l-3 1.4-3.6-8.1L4 19z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg></div></div>
   <div class="aj-seq-legenda"></div><div class="aj-seq-pontos"></div></div>`}
function ajMd(src){AJ_SEQ=0;const L=String(src||'').replace(/\r/g,'').split('\n');let h='',i=0;const toc=[];const slugT=t=>'s-'+AJ_SEMAC(t).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  while(i<L.length){let l=L[i];
    if(!l.trim()){i++;continue}
    if(l.startsWith(':::passos')){const tit=l.slice(9).trim();const ls=[];i++;while(i<L.length&&L[i].trim()!==':::'){if(L[i].trim())ls.push(L[i]);i++}i++;if(ls.length)h+=ajSeqHTML(tit,ls);continue}
    if(l.startsWith('## ')){const t=l.slice(3).trim();const id=slugT(t);toc.push([id,t]);h+=`<h2 id="${id}">${ajInline(t)}</h2>`;i++;continue}
    if(l.startsWith('### ')){h+=`<h3>${ajInline(l.slice(4).trim())}</h3>`;i++;continue}
    if(l.startsWith('>')){const ps=[];while(i<L.length&&L[i].startsWith('>')){ps.push(L[i].replace(/^>\s?/,''));i++}const adm=/^\*\*(Administrador|Só administrador)/.test(ps[0]);h+=`<div class="aj-aviso${adm?' adm':''}">${ajInline(ps.join(' '))}</div>`;continue}
    if(/^!\[/.test(l)){const m=l.match(/^!\[([^\]]*)\]\(([^)]+)\)/);if(m)h+=`<a class="aj-zoom" href="ajuda/${esc(m[2])}" target="_blank" rel="noopener"><img src="ajuda/${esc(m[2])}" alt="${esc(m[1])}" loading="lazy"><span>${esc(m[1])} · clique para ampliar</span></a>`;i++;continue}
    if(l.startsWith('|')){const rows=[];while(i<L.length&&L[i].startsWith('|')){rows.push(L[i]);i++}const cel=r=>r.replace(/^\||\|$/g,'').split('|').map(c=>c.trim());const cab=cel(rows[0]);const corpo=rows.slice(rows[1]&&/^\|[\s:-]+\|/.test(rows[1])?2:1);
      h+=`<div class="aj-tab"><table><thead><tr>${cab.map(c=>`<th>${ajInline(c)}</th>`).join('')}</tr></thead><tbody>${corpo.map(r=>`<tr>${cel(r).map(c=>`<td>${ajInline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;continue}
    if(/^\s*-\s/.test(l)){const it=[];while(i<L.length&&/^\s*-\s/.test(L[i])){it.push(L[i].replace(/^\s*-\s/,''));i++}h+=`<ul>${it.map(x=>`<li>${ajInline(x)}</li>`).join('')}</ul>`;continue}
    if(/^\s*\d+\.\s/.test(l)){const it=[];while(i<L.length&&/^\s*\d+\.\s/.test(L[i])){it.push(L[i].replace(/^\s*\d+\.\s/,''));i++}h+=`<ol>${it.map(x=>`<li>${ajInline(x)}</li>`).join('')}</ol>`;continue}
    const ps=[];while(i<L.length&&L[i].trim()&&!/^(#|>|\||!\[|:::|\s*-\s|\s*\d+\.\s)/.test(L[i])){ps.push(L[i]);i++}h+=`<p>${ajInline(ps.join(' '))}</p>`}
  return {h,toc}}
const ajLeitura=a=>Math.max(1,Math.round(ajPlano(a.corpo).split(' ').length/180));
/* ---- página ---- */
function ajArvore(atual){const cs=ajCats();return cs.map(c=>{const l=ajArts().filter(a=>a.categoria===c.id);const ab=atual&&l.some(a=>a.slug===atual.slug);
  return `<details class="aj-grupo"${ab||(!atual&&cs.length<=4)?' open':''}><summary>${esc(c.titulo)}${c.admin?' <span class="aj-adm">admin</span>':''}<span class="aj-qtd">${l.length}</span></summary>${l.map(a=>`<a class="aj-folha${atual?.slug===a.slug?' on':''}" href="${ajLink(a.slug)}">${esc(a.titulo)}</a>`).join('')}</details>`}).join('')}
function ajCapa(todos){const p=papel();const cs=ajCats();
  if(todos)return `<p class="aj-migalha"><a href="#ajuda">Central de ajuda</a> › Todos os artigos</p><h1 class="aj-titulo">Todos os artigos</h1><p class="aj-meta">${ajArts().length} artigos para a sua função</p>
   ${cs.map(c=>`<h2 style="font-size:18px;margin:22px 0 8px">${esc(c.titulo)}</h2><div class="aj-lista">${ajArts().filter(a=>a.categoria===c.id).map(a=>`<a href="${ajLink(a.slug)}"><b>${esc(a.titulo)}</b><small>${esc(a.resumo||'')}</small></a>`).join('')}</div>`).join('')}`;
  const vis=new Set();const mais=ajTarefas().filter(x=>!vis.has(x.slug)&&vis.add(x.slug)).slice(0,6);
  return `<h2 style="margin:0 0 6px">Em que podemos ajudar?</h2><p style="margin:0 0 14px">Clique na busca acima, ou no <b>?</b> do topo de qualquer tela, e escreva do jeito que você falaria: “avisar o cliente”, “imprimir etiqueta”. Ou escolha um tema.</p>
   ${p==='dono'?'<div class="aj-aviso adm">Você é <b>administrador</b>: a lista inclui gestão e configurações, que as outras funções não enxergam.</div>':`<div class="aj-aviso">Você vê os artigos da função <b>${esc(PAPEIS[p]||'')}</b>.</div>`}
   <p class="aj-rot">Mais procurados</p><div class="aj-lista">${mais.map(x=>`<a href="${ajLink(x.slug)}"><b>${esc(x.quero)}</b><small>${esc(ajCatNome(ajArt(x.slug).categoria))}</small></a>`).join('')}</div>
   <p class="aj-rot">Temas</p><div class="aj-temas-g">${cs.map(c=>{const l=ajArts().filter(a=>a.categoria===c.id);return `<a href="${ajLink(l[0].slug)}"><b>${esc(c.titulo)}</b><small>${l.length} artigo(s)${c.desc?' · '+esc(c.desc):''}</small></a>`}).join('')}</div>
   <p class="aj-rot">Atalhos de teclado</p><div class="aj-tab"><table><tbody><tr><td><code>?</code></td><td>abre esta ajuda de qualquer tela</td></tr><tr><td><code>/</code></td><td>vai para a busca de OS, lacre ou cliente</td></tr>${viewsDoPapel().some(([k])=>k==='nova')?'<tr><td><code>N</code></td><td>abre uma Nova OS</td></tr><tr><td><code>Ctrl</code> + <code>Enter</code></td><td>salva a Nova OS</td></tr>':''}<tr><td><code>Esc</code></td><td>fecha janelas</td></tr></tbody></table></div>`}
function vAjuda(){if(!window.AJ_ARTIGOS||!window.AJ_PONTOS){carregarAjuda();S.ajRendered=null;return '<div><h1 style="margin:0">Central de ajuda</h1></div><p class="empty">Carregando a ajuda…</p>'}const sl=S.ajArt||'';const todos=sl==='todos';const a=!todos&&sl?ajArt(sl):null;
  let art,ind='';
  if(a){const md=ajMd(a.corpo);const rel=ajArts().filter(x=>x.categoria===a.categoria&&x.slug!==a.slug).slice(0,5);
    art=`<p class="aj-migalha"><a href="#ajuda">Central de ajuda</a> › ${esc(ajCatNome(a.categoria))}</p><h1 class="aj-titulo">${esc(a.titulo)}</h1>
     <p class="aj-meta">${ico('relogio')} ${ajLeitura(a)} min de leitura${a.admin?' · <span class="aj-adm">só administrador</span>':''}</p>
     ${a.resumo?`<div class="aj-resumo"><b>✦ Resumo</b>${esc(a.resumo)}</div>`:''}<div class="aj-corpo">${md.h}</div>
     ${rel.length?`<div class="aj-rel"><b>Outros artigos de ${esc(ajCatNome(a.categoria))}</b>${rel.map(x=>`<a href="${ajLink(x.slug)}"><span>${esc(x.titulo)}</span><small>${esc(x.resumo||'')}</small></a>`).join('')}</div>`:''}`;
    if(md.toc.length>1)ind=`<p class="aj-indice-rot">Neste artigo</p>${md.toc.map(([id,t])=>`<a href="#${id}" data-sec="${id}">${esc(t)}</a>`).join('')}`}
  else if(sl&&!todos)art=`<h2>Artigo não encontrado</h2><p>Ele pode ter mudado de lugar ou não ser da sua função. <a href="#ajuda">Voltar ao início da ajuda</a>.</p>`;
  else art=ajCapa(todos);
  return `<div><h1 style="margin:0">Central de ajuda</h1><p class="pg-sub">Manual do sistema: o que cada tela faz, quando usar e o passo a passo.</p></div>
   <div class="aj-topo"><div class="aj-bwrap">${ico('busca')}<input id="ajQ" type="search" autocomplete="off" placeholder="O que você quer fazer? Ex.: avisar o cliente" aria-label="Buscar na ajuda"><div class="aj-res" id="ajRes" hidden></div></div><button type="button" class="aj-temas" data-act="ajTemas">☰ Temas</button></div>
   <div class="aj"><nav class="aj-arvore${a||todos?' fechada':''}" id="ajArvore" aria-label="Temas da ajuda">${ajArvore(a)}</nav><section class="aj-artigo">${art}</section><aside class="aj-indice">${ind}</aside></div>`}
function ajCheia(box,on){box.classList.toggle('cheia',on);document.body.classList.toggle('aj-cheia',on);const z=box.querySelector('[data-sq=zoom]');if(z){z.textContent=on?'✕':'⤢';z.title=on?'Sair da tela cheia':'Tela cheia'}
  try{if(on&&box.requestFullscreen&&!document.fullscreenElement)box.requestFullscreen().catch(()=>{});else if(!on&&document.fullscreenElement)document.exitFullscreen().catch(()=>{})}catch(e){}}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement){const b=document.querySelector('.aj-seq.cheia');if(b)ajCheia(b,false)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const b=document.querySelector('.aj-seq.cheia');if(b){e.stopPropagation();ajCheia(b,false)}}},true);
function ajLigar(){
  document.querySelectorAll('.aj-seq').forEach(box=>{if(box.dataset.ok)return;box.dataset.ok='1';const ps=JSON.parse(box.dataset.seq);
    const img=box.querySelector('img'),cur=box.querySelector('.aj-seq-cursor'),alvo=box.querySelector('.aj-seq-alvo'),leg=box.querySelector('.aj-seq-legenda'),conta=box.querySelector('.aj-seq-conta'),bol=box.querySelector('.aj-seq-pontos'),play=box.querySelector('.aj-seq-play');
    let i=0,rod=false,tm=null;img.title='Clique para pausar ou continuar';bol.innerHTML=ps.map((_,n)=>`<button type="button" data-ir="${n}" aria-label="Passo ${n+1}"></button>`).join('');
    const des=()=>{const p=ps[i];if(img.getAttribute('src')!==p.img){img.src=p.img;cur.style.transition='none';alvo.style.transition='none';setTimeout(()=>{cur.style.transition='';alvo.style.transition=''},60)}
      const tem=p.x!=null;cur.style.opacity=alvo.style.opacity=tem?'1':'0';
      if(tem){cur.style.left=alvo.style.left=p.x+'%';cur.style.top=alvo.style.top=p.y+'%';alvo.classList.remove('clicou');setTimeout(()=>alvo.classList.add('clicou'),820)}
      leg.innerHTML=`<b>${i+1}.</b> `+ajInline(p.texto||'');conta.textContent=`passo ${i+1} de ${ps.length}`;bol.querySelectorAll('button').forEach((b,n)=>b.classList.toggle('on',n===i))};
    const ir=n=>{i=(n+ps.length)%ps.length;des()};
    const parar=()=>{rod=false;clearTimeout(tm);play.textContent='▶';play.title='Reproduzir'};
    const tocar=()=>{rod=true;play.textContent='❚❚';play.title='Pausar';const passo=()=>{if(!rod)return;tm=setTimeout(()=>{if(!rod||!box.isConnected)return;ir(i+1>=ps.length?0:i+1);passo()},i+1>=ps.length?4200:3200)};passo()};
    box.querySelectorAll('[data-sq]').forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.sq;if(k==='zoom'){ajCheia(box,!box.classList.contains('cheia'));return}if(k==='play'){rod?parar():tocar();return}parar();ir(k==='ant'?i-1:i+1)}));
    img.addEventListener('click',()=>{rod?parar():tocar()});
    bol.querySelectorAll('[data-ir]').forEach(b=>b.addEventListener('click',()=>{parar();ir(+b.dataset.ir)}));
    des();if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const ob=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&!rod&&i===0)tocar();else if(!e.isIntersecting&&rod)parar()}),{threshold:.45});ob.observe(box)}});
  const links=[...document.querySelectorAll('.aj-indice [data-sec]')];
  const marcar=id=>links.forEach(l=>l.classList.toggle('on',l.dataset.sec===id));
  links.forEach(l=>l.addEventListener('click',e=>{e.preventDefault();marcar(l.dataset.sec);S.ajTocTrava=Date.now()+1200;document.getElementById(l.dataset.sec)?.scrollIntoView({behavior:'smooth',block:'start'})}));
  if(links.length){const hs=[...document.querySelectorAll('.aj-corpo h2[id]')];
    const atual=()=>{if(S.view!=='ajuda'||!hs[0]?.isConnected){removeEventListener('scroll',atual);return}if(Date.now()<(S.ajTocTrava||0))return;
      const fim=innerHeight+scrollY>=document.documentElement.scrollHeight-4;let id=hs[0].id;
      if(fim)id=hs[hs.length-1].id;else hs.forEach(h=>{if(h.getBoundingClientRect().top<=200)id=h.id});marcar(id)};
    addEventListener('scroll',atual,{passive:true});atual()}}

/* cálculos pesados guardados até os dados mudarem (S.dataVer) ou o dia virar */
function memo(k,f){const c=memo.c||(memo.c=new Map());const v=(S.dataVer||0)+'|'+hoje();const e=c.get(k);if(e&&e.v===v)return e.r;const r=f();c.set(k,{v,r});if(c.size>80)c.delete(c.keys().next().value);return r}
/* ============ PAINEL ============ */
function itensAbertos(){const f=filtroUnid();const out=[];
  for(const o of Object.values(S.os)){if(o.status!=='aberta')continue;if(f&&f!=='todas'&&o.unidade!==f)continue;const u=S.unid[o.unidade];
    (o.itens||[]).forEach((it,i)=>{if(it.etapa!=='entregue')out.push({o,it,i,u:uv(it,u)})})}
  return out.sort((a,b)=>(a.it.prev||'')<(b.it.prev||'')?-1:1)}
function classe(x){const h=hoje();if(prontoCliente(x.it,x.u))return'pronto';if(x.it.prev<h)return'atrasado';if(x.it.prev===h)return'hoje';if(x.it.prev===proxUtil(x.u))return'amanha';return'depois'}
function chip(e,u){return `<span class="chip c-${esc(e)}">${esc(etapaNome(e,u))}</span>`}
function tabelaItens(lista,{vazio='Nada aqui.',prazo=true}={}){
  if(!lista.length)return `<p class="empty">${vazio}</p>`;
  const showU=filtroUnid()==='todas';
  return `<table class="stack kc"><thead><tr><th>OS</th><th>Cliente</th><th>Item e serviços</th><th>Etapa</th>${prazo?'<th>Entrega</th>':''}${showU?'<th>Unidade</th>':''}</tr></thead><tbody>${lista.map(x=>{const c=classe(x);
  return `<tr class="click" data-os="${esc(x.o.id)}"><td class="k-os"><b>${esc(x.o.numFmt)}</b></td><td class="k-cli">${esc(x.o.cliente?.nome)}<div class="sub">${esc(fone(x.o.cliente?.tel))}</div></td><td class="k-item">${esc(descItem(x.it))}<div class="sub">${esc((x.it.servicos||[]).map(s=>s.nome).join(' + '))}</div></td><td class="k-et">${chip(x.it.etapa,x.u)}</td>${prazo?`<td class="k-pz ${c==='atrasado'?'late':c==='hoje'?'today':''}">${brCurto(x.it.prev)}${c==='atrasado'?' · atrasado':c==='hoje'?' · hoje':''}</td>`:''}${showU?`<td class="k-un">${esc(x.u?.nome)}</td>`:''}</tr>`}).join('')}</tbody></table>`}
function readyDate(it,u){const alvo=u?.local?'pronto':'devolvido';const h=(it.hist||[]).filter(x=>x.e===alvo).pop();return h?ymdOf(h.em):null}
function diasEntre(a,b){return Math.round((fromYmd(b)-fromYmd(a))/864e5)}
function acaoRapida(x){const fl=fluxo(x.u);const nx=fl[fl.indexOf(x.it.etapa)+1];let h='';
  if(nx&&nx!=='entregue'&&podeMover(x.it.etapa,nx,x.u))h+=`<button class="btn s p" data-act="moverK" data-os="${esc(x.o.id)}" data-i="${x.i}" data-to="${nx}">${esc(rotuloAcao(x.it.etapa,nx,x.u))}</button>`;
  if(prontoCliente(x.it,x.u))h+=`<a class="btn s wa" href="${esc(waLink(x.o.cliente?.tel,montarMsg(tplPronto(),x.o)))}" target="_blank" rel="noopener" data-envos="${esc(x.o.id)}">${envPronto(x.o,x.it,x.u)?'Avisar de novo':'Avisar cliente'}</a>${carimbo(envPronto(x.o,x.it,x.u),'Avisado',1)}`;
  return h}
function rotuloAcao(de,para,u){if(de==='recebido'&&para==='enviado')return'Enviar à central';if(de==='enviado'&&para==='servico')return'Recebido, iniciar';if(para==='pronto')return u?.local?'Pronto p/ retirada':'Concluir';if(para==='devolvido')return'Chegou no box';if(para==='servico')return'Iniciar serviço';return etapaNome(para,u)}
// o que fazer em cada lista do Painel
const PN_FAZER={urgentes:'<b>O que fazer:</b> comece pelos atrasados (em vermelho), depois os que vencem hoje e os do próximo dia útil. O botão da coluna Ação leva o par para a próxima etapa; clique na linha para abrir a OS.',
  atrasado:'<b>O que fazer:</b> termine o serviço o quanto antes. Se não der, abra a OS e avise o cliente do novo prazo pelo WhatsApp.',
  hoje:'<b>O que fazer:</b> priorize estes pares hoje para não atrasar. Quando ficar pronto, use o botão da coluna Ação.',
  amanha:'<b>O que fazer:</b> deixe estes pares encaminhados hoje para entregar no próximo dia útil sem correria.',
  semAviso:'<b>O que fazer:</b> o par está pronto e o cliente ainda não sabe. Clique em <b>Avisar</b> para mandar a mensagem de pronto pelo WhatsApp.',
  pronto:'<b>O que fazer:</b> estão esperando o cliente buscar. Na retirada, abra a OS e use <b>Receber e entregar</b>. Os que estão parados há 3 dias ou mais aparecem em Prontos parados.',
  todos:'Todos os pares em andamento, do mais urgente para o menos urgente.'};
const FILTROS=[['urgentes','Urgentes','Atrasados + vencem hoje + vencem no próximo dia útil e ainda não estão prontos. É a lista de trabalho do dia.'],['atrasado','Atrasados','Prazo de entrega já passou e o par ainda não está pronto para o cliente.'],['hoje','Vencem hoje','Prazo de entrega é hoje e o par ainda não está pronto para o cliente.'],['amanha','Próximo dia útil','Prazo de entrega é o próximo dia em que a unidade abre. Foco da produção para não atrasar.'],['semAviso','Prontos sem aviso','Pares prontos para o cliente que ainda não receberam o aviso de pronto pelo WhatsApp. Clique em Avisar cliente.'],['pronto','Prontos p/ retirada','Pares prontos e disponíveis no box, esperando o cliente buscar. Use "Avisar cliente" para mandar o WhatsApp.'],['todos','Em andamento','Todos os pares que ainda não foram entregues ao cliente.']];
function estChip(c){c=/^#[0-9a-f]{6}$/i.test(c||'')?c:'#f7c531';const n=parseInt(c.slice(1),16);const L=(0.299*(n>>16)+0.587*(n>>8&255)+0.114*(n&255))/255;return `background:${c};color:${L>0.6?'#13213f':'#fff'};text-shadow:none;box-shadow:0 0 0 1px rgba(127,140,170,.35)`}
function acoesRapidas(){const p=papel();const vs=Object.fromEntries(viewsDoPapel());const a=[];
  const ln=(h,ic,n)=>`<a class="acao" href="#${h}">${ico(ic)}${n}</a>`;
  if(vs.nova)a.push(ln('nova','nova','Nova OS'));
  if(p!=='contador')a.push(`<button type="button" class="acao" data-act="focarBusca">${ico('busca')}Buscar OS ou lacre</button>`);
  if(vs.producao)a.push(ln('producao','producao',p==='central'?'Produção':'Fluxo dos pares'));
  if(vs.caixa)a.push(ln('caixa','caixa','Caixa do dia'));
  if(p==='dono')a.push(`<button type="button" class="acao" data-act="abrirAvisos">${ico('avisos')}Avisos do dia</button>`);
  if(vs.relatorios&&p==='dono')a.push(ln('relatorios','relatorios','Relatórios'));
  return a.length?`<div class="acoes"><div class="cap">O que você pode fazer</div><div class="lst">${a.join('')}</div></div>`:''}
function vPainel(){
  const xs=itensAbertos();const g={atrasado:[],hoje:[],amanha:[],depois:[],pronto:[]};xs.forEach(x=>g[classe(x)].push(x));
  g.urgentes=[...g.atrasado,...g.hoje,...g.amanha];g.todos=xs;g.semAviso=g.pronto.filter(x=>!avisado(x.o,x.it,x.u));
  let f=S.painelF;if(!f){f=g.urgentes.length?'urgentes':g.pronto.length?'pronto':'todos'}
  const f0=filtroUnid();const u=f0&&f0!=='todas'?S.unid[f0]:boxesAtivos()[0];const h=hoje();const showU=f0==='todas';
  const lista=g[f];const cor={urgentes:'y',atrasado:'red',hoje:'o',amanha:'n',semAviso:'b',pronto:'g',todos:''};
  // hoje
  const osHoje=Object.values(S.os).filter(o=>o.entradaYmd===h&&o.status!=='cancelada'&&(showU||o.unidade===f0));
  const recHoje=lancamentos(d=>d===h,f0).reduce((a,l)=>a+l.valor,0);
  let entHoje=0;Object.values(S.os).forEach(o=>{if(!showU&&o.unidade!==f0)return;o.itens.forEach(it=>{if((it.hist||[]).some(e=>e.e==='entregue'&&ymdOf(e.em)===h))entHoje++})});
  const aRec=Object.values(S.os).filter(o=>o.status!=='cancelada'&&saldo(o)>0&&(showU||o.unidade===f0)).reduce((a,o)=>a+saldo(o),0);
  const etapas={};xs.forEach(x=>{const k=prontoCliente(x.it,x.u)?'cliente':x.it.etapa;etapas[k]=(etapas[k]||0)+1});
  const parados=g.pronto.map(x=>({...x,d:diasEntre(readyDate(x.it,x.u)||h,h)})).filter(x=>x.d>=3).sort((a,b)=>b.d-a.d);
  const maxE=Math.max(1,...Object.values(etapas));
  const pendC=papel()==='dono'?Object.values(S.os).filter(o=>pedidoCancPend(o)&&(showU||o.unidade===f0)).sort((a,b)=>a.cancelPedido.em<b.cancelPedido.em?-1:1):[];
  const alertaDesp=(()=>{const p=papel();if(p!=='dono'&&p!=='gerente')return '';const h=hoje(),l7=ymd(new Date(fromYmd(h).getTime()+7*864e5));const ap=contasAPagar(S.unitSel);const venc=ap.filter(x=>(x.venc||x.data)<h),prox=ap.filter(x=>(x.venc||x.data)>=h&&(x.venc||x.data)<=l7);
    const series={};Object.values(S.desp).forEach(d=>{if(d.tipo==='mensal'&&d.serie){const sr=series[d.serie];if(!sr||d.venc>sr.venc)series[d.serie]=d}});
    const acabando=Object.values(series).filter(d=>d.venc>=h&&d.venc<=ymd(new Date(fromYmd(h).getTime()+45*864e5))&&(S.unitSel==='todas'||d.unidade===S.unitSel));
    const m=[];if(venc.length)m.push(`<b>${venc.length} conta(s) vencida(s)</b>, ${brl(venc.reduce((a,x)=>a+x.valor,0))}`);if(prox.length)m.push(`${prox.length} conta(s) vencem nos próximos 7 dias, ${brl(prox.reduce((a,x)=>a+x.valor,0))}`);
    acabando.forEach(d=>m.push(`<b>${esc(d.desc)}</b>: o último mês lançado vence em ${br(d.venc)}. Lance os próximos meses já com o reajuste.`));
    return m.length?`<div class="warn" style="margin-bottom:12px">${m.map(x=>`<div>${x}</div>`).join('')}<div style="margin-top:6px"><a href="#financeiro">Abrir o Financeiro</a></div></div>`:''})();
  const alertaCanc=pendC.length?`<div class="warn" style="margin-bottom:12px"><b>${pendC.length} ${pendC.length>1?'cancelamentos aguardando':'cancelamento aguardando'} sua aprovação</b>${pendC.map(o=>`<div class="click" data-os="${esc(o.id)}" style="margin-top:6px;cursor:pointer"><u>${esc(o.numFmt)}</u> · ${esc(o.cliente?.nome||'')} · pedido por ${esc(nomeUsu(o.cancelPedido.por))}: ${esc(o.cancelPedido.motivo)}</div>`).join('')}</div>`:'';
  return `${alertaEspaco()}${alertaCanc}${alertaDesp}<div><h1 style="margin:0">${papel()==='central'?'Prazos':'Painel'}</h1><p class="pg-sub">Hoje ${br(h)} · próximo dia útil ${u?br(proxUtil(u)):'—'}. O que precisa de atenção nas lojas.</p></div>${acoesRapidas()}
  <div class="kgrid">${FILTROS.map(([k,n,t])=>`<div role="button" tabindex="0" class="kpi ${cor[k]} ${f===k?'sel':''}" data-act="painelF" data-f="${k}"><span>${n}${Q(t)}</span><b>${g[k].length}</b></div>`).join('')}</div>
  <div class="pn-row">
   <div class="card pn-pipe"><h3>Onde estão os pares${Q('Quantos pares em andamento estão em cada etapa agora. "Com o cliente" = prontos esperando retirada.')}</h3>
    ${(()=>{const st=[...FLUXO_BOX.filter(e=>e!=='entregue'&&e!=='devolvido'),'cliente'];const tot=Object.values(etapas).reduce((a,b)=>a+b,0);
      return tot?`<div class="pipe">${st.map((e,k)=>`${k?'<span class="pipe-ar" aria-hidden="true"></span>':''}<div class="pipe-st${etapas[e]?'':' zero'}${e==='cliente'?' fim':''}" role="button" tabindex="0" data-act="pipeIr" data-e="${e}" title="Ver no Fluxo dos pares"><b>${etapas[e]||0}</b><span>${e==='cliente'?'Pronto p/ o cliente':esc(ETAPA[e])}</span></div>`).join('')}</div><p class="note" style="margin:10px 0 0">${tot} par(es) em andamento</p>`:'<p class="vazio-ok">Nenhum par em andamento agora.</p>'})()}</div>
   <div class="card pn-hoje"><h3>Hoje${Q('Movimento do dia na unidade selecionada (ou em todas).')}</h3><div class="mini">
    <div><span>OS abertas</span><b>${osHoje.length}</b></div><div><span>Pares recebidos</span><b>${osHoje.reduce((a,o)=>a+o.itens.length,0)}</b></div>
    <div><span>Recebido</span><b>${brl(recHoje)}</b></div><div><span>Pares entregues</span><b>${entHoje}</b></div></div>
    <p class="note" style="margin:10px 0 0">A receber em OS abertas: <b>${brl(aRec)}</b></p></div>
  </div>
  <div class="dash"><div class="card pn-lista" id="pnLista" style="margin:0"><h2>${esc(FILTROS.find(x=>x[0]===f)[1])} <span class="note">${lista.length} par(es)</span></h2>${lista.length&&PN_FAZER[f]?`<p class="pn-fazer">${PN_FAZER[f]}</p>`:''}
   ${lista.length?`<table class="stack kc"><thead><tr><th>OS</th><th>Cliente</th><th>Item e serviços</th><th>Etapa</th><th>Entrega</th>${showU?'<th>Unidade</th>':''}<th>Ação</th></tr></thead><tbody>${lista.map(x=>{const c=classe(x);
    return `<tr class="click" data-os="${esc(x.o.id)}"><td class="k-os"><b>${esc(x.o.numFmt)}</b><div class="sub">${esc(x.it.lacre)}</div></td><td class="k-cli">${esc(x.o.cliente?.nome)}</td><td class="k-item">${esc(descItem(x.it))}<div class="sub">${esc((x.it.servicos||[]).map(s=>s.nome).join(' + '))}</div></td><td class="k-et">${chip(x.it.etapa,x.u)}</td><td class="k-pz ${c==='atrasado'?'late':c==='hoje'?'today':''}">${brCurto(x.it.prev)}${c==='atrasado'?`<div class="sub late">${diasEntre(x.it.prev,h)}d de atraso</div>`:''}</td>${showU?`<td class="k-un">${esc(x.u?.nome)}</td>`:''}<td class="k-ac"><div class="row">${acaoRapida(x)}</div></td></tr>`}).join('')}</tbody></table>`:'<p class="empty">Nada nesta lista. Bom sinal.</p>'}</div>
  <div class="card pn-par"><h3>Prontos parados${Q('Pares prontos há 3 dias ou mais sem o cliente buscar. Vale lembrar o cliente pelo WhatsApp.')}${parados.length?` <span class="chip c-cancelada" style="margin-left:4px">${parados.length}</span>`:''}</h3>
    ${parados.length?`<div class="par-lista">${parados.slice(0,8).map(x=>`<div class="par-it"><span class="click" data-os="${esc(x.o.id)}"><span>${nichoTag(x.o,true)} <b>${esc(x.o.numFmt)}</b> · ${esc(x.o.cliente?.nome)}</span><span class="sub">${x.d} dias parado${showU?' · '+esc(x.u?.nome):''}</span></span><a class="btn s wa" href="${esc(waLink(x.o.cliente?.tel,montarMsg(tplPronto(),x.o)))}" target="_blank" rel="noopener" data-envos="${esc(x.o.id)}">Avisar</a></div>`).join('')}</div>${parados.length>8?`<p class="note">e mais ${parados.length-8}</p>`:''}`:'<p class="vazio-ok">Nenhum par pronto esperando há 3 dias ou mais.</p>'}</div></div>`}

/* ============ RELATÓRIOS ============ */
function periodo(){const p=S.relP||'30';const h=hoje();if(p==='custom'){let a=S.relIni||ymd(new Date(new Date().setDate(1))),b=S.relFim||h;if(a>b)[a,b]=[b,a];return [a,b]}if(p==='mes'){const ym=S.relMes||mesAtual();const ini=ym+'-01';const d=fromYmd(ini);d.setMonth(d.getMonth()+1);d.setDate(0);const fim=ymd(d)<h?ymd(d):h;return [ini,ym===mesAtual()?h:ymd(d)]}
  const n=+p;const d=fromYmd(h);d.setDate(d.getDate()-(n-1));return [ymd(d),h]}
function diasDo(ini,fim){const out=[];const d=fromYmd(ini);while(ymd(d)<=fim){out.push(ymd(d));d.setDate(d.getDate()+1)}return out}
const DSEMC=['dom','seg','ter','qua','qui','sex','sáb'];
function vbars(dados,fmt,cor){const vals=dados.map(d=>d.v);const tot=vals.reduce((a,b)=>a+b,0);
  if(!tot)return '<p class="empty">Nada no período.</p>';
  const dAt=dados.filter(d=>d.v>0).length;const mx=dados.reduce((m,d)=>d.v>m.v?d:m,dados[0]);const hj=dados.findIndex(d=>d.d===hoje());
  const resumo=`<p class="note" style="margin:0 0 14px">Total <b>${esc(fmt(tot))}</b> · média ${esc(fmt(Math.round(tot/Math.max(1,dAt))))} por dia com movimento · pico ${esc(brCurto(mx.d))} (${esc(fmt(mx.v))})</p>`;
  return resumo+colunas({labels:dados.map(d=>({l:`${DSEMC[fromYmd(d.d).getDay()]}, ${br(d.d)}`,s:brCurto(d.d)})),series:[{nome:'',vals,cor:cor||'var(--y)'}],fmt,destaque:hj,destaqueFundo:false,legenda:false,altura:170,fmtY:fmt===brl?null:(v=>String(v))})}
function hbars(rows,fmt){const max=Math.max(1,...rows.map(r=>r.v));return rows.map(r=>`<div style="margin:7px 0"><div class="row" style="justify-content:space-between;gap:4px"><span>${esc(r.l)}${r.sub?` <span class="sub">${esc(r.sub)}</span>`:''}</span><b>${fmt(r.v)}</b></div><div class="bar" style="width:${r.v?Math.max(2,r.v/max*100):0}%"></div></div>`).join('')}
/* ============ RELATÓRIOS: gráficos de evolução e processo ============ */
const CORES=[['#257de0','#338ced'],['#f47230','#e76624'],['#00b894','#00a888'],['#f2a600','#d28e05'],['#ee7fac','#e24d8b'],['#008a17','#0aac23'],['#6a4ce2','#9887ef'],['#ec4647','#eb6263']];
const corS=i=>i<0?'light-dark(#9aa3b5,#5d6a8a)':`light-dark(${CORES[i%8][0]},${CORES[i%8][1]})`;
const rotMes=ym=>`${MESES[+ym.slice(5,7)-1]}/${ym.slice(2,4)}`;
function ultimosMeses(n=12){const out=[];const d=fromYmd(mesAtual()+'-01');for(let i=n-1;i>=0;i--){const x=new Date(d.getFullYear(),d.getMonth()-i,1);out.push(ymd(x).slice(0,7))}return out}
const brlK=v=>{const r=v/100;return Math.abs(r)>=10000?'R$ '+(r/1000).toFixed(0)+' mil':Math.abs(r)>=1000?'R$ '+(r/1000).toFixed(1).replace('.',',')+' mil':'R$ '+Math.round(r)};
const nomeUsu=id=>id==='importacao'?'OS em papel (importada)':S.usu?.[id]?.nome||S.pn?.[id]||'Sem registro';
const dur=v=>{if(v==null||isNaN(v))return '—';if(v<1){const h=Math.round(v*24);return h<1?'menos de 1 h':h+' h'}const d=Math.round(v);return d+(d===1?' dia':' dias')};
const d1=v=>v==null||isNaN(v)?'—':v.toFixed(1).replace('.',',');
/* gráfico de colunas em HTML: simples, empilhado ou agrupado, com linha opcional no mesmo eixo */
function colunas({labels,series,modo='single',fmt=v=>String(v),linha=null,destaque=-1,destaqueFundo=true,altura=170,legenda=true,rodape=null,fmtY=null}){
  const n=labels.length;const tot=i=>series.reduce((a,s)=>a+(s.vals[i]||0),0);
  const vs=[];labels.forEach((_,i)=>{if(modo==='stack')vs.push(tot(i));else series.forEach(s=>vs.push(s.vals[i]||0))});if(linha)vs.push(...linha.vals.filter(v=>v!=null));
  let max=Math.max(1,...vs);const min=Math.min(0,...vs);let ticks=null;
  if(min>=0){const alvo=max/4;const e=Math.pow(10,Math.floor(Math.log10(alvo)));const f=alvo/e;let st=(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*e;if(vs.every(v=>Number.isInteger(v))&&st<1)st=1;max=Math.ceil(max/st)*st;ticks=[];for(let t=st;t<=max+1e-9;t+=st)ticks.push(t)}
  const rg=max-min;const pc=v=>(v-min)/rg*100;const z=pc(0);
  const leg=legenda&&(series.length>1||linha)?`<div class="cc-leg">${series.map(s=>`<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join('')}${linha?`<span><i class="ln" style="background:${linha.cor}"></i>${esc(linha.nome)}</span>`:''}</div>`:'';
  const cols=labels.map((lb,i)=>{const tip=`<b>${esc(lb.l)}</b>`+series.map(s=>`<br><i style="background:${s.cor}"></i>${s.nome?esc(s.nome)+': ':''}${esc(fmt(s.vals[i]||0))}`).join('')+(modo==='stack'&&series.length>1?`<br>Total: ${esc(fmt(tot(i)))}`:'')+(linha&&linha.vals[i]!=null?`<br><i class="ln" style="background:${linha.cor}"></i>${esc(linha.nome)}: ${esc(fmt(linha.vals[i]))}`:'')+(rodape?`<br>${esc(rodape(i))}`:'');
    let bars='';
    if(modo==='stack'){let acc=0;bars=`<div class="cc-st" style="bottom:${z}%;height:${(tot(i))/rg*100}%">`+series.map((s,k)=>{const v=s.vals[i]||0;if(!v)return '';const h=v/(tot(i)||1)*100;return `<div style="height:${h}%;background:${s.cor}" class="${k===series.length-1||!series.slice(k+1).some(t=>t.vals[i])?'top':''}"></div>`}).reverse().join('')+`</div>`}
    else{const w=100/series.length;const lw=series.length>1?0:(n>20?14:n>8?16:22);bars=series.map((s,k)=>{const v=s.vals[i]||0;const b=v>=0?z:pc(v);return `<div class="cc-b${v<0?' neg':''}" style="left:${series.length>1?k*w+4:lw}%;width:${series.length>1?w-8:100-2*lw}%;bottom:${b}%;height:${Math.abs(v)/rg*100}%;background:${s.cor}"></div>`}).join('')}
    const dot=linha&&linha.vals[i]!=null?`<div class="cc-dot" style="bottom:${pc(linha.vals[i])}%;background:${linha.cor}"></div>`:'';
    return `<div class="cc-col${i===destaque&&destaqueFundo?' hl':''}" data-tip="${esc(tip)}" tabindex="0">${bars}${dot}</div>`}).join('');
  const poly=linha?`<svg class="cc-line" viewBox="0 0 ${n} 100" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="${linha.cor}" stroke-width="2" vector-effect="non-scaling-stroke" points="${linha.vals.map((v,i)=>v==null?'':`${i+.5},${100-pc(v)}`).filter(Boolean).join(' ')}"/></svg>`:'';
  const step=Math.ceil(n/12);const ef=fmtY||(fmt===brl?brlK:fmt);
  const yl=ticks?ticks.map(t=>`<span style="bottom:${pc(t)}%">${esc(ef(t))}</span>`).join('')+`<span style="bottom:0">0</span>`:`<span style="bottom:100%">${esc(ef(max))}</span><span style="bottom:${z}%">0</span><span style="bottom:0">${esc(ef(min))}</span>`;
  const gl=ticks?ticks.map(t=>`<div class="cc-grid" style="bottom:${pc(t)}%"></div>`).join(''):`<div class="cc-grid" style="bottom:${z+(100-z)/2}%"></div>`;
  return `${leg}<div class="cc"><div class="cc-y">${yl}</div>
   <div class="cc-plot" style="height:${altura}px"><div class="cc-zero" style="bottom:${z}%"></div>${gl}${poly}<div class="cc-cols">${cols}</div></div>
   <div class="cc-x">${labels.map((lb,i)=>`<span class="${i===destaque?'hl':''}">${i%step===0?esc(lb.s):''}</span>`).join('')}</div></div>`}
/* aviso de nova versão: compara o ?v= do app.js carregado com o do index.html publicado */
(function(){const atual=(document.querySelector('script[src*="app.js"]')?.src.split('?v=')[1])||'';if(!atual)return;let aviso=null,ultima=0;
  const mostrar=()=>{if(aviso)return;aviso=document.createElement('div');aviso.className='nv-bar';aviso.setAttribute('role','status');
    aviso.innerHTML='<span><b>Nova versão do sistema disponível.</b> Atualize para usar as melhorias. O que estiver sendo digitado na Nova OS fica guardado.</span><button type="button" class="btn y" id="nvBtn">Atualizar agora</button>';
    document.body.appendChild(aviso);aviso.querySelector('#nvBtn').addEventListener('click',()=>location.reload())};
  const checar=async()=>{const t=Date.now();if(aviso||t-ultima<60000)return;ultima=t;
    try{const r=await fetch('./index.html?nv='+t,{cache:'no-store'});if(!r.ok)return;const m=(await r.text()).match(/app\.js\?v=([\w.-]+)/);if(m&&m[1]!==atual)mostrar()}catch(_){}};
  setInterval(checar,3*60000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checar()});window.addEventListener('focus',checar);setTimeout(checar,20000)})();
/* tooltip único para todos os gráficos */
(function(){let tt=null;const show=(el,x,y)=>{if(!tt){tt=document.createElement('div');tt.className='cc-tip';document.body.appendChild(tt)}tt.innerHTML=el.dataset.tip;tt.hidden=false;const r=tt.getBoundingClientRect();let L=x+14,T=y-r.height-10;if(L+r.width>innerWidth-8)L=x-r.width-14;if(L<8)L=8;if(T<8)T=y+16;tt.style.left=L+'px';tt.style.top=T+'px'};
  const hide=()=>{if(tt)tt.hidden=true};
  document.addEventListener('pointermove',e=>{const el=e.target.closest?.('[data-tip]');if(el)show(el,e.clientX,e.clientY);else hide()});
  document.addEventListener('focusin',e=>{const el=e.target.closest?.('[data-tip]');if(el){const r=el.getBoundingClientRect();show(el,r.left+r.width/2,r.top)}});
  document.addEventListener('focusout',hide);addEventListener('scroll',hide,{passive:true})})();
/* métricas de um período, para comparar com o anterior */
function metricas(ini,fim,un){return memo('metricas|'+[ini,fim,un].join('|'),()=>metricas_(ini,fim,un))}
function metricas_(ini,fim,un){const inP=d=>d&&d>=ini&&d<=fim;const okU=o=>un==='todas'||o.unidade===un;
  const os=Object.values(S.os).filter(o=>inP(o.entradaYmd)&&o.status!=='cancelada'&&okU(o));const l=lancamentos(inP,un);
  let np=0,cp=0;Object.values(S.os).forEach(o=>{if(!okU(o)||o.status==='cancelada')return;const u=S.unid[o.unidade];o.itens.forEach(it=>{const r=readyDate(it,uv(it,u));if(r&&inP(r)){cp++;if(r<=it.prev)np++}})});
  const vend=os.reduce((a,o)=>a+o.total,0);
  return {rec:l.reduce((a,x)=>a+x.valor,0),vend,os:os.length,tk:os.length?vend/os.length:null,pct:cp?np/cp*100:null,cli:new Set(os.map(o=>o.cliente?.tel||o.id)).size,pares:os.reduce((a,o)=>a+o.itens.length,0),jor:(()=>{const j=jornada(inP,un);return j.n?j.mRet:null})()}}
function delta(a,b,{pp=false,inv=false}={}){if(a==null||b==null)return '';if(!pp&&!b)return '';const d=pp?a-b:(a-b)/b*100;if(Math.abs(d)<0.5)return `<span class="dl">= período anterior</span>`;if(!pp&&d>300)return `<span class="dl" title="O período anterior tem pouco movimento para comparar">sem base de comparação</span>`;const bom=inv?d<0:d>0;
  return `<span class="dl ${bom?'up':'down'}" title="Comparado com o período anterior de mesmo tamanho">${d>0?'▲':'▼'} ${Math.abs(d).toFixed(0)}${pp?' p.p.':'%'}</span>`}
/* tempo médio entre etapas */
const SEGS=[['box','Espera no box'],['ida','Ida à central'],['serv','Em serviço'],['volta','Volta ao box'],['cli','Esperando o cliente']];
function temposEtapas(inP,un){const res={};const add=(k,seg,h)=>{res[k]=res[k]||{};const r=res[k][seg]=res[k][seg]||{s:0,n:0};r.s+=h;r.n++};
  Object.values(S.os).forEach(o=>{if(o.status==='cancelada'||o.importada||(un!=='todas'&&o.unidade!==un))return;const u0=S.unid[o.unidade];
    o.itens.forEach(it=>{const u=uv(it,u0);const t={};(it.hist||[]).forEach(h=>{t[h.e]=h.em});if(!t.recebido)t.recebido=o.entrada;
      const pares=u?.local?[['box','recebido','servico'],['serv','servico','pronto'],['cli','pronto','entregue']]:[['box','recebido','enviado'],['ida','enviado','servico'],['serv','servico','pronto'],['volta','pronto','devolvido'],['cli','devolvido','entregue']];
      pares.forEach(([seg,a,b])=>{if(t[a]&&t[b]&&inP(ymdOf(t[b]))){const h=(new Date(t[b])-new Date(t[a]))/864e5;if(h>=0&&h<120){add(o.unidade,seg,h);add('_todas',seg,h)}}})})});
  return res}
function htmlTempos(res,un){const linhas=(un==='todas'?['_todas',...Object.values(S.unid).filter(u=>u.tipo!=='central').sort((a,b)=>(a.ordem||0)-(b.ordem||0)).map(u=>u.id)]:[un]).filter(k=>res[k]);
  if(!linhas.length)return '<p class="empty">Ainda não há pares que passaram pelas etapas no período.</p>';
  const tot=k=>SEGS.reduce((a,[s])=>a+(res[k][s]?res[k][s].s/res[k][s].n:0),0);const max=Math.max(...linhas.map(tot),0.1);
  return `<div class="cc-leg">${SEGS.map(([s,n],i)=>`<span><i style="background:${corS(i)}"></i>${n}</span>`).join('')}</div>`+linhas.map(k=>{const nome=k==='_todas'?'Todas as lojas':S.unid[k]?.nome||k;const T=tot(k);
    return `<div class="tp-l"><div class="row" style="justify-content:space-between"><b>${esc(nome)}</b><span class="sub">ciclo médio <b style="color:var(--ink)">${dur(T)}</b></span></div><div class="tp-bar" style="width:${T/max*100}%">${SEGS.map(([s,n],i)=>{const r=res[k][s];if(!r)return '';const v=r.s/r.n;return `<div style="flex:${v};background:${corS(i)}" data-tip="${esc(`<b>${nome}</b><br>${n}: ${dur(v)} em média<br>${r.n} par(es) medidos`)}" tabindex="0"></div>`}).join('')}</div></div>`}).join('')+
   `<table class="tp-t"><thead><tr><th>Etapa</th>${linhas.map(k=>`<th class="num">${esc(k==='_todas'?'Todas':S.unid[k]?.sigla||siglaDe(S.unid[k]))}</th>`).join('')}</tr></thead><tbody>${SEGS.map(([s,n],i)=>`<tr><td><i class="sw" style="background:${corS(i)}"></i>${n}</td>${linhas.map(k=>{const r=res[k][s];return `<td class="num">${r?dur(r.s/r.n):'—'}</td>`}).join('')}</tr>`).join('')}</tbody></table>`}
/* prontos esperando o cliente, por faixa de dias (situação agora) */
function htmlAging(un){const F=[['0 a 2 dias',0,2,'var(--grn)'],['3 a 6 dias',3,6,'var(--y)'],['7 a 14 dias',7,14,'var(--org)'],['15 dias ou mais',15,1e9,'var(--red)']];const g=F.map(()=>({p:0,os:new Set(),v:0}));
  Object.values(S.os).forEach(o=>{if(o.status!=='aberta'||(un!=='todas'&&o.unidade!==un))return;const u0=S.unid[o.unidade];let pior=-1;
    o.itens.forEach(it=>{const u=uv(it,u0);if(!prontoCliente(it,u))return;const r=readyDate(it,u);const d=r?Math.max(0,diasEntre(r,hoje())):0;const k=F.findIndex(f=>d>=f[1]&&d<=f[2]);g[k].p++;pior=Math.max(pior,k)});
    if(pior>=0){g[pior].os.add(o.id);g[pior].v+=saldo(o)}});
  const tp=g.reduce((a,x)=>a+x.p,0);if(!tp)return '<p class="vazio-ok">Nenhum par pronto esperando o cliente agora.</p>';const mx=Math.max(...g.map(x=>x.p));
  return F.map((f,i)=>`<div class="ag" data-tip="${esc(`<b>${f[0]}</b><br>${g[i].p} par(es) em ${g[i].os.size} OS<br>A receber: ${brl(g[i].v)}`)}" tabindex="0"><div class="row" style="justify-content:space-between"><span><i class="sw" style="background:${f[3]}"></i>${f[0]}</span><span><b>${g[i].p}</b> par(es) · <span class="sub">a receber ${brl(g[i].v)}</span></span></div><div class="bar" style="width:${g[i].p?Math.max(2,g[i].p/mx*100):0}%;background:${f[3]}"></div></div>`).join('')+
   `<p class="note" style="margin-top:10px">${tp} par(es) prontos na loja · ${brl(g.reduce((a,x)=>a+x.v,0))} a receber. Abra a lista em <a href="#producao">Fluxo dos pares</a>.</p>`}
/* mapa de calor: dia da semana × hora */
function htmlCalor(osP){if(!osP.length)return '<p class="empty">Sem OS no período.</p>';const m={};let hMin=24,hMax=0;
  osP.forEach(o=>{if(!o.entrada)return;const d=new Date(o.entrada);const w=d.getDay(),h=d.getHours();m[w+'-'+h]=(m[w+'-'+h]||0)+1;hMin=Math.min(hMin,h);hMax=Math.max(hMax,h)});
  hMin=Math.min(hMin,9);hMax=Math.max(hMax,19);const hs=[];for(let h=hMin;h<=hMax;h++)hs.push(h);const mx=Math.max(1,...Object.values(m));const DS=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
  return `<div class="hm" style="grid-template-columns:40px repeat(${hs.length},minmax(0,1fr))"><span></span>${hs.map(h=>`<span class="hm-h">${h}h</span>`).join('')}
   ${[1,2,3,4,5,6,0].map(w=>`<span class="hm-d">${DS[w]}</span>${hs.map(h=>{const v=m[w+'-'+h]||0;return `<div class="hm-c" style="--a:${v?0.15+0.85*v/mx:0}" data-tip="${esc(`<b>${DS[w]}, ${h}h às ${h+1}h</b><br>${v} OS aberta(s) no período`)}" tabindex="0">${v||''}</div>`}).join('')}`).join('')}</div>
   <div class="hm-leg"><span>menos</span><i style="--a:.15"></i><i style="--a:.45"></i><i style="--a:.75"></i><i style="--a:1"></i><span>mais OS abertas</span></div>`}
/* por atendente */
function htmlAtendentes(osP){if(!osP.length)return '<p class="empty">Sem OS no período.</p>';const g={};
  osP.forEach(o=>{const k=o.criadoPor||'_';const x=g[k]=g[k]||{os:0,pares:0,v:0,d:0,sub:0,ent:0};x.os++;x.pares+=o.itens.length;x.v+=o.total;x.d+=o.desconto||0;x.sub+=o.subtotal||0;if(o.pagEntrada==='total'||o.pagEntrada==='parcial'||(!o.pagEntrada&&(o.pagamentos||[]).some(p=>p.momento==='entrada')))x.ent++});
  return `<table class="stack cm"><thead><tr><th>Quem abriu</th><th class="num">OS</th><th class="num">Pares</th><th class="num">Vendido</th><th class="num">Ticket médio</th><th class="num">Descontos</th><th class="num">Pagaram na entrada</th></tr></thead><tbody>${Object.entries(g).sort((a,b)=>b[1].v-a[1].v).map(([k,x])=>`<tr><td data-l="Quem abriu"><b>${esc(k==='_'?'Sem registro':nomeUsu(k))}</b></td><td data-l="OS" class="num">${x.os}</td><td data-l="Pares" class="num">${x.pares}</td><td data-l="Vendido" class="num">${brl(x.v)}</td><td data-l="Ticket médio" class="num">${brl(Math.round(x.v/x.os))}</td><td data-l="Descontos" class="num">${brl(x.d)}${x.sub?` <span class="sub">(${(x.d/x.sub*100).toFixed(1).replace('.',',')}%)</span>`:''}</td><td data-l="Pagaram na entrada" class="num">${Math.round(x.ent/x.os*100)}%</td></tr>`).join('')}</tbody></table>`}
/* séries mensais (últimos 12 meses) */
function mensal(un){return memo('mensal|'+[un].join('|'),()=>mensal_(un))}
function mensal_(un){const ms=ultimosMeses(12);const ini=ms[0]+'-01';const okU=o=>un==='todas'||o.unidade===un;const ix=Object.fromEntries(ms.map((m,i)=>[m,i]));const z=()=>ms.map(()=>0);
  const r={ms,rec:z(),taxa:z(),desp:z(),os:z(),pares:z(),vend:z(),novos:z(),recorr:z(),cat:{}};
  lancamentos(d=>d>=ini,un).forEach(l=>{const i=ix[l.data.slice(0,7)];if(i!=null){r.rec[i]+=l.valor;r.taxa[i]+=l.taxa||0}});
  despesasDe(d=>d>=ini,un).forEach(d=>{const i=ix[d.data.slice(0,7)];if(i!=null)r.desp[i]+=d.valor});
  const prim={};Object.values(S.os).filter(o=>o.status!=='cancelada').forEach(o=>{const t=o.cliente?.tel;if(t&&(!prim[t]||o.entradaYmd<prim[t]))prim[t]=o.entradaYmd});
  const vistos=ms.map(()=>new Set());
  Object.values(S.os).forEach(o=>{if(o.status==='cancelada'||!okU(o))return;const i=ix[(o.entradaYmd||'').slice(0,7)];if(i==null)return;r.os[i]++;r.pares[i]+=o.itens.length;r.vend[i]+=o.total;
    const t=o.cliente?.tel||o.id;if(!vistos[i].has(t)){vistos[i].add(t);if((prim[t]||o.entradaYmd).slice(0,7)===ms[i])r.novos[i]++;else r.recorr[i]++}
    o.itens.forEach(it=>it.servicos.forEach(s=>{const c=s.cat||'Outros';(r.cat[c]=r.cat[c]||z())[i]+=s.preco||0}))});
  return r}
function htmlEvolucao(M){const k=S.relEvo||'rec';const labels=M.ms.map(m=>({l:rotMes(m).replace('/',' de 20'),s:rotMes(m)}));const hl=M.ms.length-1;
  const op={rec:['Recebido',M.rec,brl,'var(--ytx)'],pares:['Pares recebidos',M.pares,v=>v+' pares',corS(0)],tk:['Ticket médio',M.os.map((n,i)=>n?Math.round(M.vend[i]/n):0),brl,corS(2)]}[k];
  const atual=op[1][hl],ant=op[1][hl-1];
  return `<div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">Evolução mês a mês${Q('Últimos 12 meses, sem depender do período escolhido acima. O mês atual (destacado) ainda está em andamento.')}</h3><div class="subtabs" style="margin:0">${[['rec','Recebido'],['pares','Pares'],['tk','Ticket médio']].map(([a,n])=>`<button class="btn s ${k===a?'p':''}" data-act="relEvo" data-k="${a}">${n}</button>`).join('')}</div></div>
   <p class="note" style="margin:6px 0 10px">${op[0]} em ${rotMes(M.ms[hl])}: <b>${op[2](atual)}</b>${ant?` · ${rotMes(M.ms[hl-1])}: ${op[2](ant)}`:''}</p>
   ${colunas({labels,series:[{nome:op[0],cor:op[3],vals:op[1]}],fmt:op[2],destaque:hl})}`}
function htmlResultado(M,un){const liq=M.rec.map((v,i)=>v-M.taxa[i]);const res=liq.map((v,i)=>v-M.desp[i]);const labels=M.ms.map(m=>({l:rotMes(m),s:rotMes(m)}));const i=M.ms.length-1;
  return `<h3>Receitas e despesas por mês${Q(un==='todas'?'Recebido já sem as taxas da maquininha, despesas lançadas no Financeiro (todas as unidades, inclusive a Central de Operações) e o resultado do mês.':'Recebido da loja já sem as taxas e despesas lançadas para esta loja. As despesas da Central de Operações não estão rateadas aqui.')}</h3>
   <p class="note" style="margin:0 0 10px">Resultado em ${rotMes(M.ms[i])}: <b class="${res[i]<0?'late':''}">${brl(res[i])}</b> · últimos 12 meses: <b class="${res.reduce((a,b)=>a+b,0)<0?'late':''}">${brl(res.reduce((a,b)=>a+b,0))}</b></p>
   ${colunas({labels,series:[{nome:'Receita líquida',cor:corS(0),vals:liq},{nome:'Despesas',cor:corS(1),vals:M.desp}],modo:'group',fmt:brl,linha:{nome:'Resultado',cor:'var(--ink)',vals:res},destaque:i})}`}
function htmlClientesMes(M){const labels=M.ms.map(m=>({l:rotMes(m),s:rotMes(m)}));const i=M.ms.length-1;const tot=M.novos.map((v,k)=>v+M.recorr[k]);const p=k=>tot[k]?Math.round(M.recorr[k]/tot[k]*100):0;
  return `<h3>Clientes novos e recorrentes${Q('Clientes diferentes atendidos em cada mês. Novo = primeira OS da vida no Ateliê; recorrente = já tinha vindo antes.')}</h3>
   <p class="note" style="margin:0 0 10px">Recorrência em ${rotMes(M.ms[i])}: <b>${p(i)}%</b> dos clientes já tinham vindo antes</p>
   ${colunas({labels,series:[{nome:'Novos',cor:corS(0),vals:M.novos},{nome:'Recorrentes',cor:corS(2),vals:M.recorr}],modo:'stack',fmt:v=>v+' cliente(s)',destaque:i,rodape:k=>`Recorrência: ${p(k)}%`})}`}
function htmlMix(M){const cs=Object.entries(M.cat).map(([c,v])=>[c,v,v.reduce((a,b)=>a+b,0)]).sort((a,b)=>b[2]-a[2]);if(!cs.length)return '<h3>Mix de serviços por mês</h3><p class="empty">Sem OS nos últimos 12 meses.</p>';
  const top=cs.slice(0,7);const outras=cs.slice(7);const series=top.map(([c,v],k)=>({nome:c,cor:corS(k),vals:v}));if(outras.length)series.push({nome:'Outras',cor:corS(-1),vals:M.ms.map((_,i)=>outras.reduce((a,x)=>a+x[1][i],0))});
  const labels=M.ms.map(m=>({l:rotMes(m),s:rotMes(m)}));
  return `<h3>Mix de serviços por mês${Q('Valor vendido em OS por categoria de serviço, mês a mês. Mostra se os serviços de maior valor estão crescendo.')}</h3>${colunas({labels,series,modo:'stack',fmt:brl,destaque:M.ms.length-1})}`}

/* ============ CLIENTES ============ */
function baseClientes(){return memo('baseClientes|'+[].join('|'),()=>baseClientes_())}
function baseClientes_(){const m={};
  Object.values(S.clis||{}).forEach(c=>{if(c.tel)m[c.tel]={tel:c.tel,nome:c.nome||'',cpf:c.cpf||'',email:c.email||'',primeira:c.primeira||'',ultima:c.ultima||'',os:[]}});
  Object.values(S.os).forEach(o=>{const t=o.cliente?.tel;if(!t)return;const c=m[t]=m[t]||{tel:t,nome:o.cliente.nome||'',cpf:o.cliente.cpf||'',email:o.cliente.email||'',primeira:'',ultima:'',os:[]};c.os.push(o);
    if(!c.cpf&&o.cliente.cpf)c.cpf=o.cliente.cpf;if(!c.email&&o.cliente.email)c.email=o.cliente.email});
  Object.values(m).forEach(c=>{const vs=c.os.filter(o=>o.status!=='cancelada');c.qtd=vs.length;c.gasto=vs.reduce((a,o)=>a+o.total,0);c.pares=vs.reduce((a,o)=>a+o.itens.length,0);
    const ds=vs.map(o=>o.entradaYmd).filter(Boolean).sort();if(ds.length){if(!c.primeira||ds[0]<c.primeira)c.primeira=ds[0];if(!c.ultima||ds[ds.length-1]>c.ultima)c.ultima=ds[ds.length-1]}
    const lj={};vs.forEach(o=>lj[o.unidade]=(lj[o.unidade]||0)+1);c.loja=Object.entries(lj).sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
    c.aberto=c.os.filter(o=>o.status==='aberta').reduce((a,o)=>a+saldo(o),0);c.abertas=c.os.filter(o=>o.status==='aberta').length;
    const ult=vs.slice().sort((a,b)=>a.entrada<b.entrada?1:-1)[0];if(ult?.cliente?.nome)c.nome=c.nome||ult.cliente.nome});
  return Object.values(m)}
const semNum=s=>(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
function vClientes(){if(!S.cliSub){S.cliSub=true;subCol('clientes','clis')}
  const fu=filtroUnid();const todos=baseClientes().filter(c=>!fu||fu==='todas'||c.os.some(o=>o.unidade===fu));const h=hoje();const ini=mesAtual()+'-01';
  const d90=(()=>{const d=fromYmd(h);d.setDate(d.getDate()-90);return ymd(d)})();
  const novosMes=todos.filter(c=>c.primeira>=ini).length;const ativos=todos.filter(c=>c.qtd>0);const recorr=ativos.filter(c=>c.qtd>1).length;const sumidos=ativos.filter(c=>c.ultima&&c.ultima<d90).length;
  const q=semNum(S.cliQ||'').trim();const qd=digits(S.cliQ||'');
  let l=todos.filter(c=>!q||semNum(c.nome).includes(q)||(qd.length>=3&&(c.tel.includes(qd)||(c.cpf||'').includes(qd)))||(c.email||'').toLowerCase().includes(q));
  const ord=S.cliOrd||'recentes';
  const PRE={recentes:{k:'ultima',d:-1},os:{k:'os',d:-1},valor:{k:'total',d:-1},nome:{k:'nome',d:1},sumidos:{k:'ultima',d:1}};
  const so=S.cliSort||PRE[ord]||PRE.recentes;
  const V={nome:c=>c.nome||'',tel:c=>c.tel||'',desde:c=>c.primeira||'',ultima:c=>c.ultima||'',os:c=>c.qtd,total:c=>c.gasto,loja:c=>S.unid[c.loja]?.nome||''}[so.k]||(c=>c.ultima||'');
  l.sort((a,b)=>{const x=V(a),y=V(b);if(x===''&&y!=='')return 1;if(y===''&&x!=='')return -1;const r=typeof x==='number'?x-y:String(x).localeCompare(String(y),'pt-BR');return r*so.d||(b.ultima||'').localeCompare(a.ultima||'')});
  if(ord==='sumidos')l=l.filter(c=>c.qtd>0&&c.ultima<d90);
  const thc=(k,n,cls='')=>{const on=so.k===k;return `<th class="srt${cls?' '+cls:''}${on?' on':''}" aria-sort="${on?(so.d>0?'ascending':'descending'):'none'}"><button type="button" data-act="cliSort" data-k="${k}">${n}<svg class="sa" viewBox="0 0 10 14" aria-hidden="true"><path class="up" d="M2 5.5 5 2.5 8 5.5"/><path class="dn" d="M2 8.5 5 11.5 8 8.5"/></svg></button></th>`};
  const lim=S.cliLim||60;const vis=l.slice(0,lim);
  return `<div><h1 style="margin:0">Clientes</h1><p class="pg-sub">Todos os clientes das lojas, montados a partir das OS. Clique num cliente para ver toda a movimentação dele. O seletor de unidade no topo mostra só quem já foi àquela loja.</p></div>
  <div class="kgrid">
   <div class="kpi"><span>Clientes${Q('Clientes diferentes (pelo celular) com pelo menos um cadastro ou OS.')}</span><b>${todos.length}</b></div>
   <div class="kpi b"><span>Novos no mês${Q('Clientes cuja primeira OS foi neste mês.')}</span><b>${novosMes}</b></div>
   <div class="kpi g"><span>Voltaram${Q('Clientes com duas OS ou mais, sobre o total de clientes atendidos.')}</span><b>${ativos.length?Math.round(recorr/ativos.length*100)+'%':'—'}</b><span class="sub">${recorr} com 2 OS ou mais</span></div>
   <div class="kpi o"><span>Sem voltar há 90 dias${Q('Clientes cuja última OS foi há mais de 90 dias. Bons para uma mensagem de reativação.')}</span><b>${sumidos}</b></div>
  </div>
  <div class="card"><div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><input id="cliQ" type="search" placeholder="Buscar por nome, celular, CPF ou e-mail" value="${esc(S.cliQ||'')}" style="flex:1;min-width:220px" autocomplete="off">
   <div class="subtabs" style="margin:0">${[['recentes','Mais recentes'],['os','Mais OS'],['valor','Maior valor'],['nome','Nome'],['sumidos','Sem voltar 90+ dias']].map(([k,n])=>`<button class="btn s ${ord===k&&(!S.cliSort||k==='sumidos')?'p':''}" data-act="cliOrd" data-k="${k}">${n}</button>`).join('')}</div></div>
   <p class="note" style="margin:10px 0 0">${l.length} cliente(s)${q?' encontrados':''}</p>
   ${vis.length?`<table class="stack cm cli-t"><thead><tr>${thc('nome','Cliente')}${thc('tel','WhatsApp')}${thc('desde','Cliente desde')}${thc('ultima','Última visita')}${thc('os','OS','num')}${thc('total','Total','num')}${thc('loja','Loja')}</tr></thead><tbody>${vis.map(c=>`<tr class="click" data-cli="${esc(c.tel)}"><td data-l="Cliente"><b>${esc(c.nome||'Sem nome')}</b>${c.abertas?` <span class="chip c-pronto">${c.abertas} em aberto</span>`:''}</td><td data-l="WhatsApp">${esc(fone(c.tel))}</td><td data-l="Desde">${c.primeira?br(c.primeira):'—'}</td><td data-l="Última" class="${c.ultima&&c.ultima<d90?'late':''}">${c.ultima?br(c.ultima):'—'}</td><td data-l="OS" class="num">${c.qtd}</td><td data-l="Total" class="num">${brl(c.gasto)}</td><td data-l="Loja">${esc(S.unid[c.loja]?.nome||'—')}</td></tr>`).join('')}</tbody></table>${l.length>lim?`<p style="text-align:center;margin:12px 0 0"><button class="btn" data-act="cliMais">Mostrar mais ${Math.min(60,l.length-lim)}</button></p>`:''}`:`<p class="empty">${q?'Nenhum cliente encontrado.':'Ainda não há clientes. Eles entram aqui ao salvar a primeira OS de cada um.'}</p>`}</div>`}
function htmlCliente(tel){const c=baseClientes().find(x=>x.tel===tel);if(!c)return '<h2>Cliente</h2><p class="empty">Cliente não encontrado.</p>';
  const vs=c.os.filter(o=>o.status!=='cancelada');const os=c.os.slice().sort((a,b)=>a.entrada<b.entrada?1:-1);
  const cats={};vs.forEach(o=>o.itens.forEach(it=>it.servicos.forEach(s=>{const k=s.cat||'Outros';cats[k]=(cats[k]||0)+(s.preco||0)})));
  const marcas={};vs.forEach(o=>o.itens.forEach(it=>{if(it.marca)marcas[it.marca]=(marcas[it.marca]||0)+1}));
  const pagEnt=vs.filter(o=>o.pagEntrada==='total'||o.pagEntrada==='parcial').length;
  const intervalos=[];const dd=vs.map(o=>o.entradaYmd).filter(Boolean).sort();for(let i=1;i<dd.length;i++)intervalos.push(diasEntre(dd[i-1],dd[i]));const freq=intervalos.length?Math.round(intervalos.reduce((a,b)=>a+b,0)/intervalos.length):null;
  const ed=S.cliEd===tel;
  const st={aberta:'Em andamento',entregue:'Entregue',cancelada:'Cancelada'};
  return `<div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px;padding-right:84px"><div><h2 style="margin:0">${esc(c.nome||'Sem nome')}</h2><p class="note" style="margin:4px 0 0">Cliente desde ${c.primeira?br(c.primeira):'—'} · última visita ${c.ultima?br(c.ultima):'—'}${S.unid[c.loja]?` · costuma ir ao ${esc(S.unid[c.loja].nome)}`:''}</p></div>
   <div class="row" style="gap:6px"><a class="btn s wa" href="${esc(waLink(c.tel,''))}" target="_blank" rel="noopener">WhatsApp</a>${ed?'':'<button class="btn s" data-act="cliEditar">Editar dados</button>'}</div></div>
  ${ed?`<form id="cliForm" class="card" style="margin-top:12px"><div class="grid"><label><span>Nome${REQ}</span><input id="ceNome" value="${esc(c.nome)}" maxlength="120" required></label><label>CPF ou CNPJ<input id="ceCpf" value="${esc(c.cpf?fmtDoc(c.cpf):'')}" inputmode="numeric"></label><label>E-mail<input id="ceEmail" type="email" value="${esc(c.email||'')}"></label></div>${S.cliErr?`<p class="err">${esc(S.cliErr)}</p>`:''}<p class="row" style="margin:12px 0 0;gap:8px"><button class="btn p" type="submit">Salvar</button><button type="button" class="btn" data-act="cliCancelar">Cancelar</button></p><p class="note" style="margin:8px 0 0">O celular é a identificação do cliente e não muda aqui. As OS antigas continuam com o nome que tinham na época.</p></form>`:
  `<p class="note" style="margin:10px 0 0">WhatsApp <b>${esc(fone(c.tel))}</b>${c.cpf?` · CPF/CNPJ <b>${esc(fmtDoc(c.cpf))}</b>`:''}${c.email?` · <b>${esc(c.email)}</b>`:''}</p>`}
  <div class="kgrid" style="margin-top:14px">
   <div class="kpi y"><span>Total gasto</span><b>${brl(c.gasto)}</b><span class="sub">${c.qtd} OS · ${c.pares} pares</span></div>
   <div class="kpi"><span>Ticket médio</span><b>${c.qtd?brl(Math.round(c.gasto/c.qtd)):'—'}</b></div>
   <div class="kpi b"><span>Volta a cada</span><b>${freq!=null?freq+' dias':'—'}</b><span class="sub">${freq!=null?'em média':'só uma visita'}</span></div>
   <div class="kpi ${c.aberto?'red':'g'}"><span>Em aberto agora</span><b>${brl(c.aberto)}</b><span class="sub">${c.abertas} OS em andamento</span></div>
  </div>
  <div class="g2" style="margin-top:4px"><div class="card"><h3>O que ele mais faz</h3>${Object.keys(cats).length?hbars(Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([l,v])=>({l,v})),brl):'<p class="empty">—</p>'}</div>
   <div class="card"><h3>Perfil</h3><p style="margin:0 0 6px">Marcas: <b>${Object.entries(marcas).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([m,n])=>`${esc(m)} (${n})`).join(', ')||'—'}</b></p><p style="margin:0 0 6px">Paga na entrada: <b>${vs.length?Math.round(pagEnt/vs.length*100)+'% das OS':'—'}</b></p><p style="margin:0">Pediu nota fiscal: <b>${vs.filter(o=>o.nf?.precisa).length} vez(es)</b></p></div></div>
  <div class="card"><h3>Movimentação</h3><div class="tl">${os.map(o=>`<div class="tl-i click" data-os="${esc(o.id)}"><span class="tl-dot ${o.status==='cancelada'?'x':o.status==='aberta'?'ab':''}"></span><div class="tl-c"><div class="row" style="justify-content:space-between;gap:8px"><b>${br(o.entradaYmd)} · ${esc(o.numFmt)}</b><b>${brl(o.total)}</b></div>
   <div class="sub">${esc(S.unid[o.unidade]?.nome||'')} · ${st[o.status]||o.status}${o.status==='aberta'&&saldo(o)?` · falta receber ${brl(saldo(o))}`:''}</div>
   <div>${o.itens.map(it=>`${esc(descItem(it))}: ${esc(it.servicos.map(s=>s.nome).join(' + '))}`).join('<br>')}</div></div></div>`).join('')||'<p class="empty">Sem OS.</p>'}</div></div>`}
async function salvarCli(tel){const nome=($('#ceNome')?.value||'').trim();const cpf=digits($('#ceCpf')?.value||'');const email=($('#ceEmail')?.value||'').trim().toLowerCase();S.cliErr='';
  if(nome.length<2)S.cliErr='Informe o nome.';else if(cpf&&!(cpf.length===11?cpfOk(cpf):cpf.length===14))S.cliErr='CPF ou CNPJ inválido.';else if(email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))S.cliErr='E-mail inválido.';
  if(S.cliErr){renderModal();return}
  const ex=S.clis?.[tel];const d={nome,cpf,email,tel};const ok=ex?await w('clientes/'+tel,d,'update'):await w('clientes/'+tel,{...d,primeira:baseClientes().find(x=>x.tel===tel)?.primeira||hoje(),qtd:0},'set');
  if(ok){S.cliEd=null;if(S.clis){S.clis[tel]={...(S.clis[tel]||{}),...d}}toast('Dados do cliente salvos.')}renderModal()}

function vRelatorios(){
  const [ini,fim]=periodo();const un=S.unitSel;const inP=d=>d&&d>=ini&&d<=fim;const okU=o=>un==='todas'||o.unidade===un;
  const osP=Object.values(S.os).filter(o=>inP(o.entradaYmd)&&o.status!=='cancelada'&&okU(o));
  const canc=Object.values(S.os).filter(o=>inP(o.entradaYmd)&&o.status==='cancelada'&&okU(o)).length;
  const lanc=lancamentos(inP,un);const receb=lanc.reduce((a,l)=>a+l.valor,0),taxa=lanc.reduce((a,l)=>a+l.taxa,0);
  const pares=osP.reduce((a,o)=>a+o.itens.length,0);const vendido=osP.reduce((a,o)=>a+o.total,0);const desc=osP.reduce((a,o)=>a+(o.desconto||0),0),subt=osP.reduce((a,o)=>a+(o.subtotal||0),0);
  // prazo
  let noPrazo=0,comPronto=0,somaDias=0;
  Object.values(S.os).forEach(o=>{if(!okU(o)||o.status==='cancelada')return;const u=S.unid[o.unidade];o.itens.forEach(it=>{const r=readyDate(it,uv(it,u));if(r&&inP(r)){comPronto++;if(r<=it.prev)noPrazo++;somaDias+=diasEntre(o.entradaYmd,r)}})});
  const pct=comPronto?Math.round(noPrazo/comPronto*100):null;
  const dias=diasDo(ini,fim);const porDiaP={},porDiaR={};osP.forEach(o=>porDiaP[o.entradaYmd]=(porDiaP[o.entradaYmd]||0)+o.itens.length);lanc.forEach(l=>porDiaR[l.data]=(porDiaR[l.data]||0)+l.valor);
  const serv={};osP.forEach(o=>o.itens.forEach(it=>it.servicos.forEach(s=>{const k=s.nome;serv[k]=serv[k]||{n:0,v:0,cat:s.cat};serv[k].n++;serv[k].v+=s.preco||0})));
  const cats={};Object.values(serv).forEach(s=>cats[s.cat]=(cats[s.cat]||0)+s.v);
  const formas=porForma(lanc);
  const dsem=[0,0,0,0,0,0,0],dcnt=[0,0,0,0,0,0,0];dias.forEach(d=>{const w=fromYmd(d).getDay();dcnt[w]++;dsem[w]+=porDiaP[d]||0});
  // clientes
  const primeira={};Object.values(S.os).filter(o=>o.status!=='cancelada').forEach(o=>{const t=o.cliente?.tel;if(t&&(!primeira[t]||o.entradaYmd<primeira[t]))primeira[t]=o.entradaYmd});
  const cli={};osP.forEach(o=>{const t=o.cliente?.tel||o.id;cli[t]=cli[t]||{nome:o.cliente?.nome,v:0,n:0,t};cli[t].v+=o.total;cli[t].n++});
  const nCli=Object.keys(cli).length;const novos=Object.keys(cli).filter(t=>inP(primeira[t])).length;
  const porUn=un==='todas'?Object.values(S.unid).filter(u=>u.tipo!=='central').map(u=>{const os=osP.filter(o=>o.unidade===u.id);const l=lanc.filter(x=>x.unidade===u.id);let np=0,cp=0;Object.values(S.os).forEach(o=>{if(o.unidade!==u.id||o.status==='cancelada')return;o.itens.forEach(it=>{const r=readyDate(it,uv(it,u));if(r&&inP(r)){cp++;if(r<=it.prev)np++}})});
    return {u,os:os.length,pares:os.reduce((a,o)=>a+o.itens.length,0),rec:l.reduce((a,x)=>a+x.valor,0),tk:os.length?Math.round(os.reduce((a,o)=>a+o.total,0)/os.length):0,pct:cp?Math.round(np/cp*100):null}}):[];
  const DS=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
  const nd=dias.length;const pf=fromYmd(ini);pf.setDate(pf.getDate()-1);const pi=new Date(pf);pi.setDate(pi.getDate()-(nd-1));const ant=metricas(ymd(pi),ymd(pf),un);
  const M=mensal(un);
  const faltaP=osP.reduce((a,o)=>a+saldo(o),0);const J=jornada(inP,un);
  const idsP=new Set(osP.map(o=>o.id));const cxP=lanc.filter(l=>l.osId&&idsP.has(l.osId)).reduce((a,l)=>a+l.valor,0),cxAnt=lanc.filter(l=>l.osId&&!idsP.has(l.osId)).reduce((a,l)=>a+l.valor,0),cxBal=lanc.filter(l=>l.vendaId).reduce((a,l)=>a+l.valor,0);
  return `<div class="row" style="justify-content:space-between;align-items:flex-end"><h1 style="margin:0">Relatórios${un!=='todas'?' · '+esc(S.unid[un]?.nome):''}</h1>
   <div class="row"><div class="subtabs" style="margin:0">${[['1','Hoje'],['7','7 dias'],['30','30 dias'],['90','90 dias'],['mes','Mês'],['custom','Escolher datas']].map(([k,n])=>`<button class="btn s ${(S.relP||'30')===k?'p':''}" data-act="relP" data-p="${k}">${n}</button>`).join('')}</div>${(S.relP||'30')==='mes'?`<input type="month" id="relMes" value="${esc(S.relMes||mesAtual())}" style="width:auto">`:''}${S.relP==='custom'?`<label style="width:auto">De<input type="date" id="relIni" value="${esc(ini)}"></label><label style="width:auto">Até<input type="date" id="relFim" value="${esc(fim)}" max="${hoje()}"></label>`:''}</div></div>
  <p class="note">${br(ini)} a ${br(fim)} · ${dias.length} dias · as setas comparam com ${br(ymd(pi))} a ${br(ymd(pf))}</p>
  <div class="kgrid kg-rel">
   <div class="kpi y"><span>Entrou no caixa${Q('Todo o dinheiro que entrou no período, pela data do pagamento: pagamentos de OS (de qualquer data) e vendas no balcão. Valor antes das taxas da maquininha.')}</span><b>${brl(receb)}</b>${delta(receb,ant.rec)}<span class="sub" style="color:inherit">taxas ${brl(taxa)}</span></div>
   <div class="kpi"><span>Serviços contratados${Q('Quanto valem os serviços das OS que entraram no período, pela data em que o cliente deixou o tênis, já com desconto. Não é dinheiro no caixa: parte o cliente paga depois, quando vem buscar.')}</span><b>${brl(vendido)}</b>${delta(vendido,ant.vend)}<span class="sub">${osP.length} OS · ${pares} pares · falta receber ${brl(faltaP)}</span></div>
   <div class="kpi"><span>Jornada do cliente${Q('Em média, quantos dias o cliente leva entre deixar o tênis e buscar (e pagar). Conta as OS retiradas no período. Detalhes no quadro Jornada do cliente, mais abaixo.')}</span><b>${J.n?fdias(J.mRet):'—'}</b>${delta(J.n?J.mRet:null,ant.jor,{inv:true})}<span class="sub">${J.n?`${J.n} OS retiradas · metade em até ${fdias(J.medRet)}`:'nenhuma OS retirada no período'}</span></div>
   <div class="kpi"><span>Ticket médio${Q('Valor médio por OS e por par no período.')}</span><b>${osP.length?brl(Math.round(vendido/osP.length)):'—'}</b>${delta(osP.length?vendido/osP.length:null,ant.tk)}<span class="sub">${pares?brl(Math.round(vendido/pares))+' por par':''}</span></div>
   <div class="kpi ${pct!=null&&pct<85?'red':'n'}"><span>Entregues no prazo${Q('Dos pares que ficaram prontos para o cliente no período, quantos ficaram prontos até a data prometida.')}</span><b>${pct==null?'—':pct+'%'}</b>${delta(pct,ant.pct,{pp:true})}<span class="sub" style="color:inherit">${comPronto} pares · média ${comPronto?Math.round(somaDias/comPronto):'—'} dias</span></div>
   <div class="kpi"><span>Descontos${Q('Total de descontos dados nas OS do período e o peso sobre o valor de tabela.')}</span><b>${brl(desc)}</b><span class="sub">${subt?(desc/subt*100).toFixed(1).replace('.',',')+'% da tabela':''}${canc?` · ${canc} cancelada(s)`:''}</span></div>
   <div class="kpi"><span>Clientes${Q('Clientes diferentes atendidos no período. Novos = primeira OS no período; recorrentes já tinham vindo antes.')}</span><b>${nCli}</b>${delta(nCli,ant.cli)}<span class="sub">${novos} novos · ${nCli-novos} recorrentes</span></div>
   ${(()=>{const modo=o=>o.pagEntrada||((o.pagamentos||[]).some(p=>p.momento==='entrada')?(((o.pagamentos||[]).filter(p=>p.momento==='entrada').reduce((a,p)=>a+p.valor,0)>=o.total)?'total':'parcial'):'retirada');const tt=osP.filter(o=>modo(o)==='total').length,pp=osP.filter(o=>modo(o)==='parcial').length;const pc=osP.length?Math.round((tt+pp)*100/osP.length):null;
     return `<div class="kpi g"><span>Pagaram na entrada${Q('OS do período em que o cliente pagou alguma coisa ao deixar o tênis. "Tudo" = quitou na entrada; "parte" = deu um sinal.')}</span><b>${pc==null?'—':pc+'%'}</b><span class="sub">${tt} pagaram tudo · ${pp} deram parte</span></div>`})()}</div>
  <div class="card como-ler"><h3>Caixa × serviços contratados: por que os números não batem</h3>
   <p>O <b>caixa</b> conta pela <b>data do pagamento</b>. Os <b>serviços contratados</b> contam pela <b>data em que o cliente deixou o tênis</b>. Uma OS aberta no dia 28 e paga no dia 3 entra nos serviços de um mês e no caixa do outro.</p>
   <div class="cl-g"><div><span>Do caixa do período (${brl(receb)})</span>
    <p>${brl(cxP)} de OS que entraram no período</p><p>${brl(cxAnt)} de OS que entraram antes (o cliente buscou agora)</p><p>${brl(cxBal)} de vendas no balcão</p></div>
    <div><span>Dos serviços contratados (${brl(vendido)})</span>
    <p>${brl(vendido-faltaP)} já pagos (na entrada ou na retirada)</p><p>${brl(faltaP)} ainda a receber</p>${desc?`<p>${brl(desc)} de desconto já descontado</p>`:''}</div></div></div>
  <div class="card">${htmlJornada(J)}</div>
  <div class="card">${htmlEvolucao(M)}</div>
  <div class="g2"><div class="card">${htmlResultado(M,un)}</div><div class="card">${htmlClientesMes(M)}</div></div>
  <div class="card"><h3>Tempo em cada etapa${Q('Quanto tempo, em média, os pares ficam em cada etapa: do box até sair para a central, na ida, em serviço, na volta e esperando o cliente. Conta os pares que terminaram a etapa no período. Depende de cada etapa ser marcada no sistema na hora em que acontece.')}</h3>${htmlTempos(temposEtapas(inP,un),un)}</div>
  <div class="g2"><div class="card"><h3>Prontos esperando o cliente · agora${Q('Situação de agora, sem depender do período: pares prontos na loja que o cliente ainda não buscou, por tempo de espera, com o valor ainda a receber dessas OS.')}</h3>${htmlAging(un)}</div><div class="card">${htmlMix(M)}</div></div>
  <div class="g2"><div class="card"><h3>Pares recebidos por dia${Q('Quantidade de pares que entraram em cada dia. Passe o mouse sobre a coluna para ver o dia e o valor.')}</h3>${vbars(dias.map(d=>({d,v:porDiaP[d]||0})),v=>v===1?'1 par':v+' pares')}</div>
   <div class="card"><h3>Recebido por dia${Q('Valor que entrou em cada dia, somando todas as formas de pagamento. Passe o mouse sobre a coluna para ver o dia e o valor.')}</h3>${vbars(dias.map(d=>({d,v:porDiaR[d]||0})),brl,'light-dark(var(--n),#7f9cff)')}</div></div>
  ${porUn.length?`<div class="card"><h3>Comparativo por box${Q('Desempenho de cada box no período. Prazo = % de pares prontos até a data prometida.')}</h3><table class="stack cm"><thead><tr><th>Box</th><th class="num">OS</th><th class="num">Pares</th><th class="num">Recebido</th><th class="num">Ticket médio</th><th class="num">No prazo</th></tr></thead><tbody>${porUn.map(r=>`<tr><td><b>${esc(r.u.nome)}</b>${r.u.ativa===false?' <span class="sub">(inativa)</span>':''}</td><td class="num">${r.os}</td><td class="num">${r.pares}</td><td class="num">${brl(r.rec)}</td><td class="num">${r.tk?brl(r.tk):'—'}</td><td class="num ${r.pct!=null&&r.pct<85?'late':''}">${r.pct==null?'—':r.pct+'%'}</td></tr>`).join('')}</tbody></table></div>`:''}
  <div class="g2"><div class="card"><h3>Serviços mais vendidos${Q('Os 10 serviços com maior valor vendido nas OS do período, com a quantidade.')}</h3>${Object.keys(serv).length?hbars(Object.entries(serv).sort((a,b)=>b[1].v-a[1].v).slice(0,10).map(([k,s])=>({l:k,sub:s.n+'×',v:s.v})),brl):'<p class="empty">Sem OS no período.</p>'}</div>
   <div class="card"><h3>Receita por categoria${Q('Valor vendido em OS por categoria de serviço.')}</h3>${Object.keys(cats).length?hbars(Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([k,v])=>({l:k,v})),brl):'<p class="empty">Sem OS no período.</p>'}
    <h3 style="margin-top:16px">Formas de pagamento${Q('Como os clientes pagaram no período e quanto ficou de taxa.')}</h3>${Object.keys(formas).length?hbars(Object.entries(formas).sort((a,b)=>b[1].v-a[1].v).map(([k,v])=>({l:k,sub:'taxa '+brl(v.t),v:v.v})),brl):'<p class="empty">Sem recebimentos.</p>'}</div></div>
  <div class="g2"><div class="card"><h3>Movimento por dia da semana${Q('Média de pares recebidos em cada dia da semana no período. Ajuda a planejar a escala da equipe.')}</h3>${hbars([1,2,3,4,5,6,0].map(w=>({l:DS[w],v:dcnt[w]?Math.round(dsem[w]/dcnt[w]*10)/10:0})),v=>String(v).replace('.',',')+' pares')}</div>
   <div class="card"><h3>Melhores clientes${Q('Clientes com maior valor em OS no período.')}</h3>${nCli?`<table><tbody>${Object.values(cli).sort((a,b)=>b.v-a.v).slice(0,8).map(c=>`<tr><td>${esc(c.nome)}<div class="sub">${esc(fone(c.t))} · ${c.n} OS</div></td><td class="num">${brl(c.v)}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Sem OS no período.</p>'}</div></div>
  <div class="card"><h3>Movimento por dia e hora${Q('Quantas OS foram abertas em cada dia da semana e faixa de horário no período. Quanto mais escura a célula, mais movimento. Use para montar a escala dos atendentes.')}</h3>${htmlCalor(osP)}</div>
  <div class="card"><h3>Por atendente${Q('OS abertas no período por quem registrou no sistema: quantidade, valor, ticket médio, descontos dados (e o peso sobre o valor de tabela) e quantos clientes pagaram algo na entrada.')}</h3>${htmlAtendentes(osP)}</div>${papel()==='dono'?htmlDescontos(osP):''}`}
/* jornada do cliente: dias entre deixar o tênis, ficar pronto, buscar e quitar. Base: OS retiradas (entregues) no período */
const fdias=v=>v==null?'—':(v<1&&v>0?'menos de 1 dia':(Math.round(v*10)/10).toString().replace('.',',')+(Math.round(v*10)/10===1?' dia':' dias'));
function mediana(a){if(!a.length)return null;const b=[...a].sort((x,y)=>x-y);const m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2}
// data em que o cliente buscou: entregueEm da OS ou, se faltar, a última marcação "entregue" dos pares
function dataRetirada(o){if(o.entregueEm)return ymdOf(o.entregueEm);const e=o.itens.flatMap(it=>(it.hist||[]).filter(h=>h.e==='entregue').map(h=>h.em)).sort().pop();return e?ymdOf(e):null}
function jornada(inP,un){const L=[];
  for(const o of Object.values(S.os)){if(o.status!=='entregue'||(un!=='todas'&&o.unidade!==un))continue;const ret=dataRetirada(o);if(!ret||!inP(ret))continue;
    const ent=o.entradaYmd;const u0=S.unid[o.unidade];let pr=null;let todosProntos=true;
    o.itens.forEach(it=>{const r=readyDate(it,uv(it,u0));if(!r)todosProntos=false;else if(!pr||r>pr)pr=r});if(!todosProntos)pr=null;
    const pags=o.pagamentos||[];const quit=somaPag(o)>=o.total&&pags.length?pags.map(p=>ymdOf(p.em)).sort().pop():null;
    const vc={};o.itens.forEach(it=>it.servicos.forEach(sv=>vc[sv.cat]=(vc[sv.cat]||0)+(sv.preco||0)));const cat=Object.entries(vc).sort((a,b)=>b[1]-a[1])[0]?.[0]||'—';
    L.push({o,cat,dRet:Math.max(0,diasEntre(ent,ret)),dPr:pr?Math.max(0,diasEntre(ent,pr)):null,dEsp:pr?Math.max(0,diasEntre(pr,ret)):null,dQuit:quit?Math.max(0,diasEntre(ent,quit)):null,entrada:pags.some(p=>p.momento==='entrada'),atraso:o.itens.some(it=>{const r=readyDate(it,uv(it,u0));return r&&it.prev&&r>it.prev})})}
  const md=k=>{const v=L.map(x=>x[k]).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
  return {L,n:L.length,mRet:md('dRet'),medRet:mediana(L.map(x=>x.dRet)),mPr:md('dPr'),nPr:L.filter(x=>x.dPr!=null).length,mEsp:md('dEsp'),mQuit:md('dQuit'),nQuit:L.filter(x=>x.dQuit!=null).length,nEnt:L.filter(x=>x.entrada).length}}
function htmlJornada(J){const Qj='Da data em que o cliente deixou o tênis até a data em que veio buscar, contando as OS retiradas no período. "Até ficar pronto" e "esperando o cliente" só aparecem nas OS em que cada etapa foi marcada no sistema (as OS de talão importadas não têm a data de pronto). "Até quitar" é a data do último pagamento; quem pagou tudo na entrada quita no dia 0.';
  if(!J.n)return `<h3>Jornada do cliente${Q(Qj)}</h3><p class="empty">Nenhuma OS retirada no período.</p>`;
  const F=[['No mesmo dia',0,0],['1 a 3 dias',1,3],['4 a 7 dias',4,7],['8 a 14 dias',8,14],['15 a 30 dias',15,30],['Mais de 30 dias',31,1e9]];
  const fx=F.map(([l,a,b])=>({l,v:J.L.filter(x=>x.dRet>=a&&x.dRet<=b).length}));
  const pc={};J.L.forEach(x=>{const c=pc[x.cat]=pc[x.cat]||{n:0,s:0};c.n++;c.s+=x.dRet});
  const lenta=[...J.L].sort((a,b)=>b.dRet-a.dRet).slice(0,8);
  const st=(t,v,sub)=>`<div class="jn-s"><span>${t}</span><b>${v}</b><span class="sub">${sub}</span></div>`;
  return `<div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Jornada do cliente${Q(Qj)}</h3><button class="btn s" data-act="jornadaCSV">⬇ Planilha (CSV)</button></div>
   <p class="note">${J.n} OS retiradas no período. Em média o cliente leva <b>${fdias(J.mRet)}</b> entre deixar o tênis e buscar; metade busca em até ${fdias(J.medRet)}.</p>
   <div class="jn">${st('Deixou → buscou',fdias(J.mRet),'média de '+J.n+' OS')}${st('Deixou → ficou pronto',fdias(J.mPr),J.nPr?J.nPr+' OS com a data de pronto':'sem data de pronto')}${st('Pronto → cliente buscou',fdias(J.mEsp),J.nPr?'tempo parado na loja':'sem data de pronto')}${st('Deixou → quitou',fdias(J.mQuit),`${J.nEnt} de ${J.n} pagaram algo na entrada`)}</div>
   <div class="g2" style="margin-top:14px"><div><h4>Quanto tempo levam para buscar</h4>${hbars(fx,v=>v===1?'1 OS':v+' OS')}</div>
    <div><h4>Por tipo de serviço</h4><table class="stack cm"><thead><tr><th>Serviço principal da OS</th><th class="num">OS</th><th class="num">Média</th></tr></thead><tbody>${Object.entries(pc).sort((a,b)=>b[1].n-a[1].n).map(([k,c])=>`<tr><td class="cm-t">${esc(k)}</td><td class="num">${c.n}</td><td class="num">${fdias(c.s/c.n)}</td></tr>`).join('')}</tbody></table></div></div>
   <h4 style="margin-top:14px">As que mais demoraram</h4><table class="stack cm"><thead><tr><th>OS</th><th>Cliente</th><th>Deixou</th><th>Buscou</th><th class="num">Dias</th><th>Serviço</th></tr></thead><tbody>${lenta.map(x=>`<tr class="click" data-os="${esc(x.o.id)}"><td class="cm-t"><b>${esc(x.o.numFmt)}</b></td><td>${esc(x.o.cliente?.nome||'')}</td><td>${br(x.o.entradaYmd)}</td><td>${br(dataRetirada(x.o))}</td><td class="num ${x.dRet>14?'late':''}">${x.dRet}</td><td>${esc(x.cat)}</td></tr>`).join('')}</tbody></table>`}
async function jornadaCSV(){const [ini,fim]=periodo();const J=jornada(d=>d&&d>=ini&&d<=fim,S.unitSel);const q=v=>`"${String(v??'').replace(/"/g,'""')}"`;
  const rows=[['OS','Box','Cliente','Deixou','Ficou pronto (dias)','Buscou','Dias até buscar','Dias até quitar','Pagou na entrada','Serviço principal','Valor']];
  J.L.forEach(x=>rows.push([x.o.numFmt,S.unid[x.o.unidade]?.nome,x.o.cliente?.nome,br(x.o.entradaYmd),x.dPr??'',br(dataRetirada(x.o)),x.dRet,x.dQuit??'',x.entrada?'sim':'não',x.cat,((x.o.total||0)/100).toFixed(2).replace('.',',')]));
  await baixar(`Jornada do cliente ${br(ini).replace(/\//g,'-')} a ${br(fim).replace(/\//g,'-')}.csv`,'\ufeff'+rows.map(r=>r.map(q).join(';')).join('\r\n'))}
// relatório de descontos (só administrador): cada desconto com motivo e percentual, agrupado por motivo e por quem deu
function htmlDescontos(osP){const l=osP.filter(o=>(o.desconto||0)>0).sort((a,b)=>(b.desconto/(b.subtotal||1))-(a.desconto/(a.subtotal||1)));
  const Qd='Todas as OS do período com desconto, do maior percentual para o menor. Percentual = desconto ÷ valor de tabela da OS. Use para conferir no fim do mês se os descontos seguem a política (ex.: quem tem relação com a empresa).';
  if(!l.length)return `<div class="card"><h3>Descontos dados${Q(Qd)}</h3><p class="empty">Nenhum desconto no período.</p></div>`;
  const tot=l.reduce((a,o)=>a+o.desconto,0),sub=l.reduce((a,o)=>a+(o.subtotal||0),0);const pct=o=>o.subtotal?o.desconto/o.subtotal*100:0;const fp=v=>v.toFixed(1).replace('.',',')+'%';
  const nm=uid=>uid==='importacao'?'Talão (importada)':S.usu[uid]?.nome||S.usu[uid]?.email||'—';
  const porMot={};l.forEach(o=>{const k=(o.motivoDesc||'Sem motivo').trim()||'Sem motivo';const x=porMot[k]=porMot[k]||{n:0,v:0,s:0};x.n++;x.v+=o.desconto;x.s+=o.subtotal||0});
  const porQuem={};l.forEach(o=>{const k=nm(o.criadoPor);const x=porQuem[k]=porQuem[k]||{n:0,v:0,s:0};x.n++;x.v+=o.desconto;x.s+=o.subtotal||0});
  const resumo=(g,t)=>`<table class="stack cm"><thead><tr><th>${t}</th><th class="num">OS</th><th class="num">Desconto</th><th class="num">% médio</th></tr></thead><tbody>${Object.entries(g).sort((a,b)=>b[1].v-a[1].v).map(([k,x])=>`<tr><td class="cm-t">${esc(k)}</td><td class="num">${x.n}</td><td class="num">${brl(x.v)}</td><td class="num">${fp(x.s?x.v/x.s*100:0)}</td></tr>`).join('')}</tbody></table>`;
  return `<div class="card"><h3>Descontos dados${Q(Qd)}</h3><p class="note">${l.length} OS com desconto · total ${brl(tot)} · ${fp(sub?tot/sub*100:0)} do valor de tabela dessas OS. Só administradores veem este quadro.</p>
   <div class="g2"><div>${resumo(porMot,'Motivo')}</div><div>${resumo(porQuem,'Quem deu')}</div></div>
   <table class="stack cm" style="margin-top:14px"><thead><tr><th>OS</th><th>Data</th><th>Cliente</th><th class="num">Tabela</th><th class="num">Desconto</th><th class="num">%</th><th>Motivo</th><th>Quem deu</th></tr></thead><tbody>${l.map(o=>`<tr class="click" data-os="${esc(o.id)}"><td class="cm-t"><b>${esc(o.numFmt)}</b></td><td>${br(o.entradaYmd)}</td><td>${esc(o.cliente?.nome||'')}</td><td class="num">${brl(o.subtotal||0)}</td><td class="num">${brl(o.desconto)}</td><td class="num ${pct(o)>=20?'late':''}">${fp(pct(o))}</td><td>${esc(o.motivoDesc||'—')}</td><td>${esc(nm(o.criadoPor))}</td></tr>`).join('')}</tbody></table></div>`}

/* ============ NOVA OS ============ */
function centralPadrao(un){const u=S.unid[un];return temCentral()&&u?.tipo!=='central'&&!!u?.enviarPadrao}
const slugMarca=n=>n.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
const listaMarcas=()=>Object.values(S.marcas||{}).filter(m=>m.ativo!==false).map(m=>m.nome).sort((a,b)=>a.localeCompare(b,'pt-BR'));
function marcaCanonica(txt){const t=(txt||'').trim();if(!t)return '';const m=Object.values(S.marcas||{}).find(x=>slugMarca(x.nome)===slugMarca(t));return m?m.nome:t}
async function garantirMarca(nome){const sl=slugMarca(nome);if(!nome||!sl||S.marcas?.[sl])return;try{await S.db.doc('marcas/'+sl).set({nome,ativo:true,criadoPor:S.uid,em:new Date().toISOString()})}catch(e){console.warn('marca',e)}}
const REQ='<span class="req" aria-hidden="true">*</span>';
function cpfOk(c){if(!/^\d{11}$/.test(c)||/^(\d)\1{10}$/.test(c))return false;const dv=k=>{let s=0;for(let i=0;i<k;i++)s+=+c[i]*(k+1-i);const r=s*10%11;return r===10?0:r};return dv(9)===+c[9]&&dv(10)===+c[10]}
function fmtDoc(v){const c=digits(v);if(c.length===11)return c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,'$1.$2.$3-$4');if(c.length===14)return c.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/,'$1.$2.$3/$4-$5');return (v||'').trim()}
let tCli=null;
function dicaCli(t){S.cliHint=t;const h=$('#cliHint');if(h)h.textContent=t}
function preencherCampo(k,v){if(!S.nf)return;S.nf[k]=v;const el=document.querySelector(`[data-nf="${k}"]`);if(el)el.value=v;if(k==='nome'){const bn=$('#barNova');if(bn)bn.innerHTML=htmlBarNova()}}
function procurarCliente(val){clearTimeout(tCli);const dd=telNorm(val);if(dd.length<10){dicaCli('');S.cliAuto=null;return}
  tCli=setTimeout(async()=>{if(!S.nf||telNorm(S.nf.tel)!==dd)return;let c=null;
    try{const {data,error}=await window.AtelieDB.sb.rpc('buscar_cliente',{p_tel:dd});if(error)throw error;c=data}
    catch(e){const ant=Object.values(S.os).filter(o=>o.cliente?.tel===dd).sort((a,b)=>a.entrada<b.entrada?1:-1)[0];if(ant)c={nome:ant.cliente.nome,cpf:ant.cliente.cpf,email:ant.cliente.email,ultima:ant.entradaYmd}}
    if(!S.nf||telNorm(S.nf.tel)!==dd)return;
    if(c){const n=S.nf;const auto=S.cliAuto||{};if(!n.nome.trim()||n.nome===auto.nome)preencherCampo('nome',c.nome||'');if(c.cpf&&(!digits(n.cpf)||n.cpf===auto.cpf))preencherCampo('cpf',fmtDoc(c.cpf));if(c.email&&(!(n.email||'').trim()||n.email===auto.email))preencherCampo('email',c.email);
      S.cliAuto={nome:c.nome||'',cpf:c.cpf?fmtDoc(c.cpf):'',email:c.email||''};
      dicaCli(`Cliente já cadastrado${c.primeira?` desde ${br(c.primeira)}`:''}${c.qtd?` · ${c.qtd} OS`:''}${c.ultima?` · última em ${br(c.ultima)}`:''}. Confira o nome antes de salvar.`)}
    else{S.cliAuto=null;dicaCli('Cliente novo: o cadastro é criado ao salvar a OS.')}
    salvarRascunho()},350)}
async function salvarCliente(o){try{await window.AtelieDB.sb.rpc('salvar_cliente',{p_tel:o.cliente.tel,p_nome:o.cliente.nome,p_cpf:o.cliente.cpf||'',p_email:o.cliente.email||'',p_data:o.entradaYmd,p_unidade:o.unidade})}catch(e){console.warn('cliente',e)}}
function novoItem(un){return {id:rid(),tipo:'Tênis',cor:'',tam:'',marca:'',lacre:'',servicos:[],obs:'',fotos:[],central:centralPadrao(un??S.nf?.unidade)}}
const chaveRasc=()=>'atelie-rascunho-'+(S.uid||'x');
function temConteudo(n){return !!(n&&(n.nome?.trim()||digits(n.tel||'').length>3||n.itens?.some(it=>it.servicos?.length||it.cor||it.marca||it.fotos?.length)))}
let tRasc=null;function salvarRascunho(){clearTimeout(tRasc);tRasc=setTimeout(()=>{try{if(S.view==='nova'&&temConteudo(S.nf))localStorage.setItem(chaveRasc(),JSON.stringify({em:Date.now(),nf:{...S.nf,erro:''}}));}catch(e){}},400)}
function apagarRascunho(){try{localStorage.removeItem(chaveRasc())}catch(e){}}
function restaurarRascunho(){try{const r=JSON.parse(localStorage.getItem(chaveRasc())||'null');if(!r||Date.now()-r.em>36e5*24||!temConteudo(r.nf))return false;
  const p=papel();if(lojasRestritas()&&!minhasUnidades().includes(r.nf.unidade))return false;if(!S.unid[r.nf.unidade])return false;S.nf=r.nf;S.rascRest=true;return true}catch(e){return false}}
function iniciarNova(){apagarRascunho();S.rascRest=false;const p=papel();const bp=boxesPermitidos();let un=bp.some(u=>u.id===S.unitSel)?S.unitSel:bp[0]?.id;
  S.nf={unidade:un||'',nome:'',tel:'',cpf:'',email:'',itens:[novoItem(un)],desconto:'',motivo:'',palmilha:false,cadarco:false,obs:'',pagar:'',pagModo:'retirada',temDesc:false,forma:'pix',nfPrecisa:false,doc:'',retro:false,dataRetro:'',motivoRetro:'',erro:''}}
function servicosAtivos(){return Object.values(S.serv).filter(s=>s.ativo!==false).sort((a,b)=>(a.ordem||0)-(b.ordem||0))}
function linhaValor(s){return s.manual?parseBRL(s.valorTxt):s.preco}
function totaisNova(){const n=S.nf;let sub=0;n.itens.forEach(it=>it.servicos.forEach(s=>sub+=linhaValor(s)||0));const d=parseBRL(n.desconto);return {sub,d,total:Math.max(0,sub-d)}}
const RETRO_MAX=90;
function baseNova(){const n=S.nf;return n?.retro&&/^\d{4}-\d{2}-\d{2}$/.test(n.dataRetro||'')&&n.dataRetro<hoje()?n.dataRetro:hoje()}
function addDiasYmd(d,k){const x=fromYmd(d);x.setDate(x.getDate()+k);return ymd(x)}
// prazo de um serviço: dias úteis, ou ciclo semanal (ex.: tingimento coletado toda terça antes de abrir e entregue 8 dias depois, na quarta seguinte)
function prevServ(s,base,u){if(s.ciclo&&s.ciclo.dia!=null){const d=fromYmd(base);let g=0;do{d.setDate(d.getDate()+1);g++}while(d.getDay()!==+s.ciclo.dia&&g<8);d.setDate(d.getDate()+(s.ciclo.dias??8));g=0;while(!isUtil(d,u)&&g<30){d.setDate(d.getDate()+1);g++}return ymd(d)}return addUteis(base,s.sla||0,u)}
function prevItem(it,un,base=hoje()){const u=S.unid[un];const ds=it.servicos.map(s=>prevServ(s,base,u));return ds.length?ds.sort().pop():addUteis(base,0,u)}
const prazoTxt=s=>s.ciclo&&s.ciclo.dia!=null?`coleta toda ${DSEM[s.ciclo.dia].toLowerCase()}, entrega ${s.ciclo.dias??8} dias depois`:`${s.sla||0}d úteis`;
const prazoCurto=s=>s.ciclo&&s.ciclo.dia!=null?`coleta ${DSEM[s.ciclo.dia].slice(0,3).toLowerCase()}`:`${s.sla||0}d`;
function vNova(){
  if(!S.nf&&!restaurarRascunho())iniciarNova();const n=S.nf;const p=papel();if(n.temDesc===undefined)n.temDesc=!!parseBRL(n.desconto);
  if(!boxesAtivos().length)return `<div class="card"><h2>Nenhuma unidade ativa</h2><p>Cadastre uma unidade em Configurações.</p></div>`;
  if(lojasRestritas()&&!boxesPermitidos().length)return `<div class="card"><p>Seu usuário está sem unidade definida. Peça ao responsável para ajustar.</p></div>`;
  return `<h1>Nova ordem de serviço</h1>${S.rascRest?`<p class="warn row" style="justify-content:space-between">Recuperamos a OS que estava sendo preenchida.<button class="btn s" data-act="limparNova">Descartar e começar outra</button></p>`:''}
  <div class="card"><div class="grid">
   ${boxesPermitidos().length<=1&&lojasRestritas()?'':`<label><span>Unidade${REQ}</span><select data-nf="unidade">${boxesPermitidos().map(u=>`<option value="${esc(u.id)}"${n.unidade===u.id?' selected':''}>${esc(u.nome)}</option>`).join('')}</select></label>`}
   <label><span>WhatsApp do cliente (com DDD)${REQ}</span><input data-nf="tel" inputmode="tel" value="${esc(n.tel)}" placeholder="85 9 0000-0000" autocomplete="off"></label>
   <label><span>Nome do cliente${REQ}</span><input data-nf="nome" value="${esc(n.nome)}" autocomplete="off"></label>
   <label>CPF ou CNPJ<input data-nf="cpf" inputmode="numeric" value="${esc(n.cpf||'')}" placeholder="opcional" autocomplete="off"></label>
   <label>E-mail<input data-nf="email" type="email" inputmode="email" value="${esc(n.email||'')}" placeholder="opcional" autocomplete="off"></label>
  </div><p class="note" id="cliHint">${esc(S.cliHint||'')}</p><p class="note" style="margin:2px 0 0"><span class="req">*</span> obrigatório</p></div>
  <div id="itens">${n.itens.map((it,i)=>htmlItemNova(it,i)).join('')}</div>
  <p class="row"><button class="btn p" data-act="addItem">+ Adicionar outro tênis / par</button><span class="note" id="resumoItens">${resumoItens()}</span></p>
  <div class="card"><h3>Entrada do cliente</h3><div class="row" style="gap:10px">
   <label class="chk ${n.palmilha?'on':''}" style="margin:0"><input type="checkbox" data-nf="palmilha"${n.palmilha?' checked':''}> Deixou palmilha</label>
   <label class="chk ${n.cadarco?'on':''}" style="margin:0"><input type="checkbox" data-nf="cadarco"${n.cadarco?' checked':''}> Deixou cadarço</label>
   <label class="chk ${n.nfPrecisa?'on':''}" style="margin:0"><input type="checkbox" data-nf="nfPrecisa"${n.nfPrecisa?' checked':''}> Cliente quer nota fiscal</label>
   <label class="chk ${n.retro?'on':''}" style="margin:0"><input type="checkbox" data-nf="retro"${n.retro?' checked':''}> Lançar com data retroativa</label>
   <label class="chk ${n.usaTalao?'on':''}" style="margin:0"><input type="checkbox" data-nf="usaTalao"${n.usaTalao?' checked':''}> Usar o número do talão de papel</label>
  </div>
  ${n.usaTalao?`<div class="grid" style="margin-top:10px"><label><span>Nº do talão de papel${REQ}</span><input data-nf="numTalao" inputmode="numeric" value="${esc(n.numTalao||'')}" placeholder="Ex.: 0312"></label></div><p class="note" style="margin:6px 0 0">A OS fica com o número do talão, com P na frente (ex.: ${esc(siglaDe(S.unid[n.unidade])?siglaDe(S.unid[n.unidade])+'-':'')}P0312). Use só quando o cliente fizer questão do número do papel. O sistema não deixa repetir número.</p>`:''}
  ${n.retro?`<div class="grid" style="margin-top:10px"><label><span>Data em que o cliente deixou${REQ}</span><input type="date" data-nf="dataRetro" value="${esc(n.dataRetro||'')}" min="${addDiasYmd(hoje(),-RETRO_MAX)}" max="${addDiasYmd(hoje(),-1)}"></label><label><span>Por que a OS não foi lançada no dia?${REQ}</span><input data-nf="motivoRetro" value="${esc(n.motivoRetro||'')}" placeholder="Ex.: esqueci de emitir no dia"></label></div><p class="note" style="margin:6px 0 0">A entrada, a previsão e o sinal (se houver) ficam com essa data. O motivo e quem lançou ficam registrados na OS.</p>`:''}
  <div class="grid" style="margin-top:10px"><label>Observações da OS<input data-nf="obs" value="${esc(n.obs)}"></label></div></div>
  <div class="card"><div class="pg-cols"><div class="pg-esq">
    <h3>Pagamento</h3>
    <div class="seg" role="radiogroup" aria-label="Pagamento na entrada">${[['retirada','Paga na retirada'],['total','Pagou tudo agora'],['parcial','Pagou uma parte']].map(([m,t])=>`<button type="button" role="radio" aria-checked="${pagModo()===m}" class="${pagModo()===m?'on':''}" data-act="pagModo" data-m="${m}">${t}</button>`).join('')}</div>
    ${pagModo()==='retirada'?'<p class="note" style="margin:8px 0 0">O cliente paga tudo quando vier buscar.</p>':`<div class="grid" style="margin-top:12px">${pagModo()==='parcial'?`<label>Valor pago agora (R$)${REQ}<input data-nf="pagar" inputmode="decimal" value="${esc(n.pagar)}" placeholder="0,00"></label>`:''}<label><span>Forma de pagamento${REQ}</span><select data-nf="forma">${taxas().map(t=>`<option value="${esc(t.id)}"${n.forma===t.id?' selected':''}>${esc(t.nome)}</option>`).join('')}</select></label></div>${pagModo()==='total'?'<p class="note" style="margin:6px 0 0">O valor pago acompanha o total da OS automaticamente.</p>':''}`}
    <label class="chk ${n.temDesc?'on':''}" style="margin-top:16px"><input type="checkbox" data-nf="temDesc"${n.temDesc?' checked':''}> Dar desconto</label>
    ${n.temDesc?`<div class="grid" style="margin-top:10px"><label>Valor do desconto (R$)${REQ}<input data-nf="desconto" inputmode="decimal" value="${esc(n.desconto)}" placeholder="0,00"></label><label><span>Motivo do desconto${REQ}</span><input data-nf="motivo" value="${esc(n.motivo)}"></label></div>`:''}
   </div><aside class="pg-res" id="totNova">${htmlTotNova()}</aside></div>
   ${n.erro?`<p class="err">${esc(n.erro)}</p>`:''}
   ${n.avisoLacre?`<div class="warn" style="margin-top:8px">${esc(n.avisoLacre)}<div class="row" style="margin-top:8px"><button class="btn y" data-act="lacreConf">Usar assim mesmo e salvar</button><button class="btn" data-act="lacreNao">Corrigir o lacre</button></div></div>`:''}
   <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-act="limparNova">Limpar formulário</button></div></div>
  <div class="barNova" id="barNova">${htmlBarNova()}</div>`}
function pagModo(){const n=S.nf;if(!n)return 'retirada';if(!n.pagModo)n.pagModo=parseBRL(n.pagar)>0?'parcial':'retirada';return n.pagModo}
function pagoNova(){const n=S.nf;const m=pagModo();return m==='total'?totaisNova().total:m==='parcial'?parseBRL(n.pagar):0}
function htmlTotNova(){const n=S.nf;const t=totaisNova();const pg=pagoNova();const prevs=n.itens.filter(it=>it.servicos.length).map(it=>prevItem(it,n.unidade,baseNova()));const prev=prevs.sort().pop();const falta=Math.max(0,t.total-pg);
  return `<p class="cfg-cap" style="margin:0 0 8px">Resumo</p><div class="pg-l"><span>Subtotal</span><b>${brl(t.sub)}</b></div>${t.d?`<div class="pg-l"><span>Desconto</span><b class="late">− ${brl(t.d)}</b></div>`:''}
  <div class="pg-l pg-tot"><span>Total</span><b>${brl(t.total)}</b></div>
  <div class="pg-l"><span>Pago agora</span><b class="${pg?'ok':''}">${brl(pg)}</b></div>
  <div class="pg-l"><span>Na retirada</span><b>${brl(falta)}</b></div>
  <div class="pg-l pg-prev"><span>Previsão de entrega</span><b>${prev?br(prev):'—'}</b></div>
  ${t.total>0&&!falta?'<p class="okbox" style="margin:10px 0 0;padding:8px 12px">OS quitada na entrada</p>':''}`}
function htmlItemNova(it,i){
  const n=S.nf;const cats={};servicosAtivos().forEach(s=>{(cats[s.cat]=cats[s.cat]||[]).push(s)});
  const sel=new Set(it.servicos.map(s=>s.sid));
  return `<div class="item" data-i="${i}"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Par ${i+1}${it.servicos.length?` · entrega ${br(prevItem(it,n.unidade))}`:''}${S.cfg?.lacreManual?'':` <span class="lacre-tag" title="Etiqueta gerada ao salvar: sigla da loja, número da OS e número do par. Não precisa digitar.">Etiqueta ${esc(siglaDe(S.unid[n.unidade])||'OS')}-<i>nº</i>-${i+1}</span>`}</h3><div class="row">${it.servicos.length?`<button class="btn s" data-act="dupItem" data-i="${i}">Duplicar par</button>`:''}${n.itens.length>1?`<button class="btn s r" data-act="rmItem" data-i="${i}">Remover</button>`:''}</div></div>
  ${temCentral()&&S.unid[n.unidade]?.tipo!=='central'?`<label class="chk ${it.central?'on':''}"><input type="checkbox" data-it="central" data-i="${i}"${it.central?' checked':''}> Enviar este par para a central${Q('Marque quando o serviço for feito na operação central. Desmarcado, o par é feito no próprio box. O padrão de cada loja fica no cadastro da unidade.')}</label>`:''}
  <div class="grid" style="margin-top:8px">
   <label>Item<select data-it="tipo" data-i="${i}">${(TIPOS.includes(it.tipo)||!it.tipo?TIPOS:[it.tipo,...TIPOS]).map(t=>`<option${it.tipo===t?' selected':''}>${t}</option>`).join('')}</select></label>
   <label>Cor<input data-it="cor" data-i="${i}" value="${esc(it.cor)}"></label>
   <label>Número<input data-it="tam" data-i="${i}" inputmode="numeric" value="${esc(it.tam)}"></label>
   <label>Marca<input data-it="marca" data-i="${i}" value="${esc(it.marca)}" autocomplete="off" autocapitalize="words" placeholder="toque para escolher" role="combobox" aria-autocomplete="list" aria-expanded="false"></label>
   ${S.cfg?.lacreManual?`<label><span>Lacre nº${REQ}</span>${Q('A loja usa lacres pré-numerados: digite o número do lacre colocado neste par. Se o número já estiver em outro par em aberto, o sistema avisa e pede confirmação.')}<input data-it="lacre" data-i="${i}" value="${esc(it.lacre)}" autocapitalize="characters" placeholder="nº do lacre físico"></label>`:''}
  </div>
  <p class="note" style="margin:8px 0 0">Serviços deste par<span class="req">*</span>: toque em quantos precisar (pode marcar vários).${it.servicos.length?` Marcados: <b>${it.servicos.map(s=>esc(s.nome)).join(' + ')}</b>`:''}</p><div style="margin-top:4px">${Object.entries(cats).map(([c,ss])=>`<details class="cat"${ss.some(s=>sel.has(s.id))||c==='Lavagem'?' open':''}><summary>${esc(c)}</summary>${ss.map(s=>{const pr=precoServ(s);return `<button type="button" class="svc${sel.has(s.id)?' on':''}" data-act="togSvc" data-i="${i}" data-sid="${esc(s.id)}">${esc(s.nome)} · ${pr==null?'a orçar':brl(pr)} · ${prazoCurto(s)}</button>`}).join('')}</details>`).join('')}</div>
  ${it.servicos.filter(s=>s.manual).map(s=>`<label style="margin-top:6px">Valor de "${esc(s.nome)}" (sem preço na tabela)<input data-man="${esc(s.sid)}" data-i="${i}" inputmode="decimal" value="${esc(s.valorTxt||'')}" placeholder="0,00"></label>`).join('')}
  <div class="grid" style="margin-top:8px"><label>Observação do par<input data-it="obs" data-i="${i}" value="${esc(it.obs)}"></label>
  ${S.assets?`<label>Fotos do par<input type="file" accept="image/*" capture="environment" multiple data-foto="${i}"></label>`:''}</div>
  <div class="photos">${it.fotos.map(f=>`<img data-blob="${esc(f)}" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Foto do par ${i+1}">`).join('')}${it.subindo?`<span class="note">Enviando foto…</span>`:''}</div></div>`}
function ajustaAbas(){const t=$('#tabsIn');if(!t)return;const on=t.querySelector('a.on');if(on){const l=on.offsetLeft-(t.clientWidth-on.offsetWidth)/2;t.scrollLeft=Math.max(0,l)}marcaAbas()}
function checaSenha(){const p=S.usu?.[S.uid];if(p?.precisa_trocar&&!(S.modal?.t==='senha')){S.modal={t:'senha',forcar:true};S.snMsg='';renderModal()}}
function marcaAbas(){const t=$('#tabsIn');if(t)t.classList.toggle('mais',t.scrollLeft+t.clientWidth<t.scrollWidth-4)}
document.addEventListener('scroll',e=>{if(e.target.id==='tabsIn')marcaAbas()},true);addEventListener('resize',marcaAbas);
/* lista de marcas: sugestões próprias (funciona igual no iPhone, Android, Safari e Chrome) */
const semAc=t=>(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
let sugAlvo=null,sugIdx=-1;
function sugBox(){let b=document.getElementById('sugMarca');if(!b){b=document.createElement('div');b.id='sugMarca';b.setAttribute('role','listbox');b.hidden=true;document.body.appendChild(b)}return b}
function mostrarSug(inp){sugAlvo=inp;const q=semAc(inp.value.trim());const todas=listaMarcas();
  let l=q?[...todas.filter(m=>semAc(m).startsWith(q)),...todas.filter(m=>!semAc(m).startsWith(q)&&semAc(m).includes(q))]:todas;
  const exata=todas.some(m=>semAc(m)===q);const b=sugBox();sugIdx=-1;
  b.innerHTML=(l.length?l.slice(0,q?12:200).map((m,i)=>`<div class="sg" role="option" data-v="${esc(m)}" data-k="${i}">${esc(m)}</div>`).join(''):'')+
    (q&&!exata?`<div class="sg novo" role="option" data-v="${esc(inp.value.trim())}">+ Usar nova marca "${esc(inp.value.trim())}"</div>`:'')+
    (!l.length&&!q?'<div class="sg vazio">Carregando marcas…</div>':'');
  const r=inp.getBoundingClientRect();b.style.left=r.left+'px';b.style.width=r.width+'px';
  const vh=(window.visualViewport?.height||innerHeight)+(window.visualViewport?.offsetTop||0);const abaixo=vh-r.bottom;if(abaixo<220&&r.top>abaixo){b.style.top='';b.style.bottom=(innerHeight-r.top+4)+'px';b.style.maxHeight=Math.min(300,r.top-12)+'px'}else{b.style.bottom='';b.style.top=(r.bottom+4)+'px';b.style.maxHeight=Math.min(300,abaixo-12)+'px'}
  b.hidden=!b.children.length;inp.setAttribute('aria-expanded',String(!b.hidden))}
function esconderSug(){const b=document.getElementById('sugMarca');if(b)b.hidden=true;if(sugAlvo)sugAlvo.setAttribute('aria-expanded','false');sugAlvo=null}
function escolherSug(v){const inp=sugAlvo;if(!inp)return;inp.value=v;inp.dispatchEvent(new Event('input',{bubbles:true}));esconderSug();
}
document.addEventListener('focusin',e=>{if(e.target.matches('[data-it="marca"]'))mostrarSug(e.target)});
document.addEventListener('input',e=>{if(e.target.matches('[data-it="marca"]'))mostrarSug(e.target)});
document.addEventListener('focusout',e=>{if(e.target.matches('[data-it="marca"]'))setTimeout(()=>{if(document.activeElement!==sugAlvo)esconderSug()},150)});
document.addEventListener('pointerdown',e=>{const o=e.target.closest('#sugMarca .sg[data-v]');if(o){e.preventDefault();escolherSug(o.dataset.v)}else if(sugAlvo&&!e.target.closest('#sugMarca')&&e.target!==sugAlvo)esconderSug()},true);
document.addEventListener('keydown',e=>{if(!sugAlvo||e.target!==sugAlvo)return;const ops=[...document.querySelectorAll('#sugMarca .sg[data-v]')];if(!ops.length)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();sugIdx=(sugIdx+(e.key==='ArrowDown'?1:-1)+ops.length)%ops.length;ops.forEach((o,i)=>o.classList.toggle('on',i===sugIdx));ops[sugIdx].scrollIntoView({block:'nearest'})}
  else if(e.key==='Enter'&&sugIdx>=0){e.preventDefault();escolherSug(ops[sugIdx].dataset.v)}else if(e.key==='Escape'){esconderSug();e.stopPropagation()}},true);
addEventListener('scroll',e=>{if(sugAlvo&&!e.target.closest?.('#sugMarca'))mostrarSug(sugAlvo)},true);window.visualViewport?.addEventListener('resize',()=>{if(sugAlvo)mostrarSug(sugAlvo)});
function refreshNova(){const app=$('#app');if(S.view!=='nova')return;app.innerHTML=vNova();S.nfRendered=true}
const resumoItens=()=>{const n=S.nf;const q=n.itens.reduce((a,it)=>a+it.servicos.length,0);return `${n.itens.length} ${n.itens.length>1?'pares':'par'} nesta OS · ${q} ${q===1?'serviço':'serviços'}`};
function htmlBarNova(){const n=S.nf;if(!n)return '';const t=totaisNova();const q=n.itens.reduce((a,it)=>a+it.servicos.length,0);
  return `<div class="bn-info"><b>${brl(t.total)}</b><span>${n.itens.length} ${n.itens.length>1?'pares':'par'} · ${q} ${q===1?'serviço':'serviços'}${n.nome.trim()?' · '+esc(n.nome.trim().split(' ')[0]):''}</span></div><button class="btn p" data-act="salvarNova" ${S.salvando?'disabled':''}>${S.salvando?'Salvando…':'Salvar OS'}</button>`}
function refreshTot(){const el=$('#totNova');if(el)el.innerHTML=htmlTotNova();const bn=$('#barNova');if(bn)bn.innerHTML=htmlBarNova();const r=$('#resumoItens');if(r)r.textContent=resumoItens()}
async function comprimir(file){
  const img=await createImageBitmap(file);const k=Math.min(1,1024/Math.max(img.width,img.height));
  const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return await new Promise(r=>c.toBlob(r,'image/jpeg',.7))}
// lacres de fábrica podem repetir número entre lotes: avisa e deixa confirmar (por par)
function lacresRepetidos(lacres,ignorarOs){const mapa={};Object.values(S.os).forEach(o=>{if(o.id===ignorarOs||o.status!=='aberta')return;o.itens.forEach(it=>{if(it.etapa==='entregue'||!it.lacre)return;const k=it.lacre.trim().toUpperCase();(mapa[k]=mapa[k]||[]).push(o.numFmt)})});
  return lacres.filter(Boolean).filter(x=>mapa[x]).map(x=>({lacre:x,os:[...new Set(mapa[x])]}))}
const avisoLacres=rep=>`${rep.map(r=>`O lacre ${r.lacre} já está em um par em aberto (OS ${r.os.join(', ')}).`).join(' ')} Lacres de lotes diferentes podem vir com o mesmo número. Confira o par: se o número está certo, use assim mesmo.`;
async function salvarNova(){
  const n=S.nf;n.erro='';if(!n.temDesc){n.desconto='';n.motivo=''}const t=totaisNova();const pg=pagoNova();if(pagModo()==='parcial'&&pg<=0){n.erro='Informe o valor pago agora ou escolha "Paga na retirada".';refreshNova();return}
  const err=[];if(!n.unidade)err.push('Escolha a unidade.');if(n.nome.trim().length<2)err.push('Informe o nome do cliente.');if(digits(n.tel).length<10)err.push('Informe o WhatsApp com DDD.');{const c=digits(n.cpf);if(c&&!(c.length===11?cpfOk(c):c.length===14))err.push('CPF ou CNPJ inválido. Confira os números ou deixe em branco.');if((n.email||'').trim()&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(n.email.trim()))err.push('E-mail inválido. Confira ou deixe em branco.')}
  if(S.cfg?.lacreManual){const ls=n.itens.map(it=>(it.lacre||'').trim().toUpperCase());if(ls.some(x=>!x))err.push('Informe o nº do lacre de cada par.');else{if(new Set(ls).size<ls.length)err.push('Há dois pares com o mesmo nº de lacre.');}}
  if(!n.itens.length||n.itens.some(it=>!it.servicos.length))err.push('Cada par precisa de pelo menos um serviço.');
  if(n.itens.some(it=>it.servicos.some(s=>s.manual&&!parseBRL(s.valorTxt))))err.push('Preencha o valor dos serviços sem preço na tabela.');
  if(t.d>0&&n.motivo.trim().length<3)err.push('Informe o motivo do desconto.');if(t.d>t.sub)err.push('Desconto maior que o subtotal.');
  if(pg>t.total)err.push('Valor pago maior que o total.');if(n.itens.some(it=>it.subindo))err.push('Aguarde as fotos terminarem de enviar.');
  if(n.retro){const d=n.dataRetro||'';if(!/^\d{4}-\d{2}-\d{2}$/.test(d))err.push('Informe a data em que o cliente deixou os pares.');else if(d>=hoje())err.push('A data retroativa precisa ser anterior a hoje.');else if(d<addDiasYmd(hoje(),-RETRO_MAX))err.push(`A data retroativa pode ser de no máximo ${RETRO_MAX} dias atrás.`);if((n.motivoRetro||'').trim().length<5)err.push('Explique por que a OS não foi lançada no dia.')}
  if(pg>0&&fechado(n.unidade,baseNova().slice(0,7)))err.push('O mês está fechado no financeiro desta unidade.');
  let talao=null;if(n.usaTalao){const nt=parseInt(digits(n.numTalao||''));if(!nt||nt>99999)err.push('Informe o número do talão de papel.');else{const u0=S.unid[n.unidade];const nf=`${siglaDe(u0)?siglaDe(u0)+'-':''}P${String(nt).padStart(4,'0')}`;if(S.os[`${n.unidade}-p${nt}`]||Object.values(S.os).some(o=>o.numFmt===nf))err.push(`Já existe a OS ${nf}. Confira o número do talão.`);else talao={num:nt,numFmt:nf,id:`${n.unidade}-p${nt}`}}}
  if(err.length){n.erro=err.join(' ');refreshNova();return}
  n.avisoLacre='';if(S.cfg?.lacreManual){const rep=lacresRepetidos(n.itens.map(it=>(it.lacre||'').trim().toUpperCase()));const sig=rep.map(r=>r.lacre).join('|');if(rep.length&&n.lacreConf!==sig){n.avisoLacre=avisoLacres(rep);n.lacreSig=sig;refreshNova();return}}
  S.salvando=true;refreshNova();
  try{
    const u=S.unid[n.unidade];const num=talao?talao.num:await proximoNumero(n.unidade);const numFmt=talao?talao.numFmt:`${siglaDe(u)?siglaDe(u)+'-':''}${String(num).padStart(4,'0')}`;const id=talao?talao.id:`${n.unidade}-${num}`;
    const agoraReal=new Date();const base=baseNova();const retro=base!==hoje();
    const agora=retro?(()=>{const [a,m,d]=base.split('-').map(Number);const x=new Date(agoraReal);x.setFullYear(a,m-1,d);return x.toISOString()})():agoraReal.toISOString();
    const itens=n.itens.map((it,i)=>({id:it.id,tipo:it.tipo,cor:it.cor.trim(),tam:it.tam.trim(),marca:marcaCanonica(it.marca),lacre:(S.cfg?.lacreManual?it.lacre.trim().toUpperCase():'')||`${numFmt}-${i+1}`,obs:it.obs.trim(),fotos:it.fotos,central:!!it.central,
      servicos:it.servicos.map(s=>({sid:s.sid,nome:s.nome,cat:s.cat,preco:linhaValor(s),sla:s.sla||0,...(s.ciclo?{ciclo:s.ciclo}:{})})),etapa:'recebido',prev:prevItem(it,n.unidade,base),hist:[{e:'recebido',em:agora,por:S.uid}]}));
    const tx=taxaPorId(n.forma);
    const pagamentos=pg>0?[{id:rid(),forma:tx.id,nomeForma:tx.nome,pct:tx.pct,valor:pg,taxa:Math.round(pg*tx.pct/100),em:agora,por:S.uid,momento:'entrada'}]:[];
    const doc={num,numFmt,unidade:n.unidade,cliente:{nome:n.nome.trim(),tel:telNorm(n.tel),...(digits(n.cpf).length?{cpf:digits(n.cpf)}:{}),...((n.email||'').trim()?{email:n.email.trim().toLowerCase()}:{})},entrada:agora,entradaYmd:base,prev:itens.map(i=>i.prev).sort().pop(),
      itens,subtotal:t.sub,desconto:t.d,motivoDesc:t.d?n.motivo.trim():'',total:t.total,pagamentos,status:'aberta',pagEntrada:pg<=0?'retirada':pg>=t.total?'total':'parcial',palmilha:n.palmilha,cadarco:n.cadarco,obs:n.obs.trim(),
      nf:{precisa:n.nfPrecisa,status:n.nfPrecisa?'pendente':'nao',numero:'',doc:n.nfPrecisa?fmtDoc(n.cpf||n.doc||''):''},criadoPor:S.uid,envios:[],...(talao?{papel:true}:{}),...(retro?{retroativa:{motivo:n.motivoRetro.trim(),lancadoEm:agoraReal.toISOString(),por:S.uid}}:{})};
    const ok=await w('os/'+id,doc);S.salvando=false;
    if(ok)[...new Set(itens.map(x=>x.marca).filter(Boolean))].forEach(garantirMarca);
    if(!ok){refreshNova();return}
    salvarCliente(doc);S.cliHint='';S.os[id]={id,...doc};S.lastSaved=id;iniciarNova();refreshNova();abrirOS(id,true);
  }catch(e){console.error(e);S.salvando=false;n.erro='Não consegui gerar o número da OS agora. Tente salvar de novo.';refreshNova()}}

/* ============ DETALHE DA OS (modal) ============ */
function abrirOS(id,nova=false){S.modal={t:'os',id,nova};S.payForm={};S.entregaWarn=false;S.cancelando=false;S.recusando=false;S.prevEd=null;S.osEd=null;S.devolver=null;renderModal();nomesOS(id);if(nova&&S.cfg?.etqAuto&&S.os[id])pdfEtq(S.os[id],'',true).catch(()=>toast('Não foi possível imprimir as etiquetas.'))}
async function nomesOS(id){const o=S.os[id];if(!o||!S.user)return;const ids=[...new Set([o.criadoPor,...o.itens.flatMap(it=>(it.hist||[]).map(x=>x.por)),...(o.pagamentos||[]).map(p=>p.por),...(o.envios||[]).map(e=>e.por),...o.itens.flatMap(it=>(it.prevHist||[]).map(x=>x.por)),o.cancelPedido?.por,o.cancelPedido?.decididoPor,o.retroativa?.por,o.cancel?.por].filter(Boolean))].filter(x=>!(x in S.pn));if(!ids.length)return;
  const ps=await S.user.profiles(ids);ids.forEach(x=>S.pn[x]=(ps[x]?.name||'').split(' ')[0]);if(S.modal?.id===id)schedule()}
function fecharModal(){if(S.modal?.forcar)return;S.modal=null;renderModal()}
function renderModal(){const m=$('#modal');if(!S.modal){m.hidden=true;$('#sheet').innerHTML='';return}
  m.hidden=false;let h='';
  if(S.modal.t==='os')h=htmlOS(S.os[S.modal.id]);
  else if(S.modal.t==='unid')h=htmlUnidForm();
  else if(S.modal.t==='cli')h=htmlCliente(S.modal.tel);
  else if(S.modal.t==='nfe')h=htmlNFEmit(S.modal.id);
  else if(S.modal.t==='senha')h=htmlSenha();
  else if(S.modal.t==='pagarDesp')h=htmlPagarDesp(S.modal.id);
  else if(S.modal.t==='mais')h=htmlMais();
  else if(S.modal.t==='notif')h=htmlNotif();
  else if(S.modal.t==='avisos')h=htmlAvisos();
  $('#sheet').innerHTML=(S.modal.forcar?'':`<button class="btn s x" data-act="fechar" aria-label="Fechar">Fechar</button>`)+h}
function htmlOS(o){
  if(!o)return '<p>OS não encontrada.</p>';
  const u=S.unid[o.unidade]||{};const p=papel();const pago=somaPag(o);const sd=saldo(o);const ro=p==='contador';
  const prontos=o.itens.filter(it=>prontoCliente(it,uv(it,u)));
  const prevMudada=o.status==='aberta'?o.itens.flatMap(it=>it.prevHist||[]).sort((a,b)=>a.em<b.em?-1:1).pop():null;const envPr=(()=>{const rs=o.itens.map(it=>prontoCliente(it,uv(it,u))?readyIso(it,uv(it,u)):null).filter(Boolean).sort();return rs.length?ultEnvio(o,'pronto',rs[0]):null})();const msgEnt=montarMsg(tplEntrada(),o),msgPr=montarMsg(tplPronto(),o);
  const pf=S.payForm;if(pf.valor===undefined)pf.valor=fmtIn(sd);if(!pf.forma)pf.forma='pix';
  return `${S.modal.nova?`<p class="warn" style="margin-top:34px">OS salva. Imprima as etiquetas dos pares e envie a OS para o cliente pelo WhatsApp.</p>`:''}
  <div class="os-cab" style="margin-top:${S.modal.nova?'10':'38'}px"><div class="os-cab-l">
   <div class="os-tit"><h1>OS ${esc(o.numFmt)}</h1>${o.status==='cancelada'?chip('cancelada'):o.status==='entregue'?chip('entregue'):'<span class="chip">Aberta</span>'}</div>
   <p class="os-cli">${papel()==='dono'&&o.cliente?.tel?`<b class="click lnk" data-cli="${esc(o.cliente.tel)}" title="Ver todas as OS deste cliente">${esc(o.cliente?.nome)}</b>`:`<b>${esc(o.cliente?.nome)}</b>`}<span>${esc(fone(o.cliente?.tel))}</span></p>
   <p class="os-meta"><span>${esc(u.nome)}</span>${o.importada?'<span>OS em papel, cadastrada depois</span>':o.papel?'<span>Número do talão de papel</span>':''}${o.retroativa?`<span>Lançada em ${brdt(o.retroativa.lancadoEm)} com data retroativa</span>`:''}<span>Entrada ${brdt(o.entrada)}</span><span>Previsão <b>${br(o.prev)}</b></span>${o.palmilha?'<span>Deixou palmilha</span>':''}${o.cadarco?'<span>Deixou cadarço</span>':''}</p>${o.obs?`<p class="os-meta">Obs.: ${esc(o.obs)}</p>`:''}${o.retroativa?`<p class="os-meta">Motivo da data retroativa: ${esc(o.retroativa.motivo)} · lançada por ${esc(nomeUsu(o.retroativa.por))}</p>`:''}</div>
   ${o.status==='aberta'&&nicho(o)!==''?`<div class="os-nicho${prontos.length?' on':''}" title="Prateleira de prontos: os pares desta OS ficam no nicho do último número da OS"><small>${prontos.length?'Está no nicho':'Quando ficar pronto'}</small><b>${nicho(o)}</b><small>prateleira de prontos</small></div>`:''}</div>
  <div class="os-acoes">
   <a class="btn wa" href="${esc(waLink(o.cliente?.tel,msgEnt))}" target="_blank" rel="noopener" data-env="entrada">${ultEnvio(o,'entrada')?'WhatsApp: enviar OS de novo':'WhatsApp: enviar OS'}</a>
   ${prontos.length?`<a class="btn wa" href="${esc(waLink(o.cliente?.tel,msgPr))}" target="_blank" rel="noopener" data-env="pronto">${envPr?'WhatsApp: avisar de novo':'WhatsApp: avisar que está pronto'}</a>`:''}
   ${prevMudada?`<a class="btn wa" href="${esc(waLink(o.cliente?.tel,montarMsg(S.cfg?.msgPrazo||MSG_PRAZO,o)))}" target="_blank" rel="noopener" data-env="prazo">${ultEnvio(o,'prazo',prevMudada.em)?'WhatsApp: avisar nova data de novo':'WhatsApp: avisar nova data'}</a>`:''}
   <button class="btn pri" data-act="impEtq" title="Abre a impressão das etiquetas desta OS (uma por par)">Imprimir etiquetas</button>${S.dl?`<button class="btn" data-act="pdfOS">Baixar PDF</button><button class="btn" data-act="pdfEtq">Baixar etiqueta térmica</button><button class="btn" data-act="pdfEtq" data-m="a4">Etiquetas em folha A4</button>`:''}
   <button class="btn" data-act="copiarMsg">Copiar texto da OS</button>${podeEditarOS(o)&&!S.osEd?'<button class="btn" data-act="oeAbrir">Editar OS</button>':''}</div>
   ${htmlModelosOS(o)}
  ${(ultEnvio(o,'entrada')||envPr||(prevMudada&&ultEnvio(o,'prazo',prevMudada.em)))?`<div class="env-carimbos">${carimbo(ultEnvio(o,'entrada'),'OS enviada ao cliente')}${carimbo(envPr,'Cliente avisado que está pronto')}${carimbo(prevMudada&&ultEnvio(o,'prazo',prevMudada.em),'Cliente avisado da nova data')}</div>`:''}
  ${(o.envios||[]).length>1?`<details class="env-hist"><summary>Histórico de envios pelo WhatsApp (${o.envios.length})</summary>${o.envios.slice().reverse().map(e=>`<div>${e.tipo==='pronto'?'Aviso de pronto':e.tipo==='prazo'?'Aviso de nova data':'OS enviada'} · ${brdt(e.em).replace(' ',' às ')}${quemEnv(e)}</div>`).join('')}</details>`:''}
  ${htmlEdHist(o)}
  ${S.osEd?htmlOsEd(o):o.itens.map((it,i)=>{const ui=uv(it,u);const fl=fluxo(ui);const idx=fl.indexOf(it.etapa);const prox=fl[idx+1],ant=fl[idx-1];const late=it.etapa!=='entregue'&&!prontoCliente(it,ui)&&it.prev<hoje();
   return `<div class="item"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Par ${i+1}: ${esc(descItem(it))}</h3>${chip(it.etapa,ui)}</div>
   <p class="sub" style="margin:4px 0"><b style="color:var(--ink)">${esc(localPar(it,ui))}</b> · ${vaiCentral(it,u)?'vai para a central':'feito no box'} · Lacre ${esc(it.lacre)} · entrega <span class="${late?'late':''}">${br(it.prev)}${late?' (atrasado)':''}</span>${it.prevHist?.length?' <span class="chip">data alterada</span>':''}${it.obs?` · ${esc(it.obs)}`:''}${podeMudarPrev(o,it)&&!ro&&S.prevEd?.i!==i?` <button type="button" class="lnk-btn" data-act="prevEd" data-i="${i}">Mudar previsão</button>`:''}</p>${htmlPrevEd(o,it,i)}
   <table><tbody>${it.servicos.map(s=>`<tr><td>${esc(s.nome)}<div class="sub">${esc(s.cat)} · prazo ${esc(prazoTxt(s))}</div></td><td class="num">${brl(s.preco)}</td></tr>`).join('')}</tbody></table>
   ${o.status==='aberta'&&!ro?`<div class="row" style="margin-top:8px">${prox&&podeMover(it.etapa,prox,ui)?`<button class="btn p s" data-act="mover" data-i="${i}" data-to="${prox}">Marcar: ${esc(etapaNome(prox,ui))}</button>`:''}${ant&&podeMover(it.etapa,ant,ui)&&it.etapa!=='entregue'?`<button class="btn s" data-act="mover" data-i="${i}" data-to="${ant}">Voltar etapa</button>`:''}</div>`:''}
   ${it.fotos?.length?`<div class="photos">${it.fotos.map(f=>`<a href="#" data-blobhref="${esc(f)}" target="_blank" rel="noopener"><img data-blob="${esc(f)}" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Foto"></a>`).join('')}</div>`:''}
   ${htmlPrevHist(it)}<div class="os-hist">${(it.hist||[]).map(h=>`${esc(etapaNome(h.e,ui))} ${brdt(h.em)}${S.pn[h.por]?' ('+esc(S.pn[h.por])+')':''}`).join(' → ')}${prontoCliente(it,ui)?(avisado(o,it,ui)?` · cliente avisado em ${brdt(envPronto(o,it,ui).em).replace(' ',' às ')}${quemEnv(envPronto(o,it,ui))}`:' · <b class="late">cliente ainda não avisado</b>'):''}</div></div>`}).join('')}
  <div class="g2 os-g2"><div class="card"><h3>Pagamento</h3>
   <div class="tot os-tot"><span>Subtotal</span><b>${brl(o.subtotal)}</b><span>Desconto${o.motivoDesc?` (${esc(o.motivoDesc)})`:''}</span><b>${o.desconto?'− '+brl(o.desconto):'—'}</b><span>Total</span><b>${brl(o.total)}</b><span>Pago</span><b>${brl(pago)}</b><span class="big">Saldo</span><b class="big ${sd?'late':'ok'}">${brl(sd)}</b></div>
   ${(o.pagamentos||[]).length?`<table style="margin-top:10px"><thead><tr><th>Data</th><th>Forma</th><th class="num">Valor</th><th class="num">Taxa</th></tr></thead><tbody>${o.pagamentos.map(pg=>`<tr><td>${brdt(pg.em)}<div class="sub">${pg.momento==='entrada'?'na entrada':pg.momento==='estorno'?'devolvido ao cliente':'depois'}</div></td><td>${esc(pg.nomeForma)}</td><td class="num">${brl(pg.valor)}</td><td class="num">${brl(pg.taxa)}</td></tr>`).join('')}</tbody></table>`:''}
   ${sd>0&&o.status!=='cancelada'&&!ro?`<div class="grid" style="margin-top:10px"><label>Receber (R$)<input data-pf="valor" inputmode="decimal" value="${esc(pf.valor)}"></label><label>Forma<select data-pf="forma">${taxas().map(t=>`<option value="${esc(t.id)}"${pf.forma===t.id?' selected':''}>${esc(t.nome)}${t.pct?` (${String(t.pct).replace('.',',')}%)`:''}</option>`).join('')}</select></label></div><p><button class="btn p" data-act="receber">Registrar pagamento</button></p>`:''}
  </div>
  <div class="card"><h3>Entrega e nota fiscal</h3>
   ${o.status==='aberta'&&!ro?(prontos.length?`<p>${prontos.length} de ${o.itens.length} par(es) pronto(s) para o cliente.</p>
     ${sd>0?`<div class="grid"><label>Cliente paga com<select data-pf="forma">${taxas().map(t=>`<option value="${esc(t.id)}"${pf.forma===t.id?' selected':''}>${esc(t.nome)}</option>`).join('')}</select></label></div>
       <div class="row" style="margin-top:8px"><button class="btn y" data-act="receberEntregar">Receber ${brl(sd)} e entregar${prontos.length<o.itens.filter(it=>it.etapa!=='entregue').length?` ${prontos.length} par(es)`:''}</button>${S.entregaWarn?`<button class="btn r s" data-act="entregar" data-force="1">Confirmar: entregar sem receber</button>`:`<button class="btn s" data-act="entregar">Entregar sem receber</button>`}</div>
       ${S.entregaWarn?`<p class="err">O cliente leva sem pagar ${brl(sd)}. A OS fica em "A receber".</p>`:''}`:`<button class="btn y" data-act="entregar">Registrar entrega ao cliente</button>`}`:`<p class="note">A entrega fica disponível quando algum par estiver pronto no box.</p>`):''}
   ${o.status==='entregue'?`<p class="ok">Entregue em ${brdt(o.entregueEm)}</p>`:''}
   <p style="margin-top:12px"><b>Nota fiscal:</b> ${o.nf?.precisa?(o.nf.status==='emitida'?`emitida${o.nf.numero?' nº '+esc(o.nf.numero):''}`:'pendente'):'não solicitada'}${o.nf?.doc?` · doc. ${esc(o.nf.doc)}`:''}${(o.nf?.arquivos||[]).map(f=>` · <a href="#" data-blobhref="${esc(f.id)}" target="_blank" rel="noopener">${esc(f.nome)}</a>`).join('')}</p>
   ${!ro&&!o.nf?.precisa&&o.status!=='cancelada'?`<button class="btn s" data-act="pedirNF">Cliente quer nota</button>`:''}
   ${htmlCancelamento(o,p)}
   ${o.status==='cancelada'?`<p class="late">Cancelada: ${esc(o.cancel?.motivo||'')}${o.cancel?.devolvido?` · devolvido ${brl(o.cancel.devolvido)} ao cliente`:''}</p>`:''}
  </div></div>`}
/* ---- Editar OS já lançada: cliente, pares e serviços. Incluir serviço: atendente/gerente. Tirar serviço ou mudar preço: só administrador. ---- */
const podeEditarOS=o=>o&&o.status==='aberta'&&['dono','gerente','atendente'].includes(papel());
function iniciarEdOS(o){S.osEd={nome:o.cliente?.nome||'',tel:o.cliente?.tel||'',obs:o.obs||'',motivo:'',erro:'',
  itens:o.itens.map(it=>({id:it.id,tipo:it.tipo||'Tênis',cor:it.cor||'',tam:it.tam||'',marca:it.marca||'',lacre:it.lacre||'',obs:it.obs||'',servicos:it.servicos.map(sv=>({...sv})),novos:[]}))}}
function edTotais(o){const e=S.osEd;let sub=0;e.itens.forEach(it=>{it.servicos.forEach(sv=>sub+=sv.preco||0);it.novos.forEach(sv=>sub+=sv.manual?parseBRL(sv.valorTxt):(sv.preco||0))});const d=o.desconto||0;return {sub,d,total:sub-d}}
function htmlOsEd(o){const e=S.osEd;const dono=papel()==='dono';const t=edTotais(o);const pago=somaPag(o);
  const opts=()=>{const cats={};servicosAtivos().filter(sv=>sv.cat!=='Acessórios').forEach(sv=>{(cats[sv.cat]=cats[sv.cat]||[]).push(sv)});return '<option value="">+ incluir serviço…</option>'+Object.entries(cats).map(([c,ss])=>`<optgroup label="${esc(c)}">${ss.map(sv=>{const pr=precoServ(sv);return `<option value="${esc(sv.id)}">${esc(sv.nome)} · ${pr==null?'a orçar':brl(pr)}</option>`}).join('')}</optgroup>`).join('')};
  return `<div class="card os-ed" style="margin-top:14px"><h2 style="margin-top:0">Editar OS ${esc(o.numFmt)}</h2>
  <div class="grid"><label><span>Nome do cliente${REQ}</span><input data-oe="nome" value="${esc(e.nome)}"></label><label><span>WhatsApp do cliente (com DDD)${REQ}</span><input data-oe="tel" inputmode="tel" value="${esc(e.tel)}"></label><label>Observações da OS<input data-oe="obs" value="${esc(e.obs)}"></label></div>
  ${e.itens.map((it,i)=>`<div class="item" style="margin-top:12px"><h3 style="margin:0 0 6px">Par ${i+1}</h3><div class="grid">
    <label>Item<select data-oei="tipo" data-i="${i}">${(TIPOS.includes(it.tipo)?TIPOS:[it.tipo,...TIPOS]).map(x=>`<option${it.tipo===x?' selected':''}>${esc(x)}</option>`).join('')}</select></label>
    <label>Cor<input data-oei="cor" data-i="${i}" value="${esc(it.cor)}"></label><label>Número<input data-oei="tam" data-i="${i}" value="${esc(it.tam)}"></label>
    <label>Marca<input data-oei="marca" data-i="${i}" value="${esc(it.marca)}"></label><label>Lacre${Q('Número do lacre preso no par. Se o lacre de plástico veio com outro número, corrija aqui.')}<input data-oei="lacre" data-i="${i}" value="${esc(it.lacre)}" autocapitalize="characters"></label><label>Observação do par<input data-oei="obs" data-i="${i}" value="${esc(it.obs)}"></label></div>
    <table style="margin-top:8px"><tbody>${it.servicos.map((sv,k)=>`<tr><td>${esc(sv.nome)}<div class="sub">${esc(sv.cat)}</div></td><td class="num">${dono?`<input data-oep="${k}" data-i="${i}" inputmode="decimal" value="${esc(fmtIn(sv.preco||0))}" style="max-width:100px">`:brl(sv.preco)}</td><td class="num">${dono?`<button type="button" class="btn s r" data-act="oeRm" data-i="${i}" data-k="${k}">Tirar</button>`:''}</td></tr>`).join('')}
    ${it.novos.map((sv,k)=>`<tr><td>${esc(sv.nome)} <span class="chip">novo</span><div class="sub">${esc(sv.cat)}</div></td><td class="num">${sv.manual?`<input data-oem="${k}" data-i="${i}" inputmode="decimal" value="${esc(sv.valorTxt||'')}" placeholder="0,00" style="max-width:100px">`:brl(sv.preco)}</td><td class="num"><button type="button" class="btn s" data-act="oeRmNovo" data-i="${i}" data-k="${k}">Tirar</button></td></tr>`).join('')}</tbody></table>
    <label style="margin-top:6px;max-width:420px"><select data-oeadd="${i}">${opts()}</select></label></div>`).join('')}
  ${dono?'':'<p class="note">Você pode corrigir os dados e incluir serviços. Para tirar um serviço ou mudar um preço, peça a um administrador.</p>'}
  <div class="tot os-tot" style="margin-top:10px"><span>Total antes</span><b>${brl(o.total)}</b><span>Novo total</span><b>${brl(t.total)}</b>${t.d?`<span>Desconto mantido</span><b>− ${brl(t.d)}</b>`:''}<span>Já pago</span><b>${brl(pago)}</b></div>
  ${t.total<pago?`<p class="warn">O cliente já pagou ${brl(pago)}, mais que o novo total. Devolva ${brl(pago-t.total)} e registre a devolução.</p>`:''}
  <label style="margin-top:10px">Motivo da alteração${REQ}<input data-oe="motivo" value="${esc(e.motivo)}" placeholder="Ex.: cliente pediu costura também; telefone estava errado"></label>
  <p class="note" style="margin:6px 0 0">A previsão de entrega não muda sozinha. Se o serviço novo pedir mais tempo, use "Mudar previsão" no par.</p>
  ${e.erro?`<p class="err">${esc(e.erro)}</p>`:''}
  ${e.avisoLacre?`<div class="warn" style="margin-top:8px">${esc(e.avisoLacre)}<div class="row" style="margin-top:8px"><button class="btn y" data-act="oeLacreConf">Usar assim mesmo e salvar</button><button class="btn" data-act="oeLacreNao">Corrigir o lacre</button></div></div>`:''}
  <div class="row" style="margin-top:10px"><button class="btn p" data-act="oeSalvar">Salvar alterações</button><button class="btn" data-act="oeSair">Desistir</button></div></div>`}
async function salvarEdOS(){const o=S.os[S.modal.id];const e=S.osEd;if(!o||!e)return;const dono=papel()==='dono';e.erro='';const err=[];
  if(e.nome.trim().length<2)err.push('Informe o nome do cliente.');if(digits(e.tel).length<10)err.push('Informe o WhatsApp com DDD.');
  if(e.itens.some(it=>it.novos.some(sv=>sv.manual&&!parseBRL(sv.valorTxt))))err.push('Preencha o valor dos serviços sem preço na tabela.');
  if(e.itens.some(it=>!it.servicos.length&&!it.novos.length))err.push('Cada par precisa de pelo menos um serviço.');
  const t=edTotais(o);if(t.total<0)err.push('O desconto ficaria maior que o total. Peça a um administrador para ajustar o desconto.');
  if(!dono&&t.total<o.total)err.push('Só um administrador pode reduzir o valor da OS.');
  const mud=[];const tel=telNorm(e.tel);
  if(e.nome.trim()!==(o.cliente?.nome||''))mud.push(`nome: ${o.cliente?.nome||'—'} → ${e.nome.trim()}`);if(tel!==o.cliente?.tel)mud.push(`WhatsApp: ${fone(o.cliente?.tel)} → ${fone(tel)}`);if(e.obs.trim()!==(o.obs||''))mud.push('observação da OS');
  const CAMPOS={tipo:'item',cor:'cor',tam:'número',marca:'marca',lacre:'lacre',obs:'observação'};
  const itens=o.itens.map((it,i)=>{const x=e.itens[i];const novo={...it};
    for(const [k,nm] of Object.entries(CAMPOS)){let v=(x[k]||'').trim();if(k==='lacre')v=v.toUpperCase();if(k==='marca')v=marcaCanonica(v);if(v!==(it[k]||'')){mud.push(`par ${i+1}: ${nm} ${it[k]||'—'} → ${v||'—'}`);novo[k]=v}}
    const tirados=it.servicos.filter(sv=>!x.servicos.some(y=>y.sid===sv.sid&&y.nome===sv.nome));tirados.forEach(sv=>mud.push(`par ${i+1}: tirou ${sv.nome} (${brl(sv.preco)})`));
    x.servicos.forEach(y=>{const a=it.servicos.find(sv=>sv.sid===y.sid&&sv.nome===y.nome);if(a&&a.preco!==y.preco)mud.push(`par ${i+1}: ${y.nome} ${brl(a.preco)} → ${brl(y.preco)}`)});
    const add=x.novos.map(sv=>({sid:sv.sid,nome:sv.nome,cat:sv.cat,preco:sv.manual?parseBRL(sv.valorTxt):sv.preco,sla:sv.sla||0,...(sv.ciclo?{ciclo:sv.ciclo}:{})}));add.forEach(sv=>mud.push(`par ${i+1}: incluiu ${sv.nome} (${brl(sv.preco)})`));
    novo.servicos=[...x.servicos.map(y=>{const {...z}=y;return z}),...add];return novo});
  {const meus=itens.map(it=>(it.lacre||'').trim().toUpperCase());if(meus.some(x=>!x))err.push('Informe o lacre de cada par.');
   else if(new Set(meus).size<meus.length)err.push('Há dois pares desta OS com o mesmo lacre.');
}
  if(!mud.length)err.push('Nada foi alterado.');if(e.motivo.trim().length<3)err.push('Informe o motivo da alteração.');
  if(!dono&&e.itens.some(x=>{const it=o.itens.find(y=>y.id===x.id);return it.servicos.some(sv=>!x.servicos.some(y=>y.sid===sv.sid&&y.nome===sv.nome&&y.preco===sv.preco))}))err.push('Só um administrador pode tirar serviços ou mudar preços.');
  if(err.length){e.erro=err.join(' ');e.avisoLacre='';renderModal();return}
  {const novos=itens.map((it,k)=>(it.lacre||'').trim().toUpperCase()).filter((x,k)=>x!==(o.itens[k].lacre||'').trim().toUpperCase());const rep=lacresRepetidos(novos,o.id);const sig=rep.map(r=>r.lacre).join('|');
   e.avisoLacre='';if(rep.length&&e.lacreConf!==sig){e.avisoLacre=avisoLacres(rep);e.lacreSig=sig;renderModal();return}}
  const patch={cliente:{...o.cliente,nome:e.nome.trim(),tel},obs:e.obs.trim(),itens,subtotal:t.sub,total:t.total,edHist:[...(o.edHist||[]),{em:new Date().toISOString(),por:S.uid,motivo:e.motivo.trim(),mud}]};
  if(await w('os/'+o.id,patch,'update')){S.osEd=null;if(tel!==o.cliente?.tel)salvarCliente({...o,cliente:patch.cliente});toast('OS alterada.');renderModal()}}
function htmlEdHist(o){const h=o.edHist||[];if(!h.length)return '';return `<details class="env-hist"><summary>Alterações nesta OS (${h.length})</summary>${h.slice().reverse().map(x=>`<div><b>${brdt(x.em).replace(' ',' às ')}</b> · ${esc(nomeUsu(x.por))}: ${esc(x.mud.join('; '))}<div class="sub">Motivo: ${esc(x.motivo)}</div></div>`).join('')}</details>`}
function estornoPag(d,em){const tx=taxaPorId(d.forma);return {id:rid(),forma:tx.id,nomeForma:tx.nome,pct:0,valor:-Math.abs(d.valor),taxa:0,em,por:S.uid,momento:'estorno'}}
const pedidoCancPend=o=>o.status==='aberta'&&o.cancelPedido&&!o.cancelPedido.decisao;
function htmlCancelamento(o,p){if(o.status!=='aberta')return '';const pc=o.cancelPedido;let h='';
  if(pc&&pc.decisao==='recusado')h+=`<p class="note" style="margin-top:14px">Pedido de cancelamento de ${esc(nomeUsu(pc.por))} recusado por ${esc(nomeUsu(pc.decididoPor))} em ${brdt(pc.decididoEm)}${pc.motivoRecusa?`: ${esc(pc.motivoRecusa)}`:''}.</p>`;
  if(pedidoCancPend(o)){h+=`<div class="warn" style="margin-top:14px"><b>Cancelamento pendente de aprovação</b><br>Pedido por ${esc(nomeUsu(pc.por))} em ${brdt(pc.em)}. Motivo: ${esc(pc.motivo)}${pc.devolver?`<br>Devolver ao cliente: ${brl(pc.devolver.valor)} (${esc(taxaPorId(pc.devolver.forma).nome)})`:''}</div>`;
    if(p==='dono')h+=S.recusando?`<div style="margin-top:8px"><label>Por que recusar? (opcional)<input id="motRecusa"></label><div class="row" style="margin-top:6px"><button class="btn" data-act="cancRecusarOK">Confirmar recusa</button><button class="btn" data-act="cancRecusarNao">Voltar</button></div></div>`:`<div class="row" style="margin-top:8px"><button class="btn r" data-act="cancAprovar">Aprovar cancelamento</button><button class="btn" data-act="cancRecusar">Recusar</button></div>`;
    else h+=`<p class="note" style="margin-top:6px">Um administrador precisa aprovar. Até lá a OS continua aberta.</p>`;return h}
  if(!['dono','gerente','atendente','central'].includes(p))return h;
  const dono=p==='dono';const pago=somaPag(o);const dv=S.devolver||(S.devolver={on:pago>0,forma:(o.pagamentos||[]).filter(x=>x.valor>0).pop()?.forma||'pix'});
  h+=S.cancelando?`<div style="margin-top:14px"><label>Motivo do cancelamento${REQ}<input id="motCanc" placeholder="Ex.: cliente desistiu do serviço"></label>${pago>0?`<label class="chk ${dv.on?'on':''}" style="margin-top:8px"><input type="checkbox" id="devOn"${dv.on?' checked':''}> Devolver ${brl(pago)} que o cliente já pagou</label>${dv.on?`<label style="margin-top:6px;max-width:300px">Devolvido por<select id="devForma">${taxas().map(t=>`<option value="${esc(t.id)}"${dv.forma===t.id?' selected':''}>${esc(t.nome)}</option>`).join('')}</select></label>`:'<p class="note" style="margin:6px 0 0">Sem devolução, o valor pago continua no caixa.</p>'}`:''}<div class="row" style="margin-top:6px"><button class="btn r" data-act="cancelarOK">${dono?'Confirmar cancelamento':'Enviar para aprovação'}</button><button class="btn" data-act="cancelarNao">Desistir</button></div>${dono?'':'<p class="note" style="margin:6px 0 0">O cancelamento só vale depois que um administrador aprovar.</p>'}</div>`:`<p style="margin-top:14px"><button class="btn r s" data-act="cancelar">${dono?'Cancelar OS':'Solicitar cancelamento'}</button></p>`;
  return h}
async function moverItem(id,i,para){
  const o=S.os[id];const it=o.itens[i];const u=uv(it,S.unid[o.unidade]);if(!podeMover(it.etapa,para,u))return;
  if(para==='entregue'){S.entregaWarn=false;return entregar(id,false,[i])}
  const itens=clone(o.itens);itens[i].etapa=para;itens[i].hist=[...(itens[i].hist||[]),{e:para,em:new Date().toISOString(),por:S.uid}];
  await w('os/'+id,{itens,atualizado:new Date().toISOString()},'update')}
async function entregar(id,force,only){
  const o=S.os[id];const u=S.unid[o.unidade];const sd=saldo(o);
  if(sd>0&&!force){S.entregaWarn=true;renderModal();return}
  const agora=new Date().toISOString();const itens=clone(o.itens);
  itens.forEach((it,i)=>{if((only?only.includes(i):true)&&prontoCliente(it,uv(it,u))){it.etapa='entregue';it.hist=[...(it.hist||[]),{e:'entregue',em:agora,por:S.uid}]}});
  const todos=itens.every(it=>it.etapa==='entregue');
  const ok=await w('os/'+id,{itens,status:todos?'entregue':'aberta',entregueEm:todos?agora:null,entregaComSaldo:sd>0?true:(o.entregaComSaldo||false),atualizado:agora},'update');
  if(ok){S.entregaWarn=false;toast(todos?'Entrega registrada.':'Entrega parcial registrada.')}}
async function receber(id){
  const o=S.os[id];const v=parseBRL(S.payForm.valor);const sd=saldo(o);
  if(!v){toast('Informe o valor.');return false}if(v>sd){toast('Valor maior que o saldo.');return false}
  if(fechado(o.unidade,mesAtual())){toast('O mês está fechado no financeiro desta unidade.');return false}
  const tx=taxaPorId(S.payForm.forma);const pg={id:rid(),forma:tx.id,nomeForma:tx.nome,pct:tx.pct,valor:v,taxa:Math.round(v*tx.pct/100),em:new Date().toISOString(),por:S.uid,momento:'posterior'};
  const ok=await w('os/'+id,{pagamentos:[...(o.pagamentos||[]),pg]},'update');if(ok){S.payForm={};S.entregaWarn=false;toast('Pagamento registrado.')}return ok}

/* ============ mensagens / WhatsApp ============ */
const MSG_ENTRADA_V1='Olá, {cliente}! Recebemos seus itens no Ateliê do Tênis {unidade}.\n\nOS nº {os} · entrada {entrada}\n{itens}\n\nTotal: {total}\nPago: {pago}\nA pagar na retirada: {restante}\nPrevisão de entrega: {previsao}\n\n{endereco}';
const MSG_ENTRADA='Olá, {cliente}! 👟\nRecebemos seus itens no *Ateliê do Tênis {unidade}*.\n\n*OS {os}*\nEntrada: {entrada}\nPrevisão de entrega: *{previsao}*\n\n*Itens*\n{itensDet}\n\n{pagamento}\n\n{endereco}';
const MSG_PRAZO='Olá, {cliente}! A previsão de entrega da sua OS nº {os} no Ateliê do Tênis {unidade} mudou para {previsao}. Qualquer dúvida, é só responder por aqui.';
const MSG_PRONTO_V1='Olá, {cliente}! Sua OS nº {os} está pronta para retirada no Ateliê do Tênis {unidade}. {saldo}\n\n{endereco}';
const MSG_PRONTO='Olá, {cliente}! 👟\nSua *OS {os}* está pronta para retirada no *Ateliê do Tênis {unidade}*.\n\n{saldo}\n\n{endereco}';
// modelo salvo igual ao padrão antigo passa a usar o padrão novo; texto personalizado continua valendo
const tplEntrada=()=>{const t=S.cfg?.msgEntrada;return t&&t!==MSG_ENTRADA_V1?t:MSG_ENTRADA};
const tplPronto=()=>{const t=S.cfg?.msgPronto;return t&&t!==MSG_PRONTO_V1?t:MSG_PRONTO};
const nomeProprio=n=>(n||'').toLowerCase().replace(/(^|\s)(\S)/g,(m,a,b)=>a+b.toUpperCase());
function varsMsg(o){const u=S.unid[o.unidade]||{};const pago=somaPag(o);const sd=saldo(o);
  return {cliente:nomeProprio((o.cliente?.nome||'').trim().split(/\s+/)[0]),nome:o.cliente?.nome||'',os:o.numFmt,entrada:br(o.entradaYmd),previsao:br(o.prev),total:brl(o.total),pago:brl(pago),restante:brl(sd),unidade:u.nome||'',
    itens:o.itens.map((it,i)=>`${i+1}. ${descItem(it)}: ${it.servicos.map(s=>s.nome).join(' + ')}`).join('\n'),endereco:[u.endereco,u.telefone?('WhatsApp '+fone(u.telefone)):''].filter(Boolean).join(' · '),
    saldo:sd>0?`Valor a pagar na retirada: *${brl(sd)}*`:'Pagamento já quitado ✓',
    itensDet:o.itens.map((it,i)=>{const d=[it.tipo,(it.cor||'').toLowerCase(),it.marca,it.tam?('nº '+it.tam):''].filter(Boolean).join(' ');return `${i+1}. ${d}\n${it.servicos.map(s=>`    • ${s.nome} · ${brl(s.preco)}`).join('\n')}`}).join('\n'),
    pagamento:sd<=0?`*Total:* ${brl(o.total)} · pago ✓`:pago>0?`*Total:* ${brl(o.total)}\n*Pago:* ${brl(pago)}\n*A pagar na retirada:* ${brl(sd)}`:`*Total:* ${brl(o.total)} · a pagar na retirada`}}
function montarMsg(tpl,o){const v=varsMsg(o);return tpl.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m)}
function waLink(tel,text){let d=digits(tel);if(d.startsWith('00'))d=d.slice(2);else if(d.length<=11)d='55'+d;const mob=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  return mob?`https://wa.me/${d}?text=${encodeURIComponent(text)}`:`https://web.whatsapp.com/send?phone=${d}&text=${encodeURIComponent(text)}`}

/* ============ PDF ============ */
let jsPDFp=null,logoP=null;
function carregarPDF(){if(!jsPDFp)jsPDFp=new Promise((ok,ko)=>{const s=document.createElement('script');s.src='vendor/jspdf.umd.min.js';s.onload=()=>ok(window.jspdf.jsPDF);s.onerror=ko;document.head.appendChild(s)});return jsPDFp}
function logo(){if(!logoP)logoP=fetch('logo.jpg').then(r=>r.blob()).then(b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)})).catch(()=>null);return logoP}
async function baixar(nome,blob){if(!S.dl){toast('Download indisponível nesta visualização.');return}try{await S.dl.save({filename:nome,data:blob})}catch(e){if(e?.code!=='declined')toast('Não foi possível baixar o arquivo.')}}
async function pdfOS(o){
  toast('Gerando PDF…',1500);
  const [J,lg]=await Promise.all([carregarPDF(),logo()]);const d=new J({unit:'mm',format:'a4'});const u=S.unid[o.unidade]||{};const cfg=S.cfg||{};
  // cabeçalho: logo | dados da loja (largura limitada) | caixa com o nº da OS
  const LX=48,LW=98;d.setFont('helvetica','bold');d.setFontSize(9);const tag=d.splitTextToSize('LAVANDERIA · TINTURA · CONSERTOS EM CALÇADOS E ACESSÓRIOS DE COURO',LW);
  d.setFont('helvetica','normal');d.setFontSize(8.5);const inf=[u.nome||'',u.endereco||'',[u.telefone?'WhatsApp '+fone(u.telefone):'',cfg.instagram||''].filter(Boolean).join('  ·  '),(u.cnpj||cfg.cnpj)?`CNPJ ${u.cnpj||cfg.cnpj}`:''].filter(Boolean).flatMap(t=>d.splitTextToSize(t,LW));
  const hTxt=tag.length*4+2+inf.length*3.9;const H=Math.max(34,hTxt+10);
  d.setFillColor(247,197,49);d.rect(0,0,210,H,'F');if(lg)d.addImage(lg,'JPEG',8,(H-28)/2,36,28);
  let ty=(H-hTxt)/2+3.2;d.setTextColor(19,33,63);d.setFont('helvetica','bold');d.setFontSize(9);d.text(tag,LX,ty,{lineHeightFactor:1.25});ty+=tag.length*4+2;
  d.setFont('helvetica','normal');d.setFontSize(8.5);d.text(inf,LX,ty,{lineHeightFactor:1.3});
  const bx=152,bw=50,bh=22,by=(H-bh)/2;d.setFillColor(255,255,255);d.roundedRect(bx,by,bw,bh,2.5,2.5,'F');
  d.setFont('helvetica','bold');d.setFontSize(7.5);d.setTextColor(92,102,129);d.text('ORDEM DE SERVIÇO',bx+bw/2,by+7,{align:'center'});
  d.setTextColor(19,33,63);d.setFontSize(o.numFmt.length>9?15:18);d.text(o.numFmt,bx+bw/2,by+16.5,{align:'center'});
  let y=H+10;d.setFontSize(10);d.setFont('helvetica','bold');d.text('Cliente:',10,y);d.setFont('helvetica','normal');d.text(`${o.cliente.nome}   ·   ${fone(o.cliente.tel)}`,28,y);
  y+=6;d.setFont('helvetica','bold');d.text('Entrada:',10,y);d.setFont('helvetica','normal');d.text(brdt(o.entrada),28,y);d.setFont('helvetica','bold');d.text('Previsão de entrega:',90,y);d.setFont('helvetica','normal');d.text(br(o.prev),128,y);
  y+=6;d.text(`Palmilha: ${o.palmilha?'Sim':'Não'}    Cadarço: ${o.cadarco?'Sim':'Não'}`,10,y);
  y+=8;const cols=[[10,'Item'],[34,'Cor'],[56,'Nº'],[66,'Marca'],[90,'Lacre'],[114,'Serviço'],[200,'Valor']];
  d.setFillColor(19,33,63);d.rect(8,y-5,194,7,'F');d.setTextColor(247,197,49);d.setFont('helvetica','bold');cols.forEach(([x,t],k)=>d.text(t,x,y,k===6?{align:'right'}:undefined));
  d.setTextColor(19,33,63);d.setFont('helvetica','normal');y+=7;
  o.itens.forEach(it=>{it.servicos.forEach((s,k)=>{const lines=d.splitTextToSize(s.nome,70);if(y>260){d.addPage();y=20}
    if(k===0){d.text(d.splitTextToSize(it.tipo,22)[0],10,y);d.text(d.splitTextToSize(it.cor||'',20)[0]||'',34,y);d.text(it.tam||'',56,y);d.text(d.splitTextToSize(it.marca||'',22)[0]||'',66,y);d.text(it.lacre||'',90,y)}
    d.text(lines,114,y);d.text(brl(s.preco),200,y,{align:'right'});y+=5*lines.length+1});d.setDrawColor(220);d.line(8,y-3,202,y-3);y+=2});
  y+=2;const pago=somaPag(o);const tl=[['Subtotal',brl(o.subtotal)],['Desconto',o.desconto?'- '+brl(o.desconto):'-'],['Total',brl(o.total)],['Sinal / pago',brl(pago)],['Restante',brl(saldo(o))]];
  tl.forEach(([a,b],k)=>{d.setFont('helvetica',k===2||k===4?'bold':'normal');d.text(a,150,y);d.text(b,200,y,{align:'right'});y+=6});
  if(o.obs){d.setFont('helvetica','bold');d.text('Observações:',10,y);d.setFont('helvetica','normal');const l=d.splitTextToSize(o.obs,180);d.text(l,10,y+5);y+=5+5*l.length}
  if(cfg.condicoes){y+=4;if(y>240){d.addPage();y=20}d.setFont('helvetica','bold');d.text('CONDIÇÕES GERAIS',10,y);d.setFont('helvetica','normal');d.setFontSize(8.5);const l=d.splitTextToSize(cfg.condicoes,190);d.text(l,10,y+5);y+=5+4*l.length;d.setFontSize(10)}
  y=Math.max(y+14,272);if(y>285){d.addPage();y=40}d.line(10,y,100,y);d.setFontSize(9);d.text('Assinatura do cliente',10,y+5);
  await baixar(`OS ${o.numFmt}.pdf`,d.output('blob'))}
function etqPreview(u){const sg=(u.sigla||siglaDe(u)||'SIG').toUpperCase();const c=u.cor||'#f7c531';
  return `<div class="etqprev"><div class="etqband" style="background:${esc(c)};color:${c==='#f7c531'?'#13213f':'#fff'}"><b>${esc(sg)}</b><span>${esc(u.nome||'Loja')}</span></div><div class="etqbody"><span class="etqnicho"><small>NICHO</small>2</span><b>${esc(sg)}-0012-1</b><div>Cliente · Tênis Branco 42</div><div>Lavagem + Colagem</div><div class="etqfoot"><span>Entrega 16/12</span><span>Par 1/2 · ${u.enviarPadrao?'CENTRAL':'BOX'}</span></div></div></div>`}
function hexRGB(c){const n=parseInt((c||'#13213f').slice(1),16);return [(n>>16)&255,(n>>8)&255,n&255]}
// Setores da produção (cor do prendedor/lacre colorido) e ordem em que o par passa por eles: lavagem > conserto > pintura
const SETOR_CAT={'Lavagem':{o:1,tag:'AZUL',nome:'Lavagem'},'Consertos':{o:2,tag:'VERMELHO',nome:'Conserto'},'Pintura':{o:3,tag:'AMARELO',nome:'Pintura'},'Renovação':{o:3,tag:'AMARELO',nome:'Pintura'},'Tingimento de roupa':{o:4,tag:'TERCEIRIZ.',nome:'Terceirizado'}};
function setorDe(cat){return SETOR_CAT[cat]||{o:9,tag:'',nome:cat||'Outros'}}
function setoresDoPar(it){const m=new Map();(it.servicos||[]).forEach(s=>{const st=setorDe(s.cat);const k=st.tag||('x'+st.nome);if(!m.has(k))m.set(k,{...st,nomes:[]});m.get(k).nomes.push(s.nome)});return [...m.values()].sort((a,b)=>a.o-b.o)}
function desenharEtq(d,x,y,w,hh,o,it,i,u,cor){
  const sg=siglaDe(u)||'';const band=Math.min(7.5,hh*.2);const ui=uv(it,u);
  if(cor){const [r,g,b]=hexRGB(u.cor||'#f7c531');d.setFillColor(r,g,b)}else d.setFillColor(0,0,0);
  d.rect(x,y,w,band,'F');const claro=cor&&(u.cor||'#f7c531')==='#f7c531';d.setTextColor(claro?19:255,claro?33:255,claro?63:255);
  d.setFont('helvetica','bold');d.setFontSize(band*2.2);d.text(sg,x+2,y+band*.78);d.setFontSize(7);d.text(d.splitTextToSize((u.nome||'').toUpperCase(),w*.55)[0]||'',x+w-2,y+band*.66,{align:'right'});
  d.setTextColor(0);const nq=Math.min(12,hh*.32),nx0=x+w-nq-1,ny0=y+band+1.2;const ni=nicho(o);
  if(ni!==''){d.setDrawColor(0);d.setLineWidth(.6);d.rect(nx0,ny0,nq,nq);d.setLineWidth(.2);d.setFont('helvetica','bold');d.setFontSize(4.6);d.text('NICHO',nx0+nq/2,ny0+2.4,{align:'center'});d.setFontSize(nq*2.1);d.text(ni,nx0+nq/2,ny0+nq-1.2,{align:'center'})}
  const wl=ni!==''?w-nq-5:w-4;const fimNicho=ni!==''?ny0+nq+.8:0;d.setFont('helvetica','bold');let cy=y+band+5.4;d.setFontSize(Math.min(14,w*.22));d.text(d.splitTextToSize(it.lacre||`${o.numFmt}-${i+1}`,wl)[0]||'',x+2,cy);
  cy+=3.3;d.setFont('helvetica','normal');d.setFontSize(6.3);d.text(d.splitTextToSize([it.lacre&&!String(it.lacre).startsWith(o.numFmt)?o.numFmt:'',o.cliente?.nome||'',descItem(it)].filter(Boolean).join(' · '),wl)[0]||'',x+2,cy);
  const obs=(it.obs||'').trim(),rodY=y+hh-2.2,obsY=rodY-3.4,lim=(obs?obsY-2.9:rodY-3.2);const gs=setoresDoPar(it);cy+=4.1;let n=0;
  for(const g of gs){if(cy>lim){break}const ult=n<gs.length-1&&cy+3.9>lim;const nome=ult?`+ ${gs.length-n} setores: ver OS`:g.nomes.join(' + ');
    if(!ult&&g.tag){d.setFillColor(0,0,0);d.rect(x+2,cy-2.7,13.5,3.4,'F');d.setTextColor(255,255,255);d.setFont('helvetica','bold');d.setFontSize(5.2);d.text(g.tag,x+2+6.75,cy-.25,{align:'center'});d.setTextColor(0)}
    const tx=g.tag&&!ult?x+17:x+2,lw=(cy<fimNicho?x+wl+2:x+w-2)-tx;d.setFont('helvetica','bold');d.setFontSize(7.4);d.text(d.splitTextToSize(nome,lw)[0]||'',tx,cy);cy+=3.9;n++;if(ult)break}
  if(obs){d.setFont('helvetica','normal');d.setFontSize(6.3);d.text(d.splitTextToSize('Obs: '+obs,w-4)[0]||'',x+2,obsY)}
  d.setFont('helvetica','bold');d.setFontSize(8);d.text(`Entrega ${brCurto(it.prev)}`,x+2,rodY);d.setFontSize(7);d.text(`Par ${i+1}/${o.itens.length}${vaiCentral(it,u)?' · CENTRAL':' · BOX'}`,x+w-2,rodY,{align:'right'})}
async function pdfEtq(o,modo,imprimir){
  const J=await carregarPDF();const u=S.unid[o.unidade]||{};
  if(modo==='a4'){const d=new J({unit:'mm',format:'a4'});const W=70,H=37.125;o.itens.forEach((it,i)=>{const k=i%24;if(i&&k===0)d.addPage();const c=k%3,r=Math.floor(k/3);
      d.setDrawColor(200);d.setLineDashPattern([1,1],0);d.rect(c*W,r*H,W,H);d.setLineDashPattern([],0);desenharEtq(d,c*W+2,r*H+2,W-4,H-4,o,it,i,u,true)});
    await baixar(`Etiquetas A4 OS ${o.numFmt}.pdf`,d.output('blob'));return}
  const d=new J({unit:'mm',format:[60,40],orientation:'landscape'});
  o.itens.forEach((it,i)=>{if(i)d.addPage([60,40],'landscape');desenharEtq(d,1,1,58,38,o,it,i,u,false)});
  if(imprimir)return imprimirPDF(d.output('blob'));
  await baixar(`Etiquetas OS ${o.numFmt}.pdf`,d.output('blob'))}
// Imprime direto (abre a janela de impressão do navegador com o PDF da etiqueta; escolha a impressora térmica uma vez e ela fica salva)
function imprimirPDF(blob){const url=URL.createObjectURL(blob);let f=document.getElementById('frImp');if(f)f.remove();f=document.createElement('iframe');f.id='frImp';f.style.cssText='position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';f.src=url;
  f.onload=()=>{try{f.contentWindow.focus();f.contentWindow.print()}catch(e){window.open(url,'_blank')}};document.body.appendChild(f);setTimeout(()=>URL.revokeObjectURL(url),120000)}

/* ============ ORDENS ============ */
function vOrdens(){
  const f=filtroUnid();const q=S.ordQ.trim().toLowerCase();const qd=digits(q);
  let l=Object.values(S.os).filter(o=>(!f||f==='todas'||o.unidade===f));
  if(S.ordSt==='abertas')l=l.filter(o=>o.status==='aberta');else if(S.ordSt==='entregues')l=l.filter(o=>o.status==='entregue');else if(S.ordSt==='canceladas')l=l.filter(o=>o.status==='cancelada');else if(S.ordSt==='papel')l=l.filter(o=>o.importada||o.papel);else if(S.ordSt==='saldo')l=l.filter(o=>o.status!=='cancelada'&&saldo(o)>0);
  if(q)l=l.filter(o=>(o.cliente?.nome||'').toLowerCase().includes(q)||(qd&&(o.cliente?.tel||'').includes(qd))||(o.numFmt||'').toLowerCase().includes(q)||(qd&&String(o.num)===qd));
  const so=S.ordSort||{k:'entrada',d:-1};const ST={aberta:1,entregue:2,cancelada:3};
  const KV={os:o=>(o.importada?0:1e6)+(o.num||0),nicho:o=>o.status==='aberta'?nicho(o):99,cliente:o=>(o.cliente?.nome||'').toLowerCase(),entrada:o=>o.entrada||'',prev:o=>o.prev||'',pares:o=>o.itens.length,total:o=>o.total||0,saldo:o=>saldo(o),situacao:o=>ST[o.status]||9,unidade:o=>(S.unid[o.unidade]?.nome||'').toLowerCase()};
  const kv=KV[so.k]||KV.entrada;l.sort((a,b)=>{const x=kv(a),y=kv(b);const c=typeof x==='string'?x.localeCompare(y,'pt-BR'):x-y;return (c||(a.entrada<b.entrada?1:-1))*(c?so.d:1)});
  const tot=l.length;l=l.slice(0,300);const showU=f==='todas';
  const th=(k,n,cls='',tt='')=>{const on=so.k===k;return `<th class="srt${cls?' '+cls:''}${on?' on':''}"${tt?` title="${esc(tt)}"`:''} aria-sort="${on?(so.d>0?'ascending':'descending'):'none'}"><button type="button" data-act="ordSort" data-k="${k}">${n}<svg class="sa" viewBox="0 0 10 14" aria-hidden="true"><path class="up" d="M2 5.5 5 2.5 8 5.5"/><path class="dn" d="M2 8.5 5 11.5 8 8.5"/></svg></button></th>`};
  return `<h1>Ordens de serviço</h1><div class="card"><div class="grid"><label>Buscar por nome, telefone ou nº<input id="ordQ" value="${esc(S.ordQ)}" placeholder="Ex.: Thiago, 98654, 0311"></label>
  <label>Situação<select id="ordSt">${[['abertas','Abertas'],['saldo','Com saldo a receber'],['entregues','Entregues'],['canceladas','Canceladas'],['papel','OS em papel (importadas)'],['todas','Todas']].map(([k,n])=>`<option value="${k}"${S.ordSt===k?' selected':''}>${n}</option>`).join('')}</select></label></div></div>
  <div class="card">${l.length?`<p class="note">${tot} OS${tot>300?' (mostrando as 300 mais recentes)':''}</p><table class="stack ko"><thead><tr>${th('os','OS')}${th('nicho','Nicho','','Nicho da prateleira de prontos (último número da OS)')}${th('cliente','Cliente')}${th('entrada','Entrada')}${th('prev','Previsão')}${th('pares','Pares')}${th('total','Total','num')}${th('saldo','Saldo','num')}${th('situacao','Situação')}${showU?th('unidade','Unidade'):''}</tr></thead><tbody>${l.map(o=>{const u=S.unid[o.unidade];const pr=o.itens.filter(it=>prontoCliente(it,uv(it,u))).length;const ent=o.itens.filter(it=>it.etapa==='entregue').length;
  return `<tr class="click" data-os="${esc(o.id)}"><td class="k-os"><b>${esc(o.numFmt)}</b>${o.importada||o.papel?'<div class="sub" title="OS do talão de papel">em papel</div>':''}</td><td class="k-ni">${o.status==='aberta'?`<span class="ni-cel${pr?' on':''}" title="${pr?'Pronto: está neste nicho':'Vai para este nicho quando ficar pronto'}">${nicho(o)}</span>`:'<span class="sub">—</span>'}</td><td class="k-cli">${esc(o.cliente?.nome)}<div class="sub">${esc(fone(o.cliente?.tel))}</div></td><td class="k-ent">${br(o.entradaYmd)}</td><td class="k-prev ${o.status==='aberta'&&o.prev<hoje()?'late':''}">${br(o.prev)}</td><td class="k-pares">${o.itens.length} ${o.itens.length>1?'pares':'par'}${pr?` · ${pr} pronto(s)`:''}${ent&&o.status==='aberta'?` · ${ent} entregue(s)`:''}</td><td class="num k-tot">${brl(o.total)}</td><td class="num k-sal ${saldo(o)&&o.status!=='cancelada'?'late':''}">${o.status==='cancelada'?'—':brl(saldo(o))}</td><td class="k-sit">${o.status==='aberta'?'<span class="chip">Aberta</span>':o.status==='entregue'?chip('entregue'):chip('cancelada')}</td>${showU?`<td class="k-un">${esc(u?.nome)}</td>`:''}</tr>`}).join('')}</tbody></table>`:'<p class="empty">Nenhuma OS encontrada.</p>'}</div>`}

/* ============ PRODUÇÃO / LOGÍSTICA ============ */
const COLS_PROD=[
 ['recebido','Aguardando envio (no box)','Pares que o box recebeu do cliente e ainda não saíram para a central. Quando o motoboy levar, o box clica em "Enviar à central" (um par ou o grupo todo) e baixa o romaneio para conferência.'],
 ['enviado','Em trânsito para a central','O box já despachou, mas a central ainda não confirmou que os pares chegaram. Quando chegarem, a central clica em "Recebido, iniciar". Se um par ficar parado aqui, pode ter se perdido no caminho.'],
 ['servico','Em serviço na central','Pares sendo lavados, consertados ou pintados na central, ordenados pela data de entrega. Ao terminar, clique em "Concluir".'],
 ['pronto','Prontos, devolver ao box','Pares prontos na central, separados pelo box de destino. Baixe o romaneio do box e envie. Quando chegarem, o box clica em "Chegou no box" e o cliente já pode retirar.']];
function cardProd(x){const late=x.it.prev<hoje();const hj=x.it.prev===hoje();const fl=fluxo(x.u);const nx=fl[fl.indexOf(x.it.etapa)+1];
  return `<div class="kard"><div class="row" style="justify-content:space-between"><b class="click" data-os="${esc(x.o.id)}" style="cursor:pointer;text-decoration:underline">${esc(x.it.lacre)}</b><span class="${late?'late':hj?'today':''}">${brCurto(x.it.prev)}${late?' atrasado':hj?' hoje':''}</span></div>
  <div>${esc(descItem(x.it))}</div><div class="sub">${esc(x.it.servicos.map(s=>s.nome).join(' + '))}</div><div class="sub">${esc(x.o.cliente?.nome)}</div>
  ${nx&&nx!=='entregue'&&podeMover(x.it.etapa,nx,x.u)?`<button class="btn p s" style="margin-top:6px" data-act="moverK" data-os="${esc(x.o.id)}" data-i="${x.i}" data-to="${nx}">${esc(rotuloAcao(x.it.etapa,nx,x.u))}</button>`:''}</div>`}
function itensProd(){const f=filtroUnid();const xs=[];for(const o of Object.values(S.os)){if(o.status!=='aberta')continue;if(f&&f!=='todas'&&o.unidade!==f)continue;const u=S.unid[o.unidade];o.itens.forEach((it,i)=>xs.push({o,it,i,u:uv(it,u)}))}return xs.sort((a,b)=>a.it.prev<b.it.prev?-1:1)}
function grupoBox(lista,etapa){
  const por={};lista.forEach(x=>{(por[x.o.unidade]=por[x.o.unidade]||[]).push(x)});
  const nx={recebido:'enviado',enviado:'servico',pronto:'devolvido'}[etapa];
  return Object.entries(por).sort((a,b)=>(S.unid[a[0]]?.ordem||0)-(S.unid[b[0]]?.ordem||0)).map(([un,l])=>{const u=S.unid[un];const pode=nx&&l.every(x=>podeMover(etapa,nx,x.u));
    return `<div class="grp"><div class="row" style="justify-content:space-between"><b><span class="etqchip" style="${estChip(u?.cor)}">${esc(siglaDe(u))}</span>${etapa==='pronto'?'Para: ':etapa==='recebido'?'No: ':'De: '}${esc(u?.nome||un)}</b><span class="chip">${l.length} par(es)</span></div>
    <div class="row" style="margin:6px 0 8px">${pode&&l.length>1?`<button class="btn s p" data-act="lote" data-un="${esc(un)}" data-e="${etapa}">${esc(rotuloAcao(etapa,nx,u))}: todos</button>`:''}${S.dl&&etapa!=='enviado'?`<button class="btn s" data-act="romaneio" data-un="${esc(un)}" data-e="${etapa}">Romaneio</button>`:''}</div>
    <div class="kcards">${l.map(cardProd).join('')}</div></div>`}).join('')}
function vProducao(){
  const xs=itensProd();const central=xs.filter(x=>!x.u?.local);const locais=xs.filter(x=>x.u?.local&&['recebido','servico'].includes(x.it.etapa));const p=papel();
  const cli=p==='central'?[]:xs.filter(x=>prontoCliente(x.it,x.u)).map(x=>({...x,d:(()=>{const r=readyDate(x.it,x.u);return r?Math.max(0,diasEntre(r,hoje())):0})()})).sort((a,b)=>b.d-a.d);
  if(S.prodModo==='lista')return vListaServ();
  return `${abasProd()}<h1>${p==='central'?'Produção e logística':'Fluxo dos pares'}</h1><p class="pg-sub" style="margin:4px 0 14px">${p==='central'?'Do recebimento na central até a devolução ao box.':'Do box à central e de volta ao box, até o cliente retirar.'} Clique no lacre para abrir a OS. Use o seletor de unidade no topo para ver uma loja só.</p>
  <div class="cols cols-prod${p==='central'?'':' c5'}">${COLS_PROD.map(([e,n,t])=>{const l=central.filter(x=>x.it.etapa===e);return `<div class="col${l.length?'':' vz'}"><h3><span>${n}${Q(t)}</span><span class="chip">${l.length}</span></h3>${l.length?(e==='servico'?`<div class="kcards">${l.map(cardProd).join('')}</div>`:grupoBox(l,e)):'<p class="empty">Vazio</p>'}</div>`}).join('')}${p==='central'?'':colCliente(cli)}</div>
  ${locais.length?`<div class="card" style="margin-top:16px"><h2>Pares feitos no próprio box${Q('Pares em que a caixa "Enviar este par para a central" ficou desmarcada na abertura da OS. São executados no box, sem passar pela central.')}</h2><div class="cols">${[['recebido','Recebido'],['servico','Em serviço']].map(([e,n])=>{const l=locais.filter(x=>x.it.etapa===e);return `<div class="col"><h3><span>${n}</span><span class="chip">${l.length}</span></h3>${l.map(cardProd).join('')||'<p class="empty">Vazio</p>'}</div>`}).join('')}</div></div>`:''}`}

/* ---- Lista de serviço: pares que faltam fazer, agrupados por tipo de serviço (tela e A4) ---- */
const abasProd=()=>`<div class="seg" role="tablist" style="margin-bottom:12px"><button type="button" role="tab" class="${S.prodModo!=='lista'?'on':''}" data-act="prodModo" data-m="fluxo">${papel()==='central'?'Produção':'Fluxo'}</button><button type="button" role="tab" class="${S.prodModo==='lista'?'on':''}" data-act="prodModo" data-m="lista">Lista de serviço</button></div>`;
const ICO_GRP={Lavagem:'🫧',Consertos:'🧵',Pintura:'🎨','Renovação':'✨'};
function gruposServ(){const ord=Object.values(S.serv).sort((a,b)=>(a.ordem||0)-(b.ordem||0)).map(x=>x.cat);return [...new Set(ord)].filter(c=>c!=='Acessórios')}
function listaServ(){const pend=['recebido','enviado','servico'];const q=semAc((S.listaQ||'').trim()).replace(/\s+/g,'');
  const xs=itensProd().filter(x=>pend.includes(x.it.etapa)&&!(x.u&&!x.u.local&&x.it.etapa==='pronto'));
  const grupos=gruposServ();const out={};grupos.forEach(g=>out[g]=[]);
  xs.forEach(x=>{const cats=[...new Set(x.it.servicos.map(sv=>sv.cat))].filter(c=>c!=='Acessórios');
    if(q&&!semAc((x.o.numFmt+' '+(x.it.lacre||'')).replace(/\s+/g,'')).includes(q))return;
    cats.forEach(c=>{(out[c]=out[c]||[]).push({...x,cat:c,outros:cats.filter(k=>k!==c),feito:(x.it.feitos||[]).includes(c),svs:x.it.servicos.filter(sv=>sv.cat===c)})})});
  Object.values(out).forEach(l=>l.sort((a,b)=>a.feito-b.feito||(a.it.prev<b.it.prev?-1:a.it.prev>b.it.prev?1:0)));
  return Object.fromEntries(Object.entries(out).filter(([,l])=>l.length))}
const dtLista=prev=>prev<hoje()?{t:`${br(prev).slice(0,5)} · atrasado`,c:'late'}:prev===hoje()?{t:'hoje',c:'hoje-c'}:{t:br(prev).slice(0,5),c:''};
function vListaServ(){const L=listaServ();const gs=Object.keys(L);const sel=gs.includes(S.listaGrp)?S.listaGrp:'todos';const un=filtroUnid();
  const pares=new Set(Object.values(L).flat().map(x=>x.o.id+'#'+x.i)).size;
  const card=x=>{const d=dtLista(x.it.prev);const todos=[...new Set(x.it.servicos.map(sv=>sv.cat))].filter(c=>c!=='Acessórios');const ok=todos.every(c=>c===x.cat?x.feito:(x.it.feitos||[]).includes(c));
    return `<div class="ls-card${x.feito?' feito':''}"><button type="button" class="ls-chk${x.feito?' ok':''}" data-act="lsFeito" data-os="${esc(x.o.id)}" data-i="${x.i}" data-c="${esc(x.cat)}" aria-label="${x.feito?'Desmarcar':'Marcar feito'}" aria-pressed="${x.feito}"></button><div style="flex:1;min-width:0">
    <div class="ls-l1"><span><b class="click lnk" data-os="${esc(x.o.id)}">${esc(x.o.numFmt)}</b> <span class="ls-lac">${esc(x.it.lacre||'')}</span></span><span class="ls-dt ${d.c}">${d.t}</span></div>
    <div class="ls-par">${esc(descItem(x.it))}${papel()==='central'?'':` · ${esc(x.o.cliente?.nome||'')}`}</div>
    <div class="ls-svc">${esc(x.svs.map(sv=>sv.nome).join(' + '))}${x.feito?' · <span class="ok">feito ✓</span>':''}</div>
    ${x.outros.length||x.it.obs||filtroUnid()==='todas'?`<div class="ls-tb">${x.outros.length?`<span>também: ${esc(x.outros.map(c=>c.toLowerCase()).join(', '))}</span>`:''}${filtroUnid()==='todas'?`<span>${esc(S.unid[x.o.unidade]?.nome||'')}</span>`:''}${x.it.obs?`obs.: ${esc(x.it.obs)}`:''}</div>`:''}
    ${ok&&podeMover(x.it.etapa,'pronto',x.u)?`<button type="button" class="btn s y" style="margin-top:6px" data-act="lsPronto" data-os="${esc(x.o.id)}" data-i="${x.i}">Todos os serviços feitos: marcar pronto</button>`:''}</div></div>`};
  const bloco=g=>`<div class="ls-grp"><h2>${ICO_GRP[g]||'•'} ${esc(g)} · ${L[g].length} ${L[g].length===1?'par':'pares'}</h2>${S.dl?`<button class="btn s y" data-act="lsPdf" data-g="${esc(g)}">Imprimir</button>`:''}</div>${L[g].map(card).join('')}`;
  return `${abasProd()}<h1>Lista de serviço</h1><p class="pg-sub" style="margin:4px 0 12px">${esc(un&&un!=='todas'?S.unid[un]?.nome||'':'Todas as lojas')} · ${pares} ${pares===1?'par':'pares'} a fazer. Do mais urgente para o menos.</p>
  <input id="lsQ" class="ls-busca" type="search" placeholder="Buscar por OS ou lacre" value="${esc(S.listaQ||'')}" autocomplete="off">
  <div class="ls-tabs" role="tablist"><button type="button" class="ls-tab${sel==='todos'?' on':''}" data-act="lsGrp" data-g="todos">Todos <i>${pares}</i></button>${gs.map(g=>`<button type="button" class="ls-tab${sel===g?' on':''}" data-act="lsGrp" data-g="${esc(g)}">${esc(g)} <i>${L[g].length}</i></button>`).join('')}</div>
  ${gs.length?(sel==='todos'?gs.map(bloco).join(''):bloco(sel)):`<p class="empty">${S.listaQ?'Nada encontrado com essa busca.':'Nenhum par esperando serviço. 🎉'}</p>`}
  ${gs.length&&S.dl?`<div class="ls-bar"><button class="btn p" data-act="lsPdf" data-g="todos">Imprimir todas as folhas (A4)</button>${sel!=='todos'?`<button class="btn y" data-act="lsPdf" data-g="${esc(sel)}">Só ${esc(sel)}</button>`:''}</div>`:''}`}
async function lsFeito(oid,i,cat){const o=S.os[oid];if(!o)return;const itens=clone(o.itens);const it=itens[i];const f=new Set(it.feitos||[]);if(f.has(cat))f.delete(cat);else f.add(cat);it.feitos=[...f];
  it.hist=[...(it.hist||[]),{e:f.has(cat)?'feito':'desfeito',cat,em:new Date().toISOString(),por:S.uid}];await w('os/'+oid,{itens},'update')}
async function pdfLista(g){const L=listaServ();const gs=g==='todos'?Object.keys(L):[g].filter(k=>L[k]);if(!gs.length)return;const un=filtroUnid();const loja=un&&un!=='todas'?S.unid[un]?.nome||'':'Todas as lojas';
  const J=await carregarPDF();const d=new J({unit:'mm',format:'a4'});const agora=brdt(new Date().toISOString());
  gs.forEach((k,n)=>{if(n)d.addPage();const l=L[k].filter(x=>!x.feito);
    d.setFillColor(19,33,63);d.rect(0,0,210,20,'F');d.setTextColor(247,197,49);d.setFont('helvetica','bold');d.setFontSize(15);d.text(('Lista de serviço · '+k).toUpperCase(),10,13);d.setTextColor(255);d.setFontSize(9);d.setFont('helvetica','normal');d.text(`${loja} · ${agora}`,200,13,{align:'right'});
    d.setTextColor(19,33,63);d.setFontSize(9.5);d.text(`${l.length} ${l.length===1?'par':'pares'} · ordem: entrega mais próxima primeiro`,10,28);d.text(`Folha ${n+1} de ${gs.length}`,200,28,{align:'right'});
    let y=38;const cab=()=>{d.setFont('helvetica','bold');d.setFontSize(9);[[10,'FEITO'],[25,'OS / LACRE'],[62,'PAR'],[122,'SERVIÇO'],[200,'ENTREGA']].forEach(([x,t],j)=>d.text(t,x,y,j===4?{align:'right'}:undefined));d.setDrawColor(19,33,63);d.setLineWidth(.5);d.line(8,y+2,202,y+2);d.setLineWidth(.2);y+=8};cab();
    l.forEach(x=>{const svc=d.splitTextToSize(x.svs.map(sv=>sv.nome).join(' + '),58);const extra=[x.outros.length?'também: '+x.outros.map(c=>c.toLowerCase()).join(', '):'',x.it.obs?'obs.: '+x.it.obs:''].filter(Boolean).join(' · ');const ex=extra?d.splitTextToSize(extra,58):[];
      d.setFontSize(9.5);const par=d.splitTextToSize(descItem(x.it),56).slice(0,2);const sub=[papel()!=='central'?x.o.cliente?.nome||'':'',un==='todas'?S.unid[x.o.unidade]?.nome||'':''].filter(Boolean);
      const h=Math.max(12,4.5*Math.max(svc.length+ex.length,par.length+sub.length,2)+4);if(y+h>285){d.addPage();y=20;cab()}
      d.setDrawColor(19,33,63);d.rect(12,y-3.5,4.5,4.5);d.setFont('helvetica','bold');d.setFontSize(10.5);d.text(x.o.numFmt,25,y);d.setFontSize(9.5);d.setFillColor(255,244,204);const lw=d.getTextWidth(x.it.lacre||'')+3;d.rect(24.5,y+1.3,lw,4.6,'F');d.text(x.it.lacre||'',26,y+4.8);
      d.setFont('helvetica','normal');d.setFontSize(9.5);d.text(par,62,y);d.setFontSize(8.5);d.setTextColor(100);sub.forEach((t,k)=>d.text(d.splitTextToSize(t,56)[0]||'',62,y+4.5*(par.length+k)));d.setTextColor(19,33,63);
      d.setFontSize(9.5);d.text(svc,122,y);if(ex.length){d.setFontSize(8.5);d.setTextColor(100);d.text(ex,122,y+4.5*svc.length);d.setTextColor(19,33,63)}
      const dt=dtLista(x.it.prev);d.setFontSize(9.5);if(dt.c==='late'){d.setTextColor(198,40,40);d.setFont('helvetica','bold')}else if(dt.c){d.setTextColor(178,106,0);d.setFont('helvetica','bold')}d.text(br(x.it.prev).slice(0,5),200,y,{align:'right'});if(dt.c)d.text(dt.c==='late'?'atrasado':'hoje',200,y+4.5,{align:'right'});d.setTextColor(19,33,63);d.setFont('helvetica','normal');
      y+=h;d.setDrawColor(214,219,230);d.line(8,y-4.5,202,y-4.5)});
    if(!l.length){d.setFontSize(10);d.text('Nenhum par pendente neste tipo de serviço.',10,y)}
    y=Math.min(y+8,285);d.setDrawColor(19,33,63);d.setFontSize(9);d.text('Conferido por: ______________________________',10,y)});
  await baixar(`Lista de servico ${g==='todos'?'':g+' '}${loja} ${hoje()}.pdf`,d.output('blob'))}
function colCliente(l){const showU=filtroUnid()==='todas';
  const card=x=>{const avE=envPronto(x.o,x.it,x.u),av=!!avE;return `<div class="kard${x.d>=3?' parado':''}"><div class="row" style="justify-content:space-between"><span class="row" style="gap:6px">${nichoTag(x.o)}<b class="click" data-os="${esc(x.o.id)}" style="cursor:pointer;text-decoration:underline">${esc(x.it.lacre)}</b></span><span class="sub ${x.d>=3?'late':''}" style="white-space:nowrap">${x.d===0?'hoje':x.d===1?'1 dia':`${x.d} dias`}</span></div>
   <div>${esc(descItem(x.it))} · ${esc(x.o.cliente?.nome)}</div>
   ${av?`<div class="env-ok env-1l" title="Avisado em ${esc(brdt(avE.em))}">✓ Avisado ${brdt(avE.em).slice(0,5)} ${brdt(avE.em).slice(-5)}${quemEnv(avE)}</div>`:''}<div class="sub">${av?'':'<span class="late">Não avisado</span> · '}${saldo(x.o)>0?`a receber ${brl(saldo(x.o))}`:'já pago'}</div>
   <div class="row" style="margin-top:6px;gap:6px"><a class="btn s wa" href="${esc(waLink(x.o.cliente?.tel,montarMsg(tplPronto(),x.o)))}" target="_blank" rel="noopener" data-envos="${esc(x.o.id)}">${av?'Avisar de novo':'Avisar'}</a><button type="button" class="btn s p" data-act="verOS" data-os="${esc(x.o.id)}">Entregar</button></div></div>`};
  let corpo='';
  if(!l.length)corpo='<p class="empty">Vazio</p>';
  else if(showU){const por={};l.forEach(x=>{(por[x.o.unidade]=por[x.o.unidade]||[]).push(x)});corpo=Object.entries(por).sort((a,b)=>(S.unid[a[0]]?.ordem||0)-(S.unid[b[0]]?.ordem||0)).map(([un,g])=>{const u=S.unid[un];return `<div class="grp"><div class="row" style="justify-content:space-between"><b><span class="etqchip" style="${estChip(u?.cor)}">${esc(siglaDe(u))}</span>No: ${esc(u?.nome||un)}</b><span class="chip">${g.length} par(es)</span></div><button type="button" class="btn s" style="margin:6px 0 4px" data-act="confNicho" data-un="${esc(un)}">Conferência por nicho</button><div class="kcards">${g.map(card).join('')}</div></div>`}).join('')}
  else corpo=`<button type="button" class="btn s" style="margin:0 0 8px" data-act="confNicho" data-un="${esc(filtroUnid())}">Conferência por nicho</button><div class="kcards">`+l.map(card).join('')+'</div>';
  return `<div class="col col-cli${l.length?'':' vz'}"><h3><span>No box, aguardando o cliente${Q('Pares prontos que já estão na loja esperando o cliente buscar, do mais antigo para o mais novo. A partir de 3 dias ficam em vermelho. Use Avisar para mandar a mensagem de pronto no WhatsApp e Entregar para abrir a OS e receber.')}</span><span class="chip">${l.length}</span></h3>${corpo}</div>`}
async function moverLote(un,etapa){const nx={recebido:'enviado',enviado:'servico',pronto:'devolvido'}[etapa];const u=S.unid[un];
  const l=itensProd().filter(x=>x.o.unidade===un&&x.it.etapa===etapa&&!x.u?.local);const por={};l.forEach(x=>{(por[x.o.id]=por[x.o.id]||[]).push(x.i)});
  const agora=new Date().toISOString();let n=0;
  for(const [id,idxs] of Object.entries(por)){const o=S.os[id];const itens=clone(o.itens);idxs.forEach(i=>{if(itens[i].etapa===etapa&&podeMover(etapa,nx,uv(itens[i],u))){itens[i].etapa=nx;itens[i].hist=[...(itens[i].hist||[]),{e:nx,em:agora,por:S.uid}];n++}});
    if(!await w('os/'+id,{itens,atualizado:agora},'update'))break}
  toast(`${n} par(es) atualizados.`)}
async function pdfNichos(un){
  const l=itensProd().filter(x=>(!un||un==='todas'||x.o.unidade===un)&&prontoCliente(x.it,x.u));if(!l.length){toast('Nenhum par pronto na loja.');return}
  const u=un&&un!=='todas'?S.unid[un]||{}:{nome:'Todas as lojas'};const J=await carregarPDF();const d=new J({unit:'mm',format:'a4'});
  d.setFillColor(19,33,63);d.rect(0,0,210,22,'F');d.setTextColor(247,197,49);d.setFont('helvetica','bold');d.setFontSize(14);d.text('CONFERÊNCIA DA PRATELEIRA DE PRONTOS · '+(u.nome||'').toUpperCase(),10,14);
  d.setTextColor(19,33,63);d.setFontSize(9.5);d.setFont('helvetica','normal');d.text(`Emitida em ${brdt(new Date().toISOString())} · ${l.length} par(es). Confira cada nicho: o par tem que estar no nicho do último número da OS.`,10,29);
  let y=38;const dias=x=>{const r=readyIso(x.it,x.u);return r?Math.max(0,diasEntre(ymdOf(r),hoje())):0};
  for(let n=0;n<10;n++){const g=l.filter(x=>nicho(x.o)===String(n)).sort((a,b)=>(a.it.lacre||'').localeCompare(b.it.lacre||''));
    if(y>262){d.addPage();y=20}d.setFillColor(247,197,49);d.rect(8,y-5,194,7.5,'F');d.setFont('helvetica','bold');d.setFontSize(11);d.text(`NICHO ${n}`,10,y);d.setFontSize(9);d.text(`${g.length} par(es)`,200,y,{align:'right'});y+=8;
    d.setFont('helvetica','normal');d.setFontSize(9);if(!g.length){d.setTextColor(120);d.text('vazio',22,y);d.setTextColor(19,33,63);y+=7;continue}
    g.forEach(x=>{if(y>275){d.addPage();y=20}d.setDrawColor(19,33,63);d.rect(11,y-3.5,4,4);d.text(x.it.lacre||'',20,y);d.text(d.splitTextToSize(x.o.cliente?.nome||'',45)[0]||'',50,y);d.text(d.splitTextToSize(descItem(x.it),58)[0]||'',98,y);
      const dd=dias(x);d.text(dd===0?'hoje':dd===1?'1 dia':dd+' dias',170,y,{align:'right'});d.text(saldo(x.o)>0?brl(saldo(x.o)):'pago',200,y,{align:'right'});y+=6;d.setDrawColor(225);d.line(8,y-3.5,202,y-3.5)});y+=4}
  if(y>250){d.addPage();y=30}y+=10;d.setDrawColor(19,33,63);d.line(10,y,90,y);d.setFontSize(9);d.text('Conferido por (nome, data e hora)',10,y+5);
  await baixar(`Conferencia nichos ${u.nome||''} ${hoje()}.pdf`,d.output('blob'))}
async function pdfRomaneio(un,etapa){
  const l=itensProd().filter(x=>x.o.unidade===un&&x.it.etapa===etapa&&!x.u?.local);if(!l.length)return;const u=S.unid[un]||{};
  const J=await carregarPDF();const d=new J({unit:'mm',format:'a4'});const tit=etapa==='pronto'?`Devolução: Central → ${u.nome}`:`Envio: ${u.nome} → Central`;
  d.setFillColor(19,33,63);d.rect(0,0,210,22,'F');d.setTextColor(247,197,49);d.setFont('helvetica','bold');d.setFontSize(15);d.text('ROMANEIO · '+tit,10,14);
  d.setTextColor(19,33,63);d.setFontSize(10);d.setFont('helvetica','normal');d.text(`Emitido em ${brdt(new Date().toISOString())} · ${l.length} par(es)`,10,30);
  let y=40;d.setFont('helvetica','bold');[[10,'Conf.'],[22,'Lacre'],[50,'Cliente'],[95,'Item'],[140,'Serviços'],[200,'Entrega']].forEach(([x,t],k)=>d.text(t,x,y,k===5?{align:'right'}:undefined));d.line(8,y+2,202,y+2);y+=8;d.setFont('helvetica','normal');d.setFontSize(9);
  l.forEach(x=>{if(y>270){d.addPage();y=20}d.rect(11,y-3.5,4,4);d.text(x.it.lacre,22,y);d.text(d.splitTextToSize(x.o.cliente?.nome||'',42)[0]||'',50,y);d.text(d.splitTextToSize(descItem(x.it),43)[0]||'',95,y);
    const sv=d.splitTextToSize(x.it.servicos.map(s=>s.nome).join(' + '),46).slice(0,2);d.text(sv,140,y);d.text(brCurto(x.it.prev),200,y,{align:'right'});y+=5*sv.length+2;d.setDrawColor(225);d.line(8,y-3,202,y-3)});
  y=Math.max(y+20,250);d.setDrawColor(19,33,63);d.line(10,y,90,y);d.line(115,y,195,y);d.setFontSize(9);d.text('Entregue por (nome e hora)',10,y+5);d.text('Recebido por (nome e hora)',115,y+5);
  await baixar(`Romaneio ${etapa==='pronto'?'devolucao':'envio'} ${u.nome} ${hoje()}.pdf`,d.output('blob'))}

/* ============ financeiro: dados ============ */
function lancamentos(filtroData,un){return memo('lanc|'+(un||''),()=>lancamentos_(()=>true,un)).filter(l=>filtroData(l.data))}
function lancamentos_(filtroData,un){ // receitas (pagamentos de OS + vendas avulsas)
  const out=[];for(const o of Object.values(S.os)){if(un&&un!=='todas'&&o.unidade!==un)continue;for(const p of o.pagamentos||[]){const d=ymdOf(p.em);if(filtroData(d))out.push({data:d,em:p.em,unidade:o.unidade,origem:'OS '+o.numFmt,cliente:o.cliente?.nome,forma:p.nomeForma,formaId:p.forma,valor:p.valor,taxa:p.taxa,osId:o.id})}}
  for(const v of Object.values(S.vend)){if(un&&un!=='todas'&&v.unidade!==un)continue;if(filtroData(v.data))out.push({data:v.data,em:v.em,unidade:v.unidade,origem:'Venda: '+v.desc,cliente:'',forma:v.nomeForma,formaId:v.forma,valor:v.valor,taxa:v.taxa,vendaId:v.id,estornada:!!v.estorno});
    if(v.estorno){const d=ymdOf(v.estorno.em);if(filtroData(d))out.push({data:d,em:v.estorno.em,unidade:v.unidade,origem:'Estorno: '+v.desc,cliente:v.estorno.motivo,forma:v.nomeForma,formaId:v.forma,valor:-v.valor,taxa:0,estornoDe:v.id})}}
  return out.sort((a,b)=>a.em<b.em?-1:1)}
// despesas pagas (regime de caixa). nat: 'despesa' (operação, padrão), 'investimento' ou 'todas'. Conta a pagar ainda não paga não entra.
function despesasDe(filtroData,un,nat='despesa'){return Object.values(S.desp).filter(d=>d.status!=='apagar'&&(nat==='todas'||(d.natureza==='investimento'?'investimento':'despesa')===nat)&&(!un||un==='todas'||d.unidade===un)&&filtroData(d.data)).sort((a,b)=>a.data<b.data?-1:1)}
const addMeses=(y,k)=>{const[a,m,d]=y.split('-').map(Number);const t=new Date(a,m-1+k,1);const ult=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();t.setDate(Math.min(d,ult));return ymd(t)};
const Q_INV='Investimento é a compra de algo que vai durar e ser usado por muito tempo, como máquina, móveis, reforma ou equipamento. Ele fica fora do resultado da operação e aparece separado. Assim dá para ver se a operação dá lucro e quanto sobra depois de pagar os investimentos. Exemplo: uma máquina em 20x vira 20 parcelas, e cada parcela paga entra como investimento no mês do pagamento. Produto de limpeza, tinta, aluguel, salário e comissão são despesa da operação, não investimento.';
const Q_TIPO='Avulsa: uma compra só, como produto de limpeza. Todo mês: gera um lançamento por mês, como o aluguel; lance 12 meses de cada vez e, quando acabar, lance os próximos já com o reajuste (o Painel avisa 45 dias antes). Parcelada: uma compra dividida em parcelas, como uma máquina em 20x; gera uma parcela por mês com o vencimento.';
function contasAPagar(un){return Object.values(S.desp).filter(d=>d.status==='apagar'&&(!un||un==='todas'||d.unidade===un)).sort((a,b)=>(a.venc||a.data).localeCompare(b.venc||b.data))}
// custo de material estimado de um serviço da OS (cadastro atual do serviço)
function custoMatServ(sv){const c=S.serv[sv.sid]||Object.values(S.serv).find(x=>x.nome===sv.nome);return c?.custoMat||0}
function custoMatOS(o){return o.itens.reduce((a,it)=>a+it.servicos.reduce((b,sv)=>b+custoMatServ(sv),0),0)}
function porForma(ls){const m={};ls.forEach(l=>{const k=l.forma||'—';m[k]=m[k]||{v:0,t:0,n:0};m[k].v+=l.valor;m[k].t+=l.taxa;m[k].n++});return m}

/* ============ CAIXA ============ */
function vCaixa(){
  const p=papel();const un=filtroUnid();
  if(un==='todas'||!un)return `<h1>Caixa do dia</h1><div class="card"><p>Escolha uma unidade no topo para ver o caixa.</p></div>`;
  const d=S.caixaDia;const ls=lancamentos(x=>x===d,un);const ds=despesasDe(x=>x===d,un,'todas');const pf=porForma(ls);
  const bruto=ls.reduce((a,l)=>a+l.valor,0),tx=ls.reduce((a,l)=>a+l.taxa,0),sai=ds.reduce((a,x)=>a+x.valor,0);
  const din=ls.filter(l=>l.formaId==='dinheiro').reduce((a,l)=>a+l.valor,0)-ds.filter(x=>x.forma==='dinheiro').reduce((a,x)=>a+x.valor,0);
  const acess=servicosAtivos().filter(s=>s.cat==='Acessórios');const vf=S.vendaForm||(S.vendaForm={item:acess[0]?.id||'',qtd:'1',valor:'',forma:'pix',desc:''});
  const fx=S.saidaForm||(S.saidaForm={desc:'',valor:'',cat:'Logística (motoboy)'});const fch=fechado(un,d.slice(0,7));
  return `<h1>Caixa do dia · ${esc(S.unid[un]?.nome)}</h1>
  <div class="row" style="margin-bottom:14px"><label style="max-width:220px">Dia<input type="date" id="caixaDia" value="${esc(d)}"></label></div>
  ${fch?`<p class="warn">O mês está fechado no financeiro: lançamentos bloqueados.</p>`:''}
  <div class="grid" style="margin-bottom:16px"><div class="kpi y"><span>Recebido (bruto)</span><b>${brl(bruto)}</b></div><div class="kpi"><span>Taxas da maquininha${Q("Desconto da maquininha sobre os recebimentos do dia.")}</span><b>${brl(tx)}</b></div><div class="kpi"><span>Saídas do caixa</span><b>${brl(sai)}</b></div><div class="kpi n"><span>Dinheiro em espécie no caixa${Q("Recebido em dinheiro no dia menos as saídas pagas em dinheiro. Deve bater com a gaveta.")}</span><b>${brl(din)}</b></div></div>
  <div class="g2"><div class="card"><h3>Por forma de pagamento</h3>${Object.keys(pf).length?`<table><tbody>${Object.entries(pf).map(([k,v])=>`<tr><td>${esc(k)} <span class="sub">(${v.n})</span></td><td class="num">${brl(v.v)}</td><td class="num sub">taxa ${brl(v.t)}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Nenhum recebimento.</p>'}</div>
  <div class="card"><h3>Venda no balcão</h3>${acess.length?`<div class="grid"><label>Produto<select data-vf="item">${acess.map(s=>`<option value="${esc(s.id)}"${vf.item===s.id?' selected':''}>${esc(s.nome)} · ${brl(precoServ(s))}</option>`).join('')}<option value="outro"${vf.item==='outro'?' selected':''}>Outro</option></select></label>
   ${vf.item==='outro'?`<label>Descrição<input data-vf="desc" value="${esc(vf.desc)}"></label><label>Valor (R$)<input data-vf="valor" inputmode="decimal" value="${esc(vf.valor)}"></label>`:`<label>Quantidade<input data-vf="qtd" inputmode="numeric" value="${esc(vf.qtd)}"></label>`}
   <label>Forma<select data-vf="forma">${taxas().map(t=>`<option value="${esc(t.id)}"${vf.forma===t.id?' selected':''}>${esc(t.nome)}</option>`).join('')}</select></label></div><p><button class="btn p" data-act="vender" ${fch?'disabled':''}>Registrar venda</button></p>`:'<p class="note">Cadastre produtos na categoria "Acessórios".</p>'}</div></div>
  <div class="card"><h3>Saída do caixa (pago em dinheiro)</h3><div class="grid"><label>Descrição<input data-sx="desc" value="${esc(fx.desc)}"></label><label>Valor (R$)<input data-sx="valor" inputmode="decimal" value="${esc(fx.valor)}"></label><label>Categoria<select data-sx="cat">${CATS_DESP.map(c=>`<option${fx.cat===c?' selected':''}>${c}</option>`).join('')}</select></label></div><p><button class="btn" data-act="saida" ${fch?'disabled':''}>Registrar saída</button></p></div>
  <div class="card"><h3>Movimento do dia</h3>${ls.length||ds.length?`<table class="stack cm"><thead><tr><th>Hora</th><th>Origem</th><th>Forma</th><th class="num">Valor</th><th></th></tr></thead><tbody>${ls.map(l=>`<tr${l.osId?` class="click" data-os="${esc(l.osId)}"`:''}><td>${brdt(l.em).slice(11)}</td><td>${esc(l.origem)}${l.estornada?' <span class="chip">estornada</span>':''}${l.cliente?`<div class="sub">${l.estornoDe?'Motivo: ':''}${esc(l.cliente)}</div>`:''}${S.estVenda===l.vendaId&&l.vendaId?`<div class="row" style="margin-top:6px"><input id="estMot" placeholder="Motivo do estorno" style="max-width:260px"><button class="btn s r" data-act="estOK" data-id="${esc(l.vendaId)}">Confirmar estorno</button><button class="btn s" data-act="estNao">Desistir</button></div>`:''}</td><td>${esc(l.forma)}</td><td class="num ${l.valor<0?'late':'ok'}">${l.valor<0?'− '+brl(-l.valor):brl(l.valor)}</td><td>${l.vendaId&&!l.estornada&&podeEstornar(l)&&S.estVenda!==l.vendaId?`<button class="btn s" data-act="estVenda" data-id="${esc(l.vendaId)}">Estornar</button>`:''}</td></tr>`).join('')}${ds.map(x=>`<tr><td>—</td><td>Saída: ${esc(x.desc)}<div class="sub">${esc(x.cat)}</div></td><td>${esc(x.forma==='dinheiro'?'Dinheiro':x.forma||'')}</td><td class="num late">− ${brl(x.valor)}</td><td></td></tr>`).join('')}</tbody></table>`:'<p class="empty">Sem movimento neste dia.</p>'}</div>`}
// estorno de venda no balcão: atendente e gerente no mesmo dia; administrador em qualquer dia de mês aberto
function podeEstornar(l){const p=papel();if(fechado(l.unidade,hoje().slice(0,7)))return false;return p==='dono'||(['gerente','atendente'].includes(p)&&l.data===hoje())}
async function estornarVenda(id){const v=S.vend[id];if(!v)return;const m=($('#estMot')?.value||'').trim();if(m.length<3){toast('Informe o motivo do estorno.');return}
  if(await w('vendas/'+id,{estorno:{motivo:m,em:new Date().toISOString(),por:S.uid}},'update')){S.estVenda=null;toast('Venda estornada.')}}
async function vender(){const un=filtroUnid();const vf=S.vendaForm;const tx=taxaPorId(vf.forma);let desc,valor;
  if(vf.item==='outro'){desc=vf.desc.trim();valor=parseBRL(vf.valor)}else{const s=S.serv[vf.item];const q=Math.max(1,parseInt(vf.qtd)||1);desc=`${q}× ${s.nome}`;valor=(precoServ(s)||0)*q}
  if(!desc||!valor){toast('Preencha produto e valor.');return}if(fechado(un,S.caixaDia.slice(0,7))){toast('Mês fechado.');return}
  const id=rid()+rid();const agora=new Date();const em=S.caixaDia===hoje()?agora.toISOString():new Date(fromYmd(S.caixaDia).setHours(12)).toISOString();
  const ok=await w('vendas/'+id,{unidade:un,data:S.caixaDia,em,desc,valor,forma:tx.id,nomeForma:tx.nome,pct:tx.pct,taxa:Math.round(valor*tx.pct/100),por:S.uid});if(ok){S.vendaForm=null;toast('Venda registrada.')}}
async function saida(){const un=filtroUnid();const f=S.saidaForm;const v=parseBRL(f.valor);if(!f.desc.trim()||!v){toast('Preencha descrição e valor.');return}if(fechado(un,S.caixaDia.slice(0,7))){toast('Mês fechado.');return}
  const ok=await w('desp/'+rid()+rid(),{unidade:un,data:S.caixaDia,cat:f.cat,desc:f.desc.trim(),valor:v,forma:'dinheiro',por:S.uid,criado:new Date().toISOString(),origem:'caixa'});if(ok){S.saidaForm=null;toast('Saída registrada.')}}

/* ============ FINANCEIRO ============ */
function vFinanceiro(){
  const p=papel();const ro=p!=='dono';const ym=S.finMes;const un=S.unitSel;const inM=d=>d&&d.slice(0,7)===ym;
  const ls=lancamentos(inM,un);const ds=despesasDe(inM,un);const dsInv=despesasDe(inM,un,'investimento');
  const bruto=ls.reduce((a,l)=>a+l.valor,0),tx=ls.reduce((a,l)=>a+l.taxa,0),liq=bruto-tx,dsp=ds.reduce((a,x)=>a+x.valor,0),res=liq-dsp,inv=dsInv.reduce((a,x)=>a+x.valor,0),resInv=res-inv;
  const apagar=contasAPagar(un);const lim30=addMeses(hoje(),1);const ap30=apagar.filter(x=>(x.venc||x.data)<=lim30);const venc=apagar.filter(x=>(x.venc||x.data)<hoje());
  const osMes=Object.values(S.os).filter(o=>inM(o.entradaYmd)&&o.status!=='cancelada'&&(un==='todas'||o.unidade===un));const cMat=osMes.reduce((a,o)=>a+custoMatOS(o),0);
  const pf=porForma(ls);const porCat={};ds.forEach(x=>porCat[x.cat||"Sem categoria"]=(porCat[x.cat||"Sem categoria"]||0)+x.valor);const maxCat=Math.max(1,...Object.values(porCat));
  const aReceber=Object.values(S.os).filter(o=>o.status!=='cancelada'&&saldo(o)>0&&(un==='todas'||o.unidade===un));const totRec=aReceber.reduce((a,o)=>a+saldo(o),0);
  const descontos=Object.values(S.os).filter(o=>inM(o.entradaYmd)&&o.desconto>0&&o.status!=='cancelada'&&(un==='todas'||o.unidade===un));
  const nOS=Object.values(S.os).filter(o=>inM(o.entradaYmd)&&o.status!=='cancelada'&&(un==='todas'||o.unidade===un));const pares=nOS.reduce((a,o)=>a+o.itens.length,0);
  // rateio da central
  let rateio='';
  if(un==='todas'){const boxes=boxesAtivos().concat(Object.values(S.unid).filter(u=>u.tipo!=='central'&&u.ativa===false));const centrais=Object.values(S.unid).filter(u=>u.tipo==='central');
    const despCentral=despesasDe(inM,'todas').filter(d=>centrais.some(c=>c.id===d.unidade)).reduce((a,x)=>a+x.valor,0);
    const linhas=boxes.map(b=>{const l=lancamentos(inM,b.id);const r=l.reduce((a,x)=>a+x.valor-x.taxa,0);const d=despesasDe(inM,b.id).reduce((a,x)=>a+x.valor,0);return {b,r,d}}).filter(x=>x.r||x.d||x.b.ativa!==false);
    const totR=linhas.reduce((a,x)=>a+x.r,0);
    rateio=`<div class="card"><h2>Resultado por unidade</h2><p class="note">Despesas da operação central (${brl(despCentral)}) rateadas pela participação de cada box na receita líquida do mês.</p><table class="stack cm"><thead><tr><th>Unidade</th><th class="num">Receita líquida</th><th class="num">Despesas diretas</th><th class="num">Rateio central</th><th class="num">Resultado</th></tr></thead><tbody>${linhas.map(x=>{const rt=totR?Math.round(despCentral*x.r/totR):0;const rs=x.r-x.d-rt;return `<tr><td>${esc(x.b.nome)}</td><td class="num">${brl(x.r)}</td><td class="num">${brl(x.d)}</td><td class="num">${brl(rt)}</td><td class="num ${rs<0?'late':'ok'}">${brl(rs)}</td></tr>`}).join('')}</tbody></table>${!totR&&despCentral?'<p class="note">Sem receita no mês: o rateio fica zerado.</p>':''}</div>`}
  const df=S.despForm||(S.despForm={tipo:'avulsa',natureza:'despesa',situacao:'pago',data:hoje(),unidade:un!=='todas'?un:(Object.values(S.unid)[0]?.id||''),cat:CATS_DESP[0],desc:'',valor:'',n:'12',forma:'pix'});
  const unids=un==='todas'?Object.values(S.unid):[S.unid[un]].filter(Boolean);const fechados=unids.filter(u=>fechado(u.id,ym));
  return `<h1>Financeiro · ${mesNome(ym)}${un!=='todas'?' · '+esc(S.unid[un]?.nome):''}</h1>
  <div class="row fin-top" style="margin-bottom:14px"><label style="max-width:200px">Mês<input type="month" id="finMes" value="${esc(ym)}"></label>
  ${S.dl?`<button class="btn" data-act="csv" style="align-self:flex-end">Exportar CSV</button>`:''}
  ${p==='dono'?(fechados.length===unids.length&&unids.length?`<button class="btn r" data-act="reabrir" style="align-self:flex-end">Reabrir mês</button>`:`<button class="btn" data-act="fecharMes" style="align-self:flex-end">Fechar mês</button>`):''}</div>
  ${fechados.length?`<p class="warn">Mês fechado em: ${fechados.map(u=>esc(u.nome)).join(', ')}. Pagamentos, vendas e despesas desse mês ficam travados.</p>`:''}
  <p class="note">Regime de caixa: receitas na data em que o dinheiro entrou. Taxas de cartão e Pix na maquininha são absorvidas pelo ateliê.</p>
  <div class="kgrid kg-fin" style="margin-bottom:16px"><div class="kpi y"><span>Receita bruta${Q("Tudo o que entrou no mês (pagamentos de OS e vendas no balcão), antes das taxas da maquininha.")}</span><b>${brl(bruto)}</b></div><div class="kpi"><span>Taxas${Q("Quanto a maquininha descontou (cartão e Pix na maquininha). O ateliê absorve esse custo.")}</span><b>${brl(tx)}</b></div><div class="kpi"><span>Receita líquida${Q("Receita bruta menos as taxas.")}</span><b>${brl(liq)}</b></div><div class="kpi"><span>Despesas${Q("Despesas da operação pagas no mês, incluindo as saídas do caixa. Investimentos e contas ainda não pagas ficam de fora.")}</span><b>${brl(dsp)}</b></div><div class="kpi ${res<0?'red':'n'}"><span>Resultado da operação${Q("Receita líquida menos as despesas da operação, no regime de caixa. Mostra se o dia a dia do ateliê dá lucro, sem contar os investimentos.")}</span><b>${brl(res)}</b></div></div>
  <div class="kgrid kg-fin" style="margin-bottom:16px"><div class="kpi b"><span>Investimentos pagos${Q(Q_INV)}</span><b>${brl(inv)}</b></div><div class="kpi ${resInv<0?'red':'g'}"><span>Resultado após investimentos${Q("Resultado da operação menos as parcelas de investimento pagas no mês. É o que sobrou no caixa depois de tudo.")}</span><b>${brl(resInv)}</b></div><div class="kpi ${venc.length?'red':'o'}"><span>A pagar em 30 dias${Q("Contas lançadas e ainda não pagas que vencem até daqui a 30 dias, incluindo as vencidas.")}</span><b>${brl(ap30.reduce((a,x)=>a+x.valor,0))}</b><span class="sub">${ap30.length} conta(s)${venc.length?` · ${venc.length} vencida(s)`:''}</span></div><div class="kpi"><span>Custo de material (estimado)${Q("Soma do custo de material cadastrado em cada serviço (Configurações › Serviços) para as OS abertas no mês. É uma estimativa e não entra no resultado. Se a compra desse material também for lançada como despesa, ela já está no resultado: não some as duas.")}</span><b>${brl(cMat)}</b><span class="sub">${osMes.length} OS do mês</span></div></div>
  <div class="kgrid kg-fin" style="margin-bottom:16px"><div class="kpi"><span>OS abertas no mês</span><b>${nOS.length}</b></div><div class="kpi"><span>Pares recebidos</span><b>${pares}</b></div><div class="kpi"><span>Ticket médio por par</span><b>${pares?brl(Math.round(nOS.reduce((a,o)=>a+o.total,0)/pares)):'—'}</b></div><div class="kpi"><span>A receber (hoje)${Q("Saldo em aberto de todas as OS não canceladas, inclusive as entregues com saldo pendente.")}</span><b>${brl(totRec)}</b></div></div>
  ${rateio}
  <div class="g2"><div class="card"><h3>Receita por forma de pagamento</h3>${Object.keys(pf).length?`<table><thead><tr><th>Forma</th><th class="num">Bruto</th><th class="num">Taxa</th></tr></thead><tbody>${Object.entries(pf).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="num">${brl(v.v)}</td><td class="num">${brl(v.t)}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Sem receitas no mês.</p>'}</div>
  <div class="card"><h3>Despesas por categoria</h3>${Object.keys(porCat).length?Object.entries(porCat).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<div style="margin:6px 0"><div class="row" style="justify-content:space-between"><span>${esc(c)}</span><b>${brl(v)}</b></div><div class="bar" style="width:${Math.max(2,v/maxCat*100)}%"></div></div>`).join(''):'<p class="empty">Sem despesas no mês.</p>'}</div></div>
  ${ro?'':htmlFormDesp(df)}
  ${htmlAPagar(apagar,ro)}
  <div class="card"><h3>Pagas no mês</h3>${ds.length||dsInv.length?`<table class="stack cm cm-desp"><thead><tr><th>Data</th><th>Unidade</th><th>Categoria</th><th>Descrição</th><th class="num">Valor</th>${ro?'':'<th></th>'}</tr></thead><tbody>${[...ds,...dsInv].sort((a,b)=>a.data<b.data?-1:1).map(x=>`<tr><td>${br(x.data)}</td><td>${esc(S.unid[x.unidade]?.nome)}</td><td>${esc(x.cat)}${x.natureza==='investimento'?' <span class="chip c-inv">investimento</span>':''}</td><td class="cm-t">${esc(x.desc)}${x.de>1?` <span class="sub">${x.tipo==='mensal'?'mês':'parcela'} ${x.parc}/${x.de}</span>`:''}</td><td class="num">${brl(x.valor)}</td>${ro?'':`<td class="cm-nl cm-r"><button class="btn s r" data-act="rmDesp" data-id="${esc(x.id)}">Excluir</button></td>`}</tr>`).join('')}</tbody></table>`:'<p class="empty">Nenhuma despesa lançada.</p>'}</div>
  <div class="g2"><div class="card"><h3>A receber</h3>${aReceber.length?`<table><tbody>${aReceber.sort((a,b)=>a.entrada<b.entrada?-1:1).map(o=>`<tr class="click" data-os="${esc(o.id)}"><td><b>${esc(o.numFmt)}</b> ${esc(o.cliente?.nome)}<div class="sub">${br(o.entradaYmd)}${o.entregaComSaldo?' · entregue com saldo':''}</div></td><td class="num late">${brl(saldo(o))}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Nada a receber.</p>'}</div>
  <div class="card"><h3>Descontos concedidos no mês</h3>${descontos.length?`<table><tbody>${descontos.map(o=>`<tr class="click" data-os="${esc(o.id)}"><td><b>${esc(o.numFmt)}</b> ${esc(o.cliente?.nome)}<div class="sub">${esc(o.motivoDesc)}</div></td><td class="num">${brl(o.desconto)}</td></tr>`).join('')}</tbody></table><p class="note">Total: ${brl(descontos.reduce((a,o)=>a+o.desconto,0))}</p>`:'<p class="empty">Nenhum desconto.</p>'}</div></div>`}
const FORMAS_DESP=[['pix','Pix/transferência'],['dinheiro','Dinheiro do caixa'],['boleto','Boleto'],['cartao','Cartão da empresa']];
function prevDesp(df){const v=parseBRL(df.valor||'0');const n=df.tipo==='avulsa'?1:Math.max(0,parseInt(df.n)||0);if(!v||!n||!df.data)return '';
  if(df.tipo==='avulsa')return `Vai lançar ${brl(v)} ${df.situacao==='pago'?'como pago em':'a pagar em'} ${br(df.data)}.`;
  return `Vai gerar ${n} lançamento(s) de ${brl(v)}, de ${br(df.data)} a ${br(addMeses(df.data,n-1))} · total ${brl(v*n)}.${df.situacao==='pago'?' O primeiro já entra como pago.':''}`}
function htmlFormDesp(df){const t=df.tipo||'avulsa';const av=t==='avulsa';
  return `<div class="card" id="formDesp"><h3>Lançar despesa ou investimento${Q(Q_TIPO)}</h3><div class="grid">
   <label>Tipo<select data-df="tipo">${[['avulsa','Avulsa (uma vez)'],['mensal','Todo mês, por alguns meses'],['parcelada','Parcelada']].map(([k,n])=>`<option value="${k}"${t===k?' selected':''}>${n}</option>`).join('')}</select></label>
   <label><span>É despesa ou investimento?${Q(Q_INV)}</span><select data-df="natureza"><option value="despesa"${df.natureza!=='investimento'?' selected':''}>Despesa da operação</option><option value="investimento"${df.natureza==='investimento'?' selected':''}>Investimento</option></select></label>
   <label>${av?'Data':'1º vencimento'}<input type="date" data-df="data" value="${esc(df.data)}"></label>
   <label>Unidade<select data-df="unidade">${Object.values(S.unid).map(u=>`<option value="${esc(u.id)}"${df.unidade===u.id?' selected':''}>${esc(u.nome)}</option>`).join('')}</select></label>
   <label>Categoria<select data-df="cat">${CATS_DESP.map(c=>`<option${df.cat===c?' selected':''}>${c}</option>`).join('')}</select></label>
   <label>Descrição<input data-df="desc" value="${esc(df.desc)}" placeholder="${av?'ex.: produto de limpeza':t==='mensal'?'ex.: aluguel do box':'ex.: máquina de lavar'}"></label>
   <label>${av?'Valor (R$)':t==='mensal'?'Valor por mês (R$)':'Valor de cada parcela (R$)'}<input data-df="valor" inputmode="decimal" value="${esc(df.valor)}"></label>
   ${av?'':`<label>${t==='mensal'?'Quantos meses':'Nº de parcelas'}<input data-df="n" inputmode="numeric" value="${esc(df.n)}"></label>`}
   <label>${av?'Situação':'1º lançamento'}<select data-df="situacao"><option value="pago"${df.situacao==='pago'?' selected':''}>${av?'Já está pago':'Já foi pago'}</option><option value="apagar"${df.situacao!=='pago'?' selected':''}>A pagar</option></select></label>
   <label>Pago com<select data-df="forma">${FORMAS_DESP.map(([k,n])=>`<option value="${k}"${df.forma===k?' selected':''}>${n}</option>`).join('')}</select></label></div>
   <p class="note" id="dfPrev">${prevDesp(df)}</p><p><button class="btn p" data-act="addDesp">${av?'Lançar':'Gerar lançamentos'}</button></p></div>`}
function htmlAPagar(l,ro){const h=hoje();if(!l.length)return `<div class="card"><h3>Contas a pagar${Q('Tudo o que foi lançado e ainda não foi pago, do vencimento mais antigo para o mais novo. Ao pagar, a conta passa a contar no resultado do mês do pagamento.')}</h3><p class="empty">Nenhuma conta a pagar.</p></div>`;
  const lim=addMeses(h,2);const vis=l.filter(x=>(x.venc||x.data)<=lim);const depois=l.length-vis.length;
  return `<div class="card"><h3>Contas a pagar${Q('Tudo o que foi lançado e ainda não foi pago, do vencimento mais antigo para o mais novo. Ao pagar, a conta passa a contar no resultado do mês do pagamento.')}</h3><table class="stack cm"><thead><tr><th>Vencimento</th><th>Descrição</th><th>Unidade</th><th class="num">Valor</th>${ro?'':'<th></th>'}</tr></thead><tbody>${vis.map(x=>{const v=x.venc||x.data;const st=v<h?'late':v===h?'warn-t':'';
   return `<tr><td class="${st}">${br(v)}${v<h?' · vencida':v===h?' · hoje':''}</td><td class="cm-t">${esc(x.desc)}${x.de>1?` <span class="sub">${x.tipo==='mensal'?'mês':'parcela'} ${x.parc}/${x.de}</span>`:''}${x.natureza==='investimento'?' <span class="chip c-inv">investimento</span>':''}</td><td>${esc(S.unid[x.unidade]?.nome)}</td><td class="num">${brl(x.valor)}</td>${ro?'':`<td class="cm-nl cm-r"><button class="btn s p" data-act="pagarDesp" data-id="${esc(x.id)}">Pagar</button></td>`}</tr>`}).join('')}</tbody></table>${depois?`<p class="note">Mais ${depois} lançamento(s) com vencimento depois de ${br(lim)} (total ${brl(l.slice(vis.length).reduce((a,x)=>a+x.valor,0))}).</p>`:''}</div>`}
function htmlPagarDesp(id){const x=S.desp[id];if(!x)return '<p>Conta não encontrada.</p>';const f=S.pagForm||(S.pagForm={data:hoje(),valor:fmtIn(x.valor),forma:x.forma||'pix'});
  const restantes=x.serie?Object.values(S.desp).filter(d=>d.serie===x.serie&&d.status==='apagar'):[];
  return `<h2>Pagar conta</h2><p><b>${esc(x.desc)}</b>${x.de>1?` · ${x.tipo==='mensal'?'mês':'parcela'} ${x.parc}/${x.de}`:''}<br><span class="note">${esc(S.unid[x.unidade]?.nome)} · ${esc(x.cat)} · vence ${br(x.venc||x.data)}</span></p>
  <div class="grid"><label>Data do pagamento<input type="date" data-pg="data" value="${esc(f.data)}"></label><label>Valor pago (R$)<input data-pg="valor" inputmode="decimal" value="${esc(f.valor)}"></label><label>Pago com<select data-pg="forma">${FORMAS_DESP.map(([k,n])=>`<option value="${k}"${f.forma===k?' selected':''}>${n}</option>`).join('')}</select></label></div>
  <p class="note">Mude o valor se a conta veio diferente (ex.: energia). O resultado do mês do pagamento é que muda.</p>
  <p class="row" style="gap:8px;flex-wrap:wrap"><button class="btn p" data-act="pagarDespOK" data-id="${esc(id)}">Confirmar pagamento</button>${papel()==='dono'?`<button class="btn r" data-act="rmDesp" data-id="${esc(id)}">Excluir esta conta</button>${restantes.length>1?`<button class="btn r" data-act="rmSerie" data-serie="${esc(x.serie)}">Excluir as ${restantes.length} não pagas desta série</button>`:''}`:''}</p>`}
async function fecharMes(reabrir){const ym=S.finMes;const un=S.unitSel;const unids=un==='todas'?Object.values(S.unid):[S.unid[un]];
  for(const u of unids){const k=`${u.id}_${ym}`;const at=S.fech[k];const log=[...(at?.log||[]),{acao:reabrir?'reaberto':'fechado',em:new Date().toISOString(),por:S.uid}];await w('fech/'+k,{unidade:u.id,mes:ym,fechado:!reabrir,log})}
  toast(reabrir?'Mês reaberto (registrado no histórico).':'Mês fechado.')}
async function csv(){const ym=S.finMes;const un=S.unitSel;const inM=d=>d&&d.slice(0,7)===ym;const q=s=>`"${String(s??'').replace(/"/g,'""')}"`;const n=c=>((c||0)/100).toFixed(2).replace('.',',');
  const rows=[['Data','Unidade','Tipo','Origem','Cliente','Forma/Categoria','Valor bruto','Taxa','Valor líquido']];
  lancamentos(inM,un).forEach(l=>rows.push([br(l.data),S.unid[l.unidade]?.nome,'Receita',l.origem,l.cliente,l.forma,n(l.valor),n(l.taxa),n(l.valor-l.taxa)]));
  despesasDe(inM,un,'todas').forEach(x=>rows.push([br(x.data),S.unid[x.unidade]?.nome,x.natureza==='investimento'?'Investimento':'Despesa',x.desc+(x.de>1?` (${x.parc}/${x.de})`:''),'',x.cat,'-'+n(x.valor),'0,00','-'+n(x.valor)]));
  await baixar(`Financeiro ${ym}${un!=='todas'?' '+(S.unid[un]?.nome||''):''}.csv`,'﻿'+rows.map(r=>r.map(q).join(';')).join('\r\n'))}

/* ============ NOTAS ============ */
/* ============ Ficha de emissão da NFS-e (copiar e colar no Emissor Nacional) ============ */
const EMISSOR_URL='https://www.nfse.gov.br/emissornacional';
const NF_TXT_PADRAO='Serviços de limpeza, restauração e conserto de calçados e artigos conforme OS {os}: {itens}.';
function textoNF(o){const u=S.unid[o.unidade]||{};const itens=o.itens.map(it=>`${descItem(it)} (${it.servicos.map(s=>s.nome).join(' + ')})`).join('; ');
  return (u.nfTexto||NF_TXT_PADRAO).replace(/\{os\}/g,o.numFmt).replace(/\{itens\}/g,itens).replace(/\{cliente\}/g,o.cliente?.nome||'').replace(/\{data\}/g,br(o.entradaYmd))}
function limiteNF(o){const p=parseInt(S.unid[o.unidade]?.nfPrazo);if(!(p>=0))return null;const d=fromYmd(o.entradaYmd);d.setDate(d.getDate()+p);return ymd(d)}
function competenciaNF(o){const e=o.itens.flatMap(it=>(it.hist||[]).filter(h=>h.e==='entregue').map(h=>ymdOf(h.em))).sort().pop();return e||hoje()}
function htmlNFEmit(id){const o=S.os[id];if(!o)return '<h2>Nota fiscal</h2><p class="empty">OS não encontrada.</p>';const u=S.unid[o.unidade]||{};
  const doc=digits(o.nf?.doc||o.cliente?.cpf||'');const lim=limiteNF(o);
  const campo=(rot,val,{copia=val,obs='',grande=false}={})=>`<div class="nfc${grande?' g':''}"><div class="nfc-l">${rot}${obs?`<span class="sub"> · ${obs}</span>`:''}</div><div class="nfc-v">${val?esc(val):'<span class="sub">—</span>'}</div>${copia?`<button type="button" class="btn s" data-act="copiarCampo" data-v="${esc(copia)}">Copiar</button>`:'<span></span>'}</div>`;
  const falta=[!u.cnpj&&'CNPJ',!u.nfCod&&'código de tributação',!u.nfAliq&&'alíquota'].filter(Boolean);
  return `<h2 style="margin-top:34px">Emitir nota · ${esc(o.numFmt)}</h2>
  <p class="note" style="margin:4px 0 12px">${esc(u.nome||'')} · entrada ${br(o.entradaYmd)}${lim?` · emitir até <b class="${lim<hoje()?'late':''}">${br(lim)}</b>`:''}</p>
  <ol class="nfp"><li>Abra o Emissor Nacional e entre com o CNPJ desta loja${u.cnpj?` (<b>${esc(fmtDoc(u.cnpj))}</b>)`:''}.</li><li>Copie cada campo abaixo e cole no lugar correspondente da nota.</li><li>Depois de emitir, informe o número da nota aqui embaixo.</li></ol>
  <p><a class="btn p" href="${EMISSOR_URL}" target="_blank" rel="noopener">Abrir Emissor Nacional ↗</a></p>
  ${falta.length?`<p class="warn">Falta configurar em Configurações › Unidades › ${esc(u.nome||'')}: ${falta.join(', ')}. Confirme com o contador.</p>`:''}
  <h3>Tomador (cliente)</h3>
  ${campo(doc.length===14?'CNPJ':'CPF',doc?fmtDoc(doc):'',{copia:doc,obs:doc?'':'cliente sem CPF/CNPJ: confira se pode emitir sem identificar'})}
  ${campo('Nome',o.cliente?.nome||'')}
  ${o.cliente?.email?campo('E-mail',o.cliente.email):''}
  ${campo('Telefone',fone(o.cliente?.tel),{copia:digits(o.cliente?.tel)})}
  <h3>Serviço</h3>
  ${campo('Data de competência',br(competenciaNF(o)),{obs:'dia da entrega ou hoje'})}
  ${campo('Código de tributação nacional',u.nfCod||'')}
  ${campo('Descrição do serviço',textoNF(o),{grande:true})}
  ${campo('Valor do serviço',brl(o.total).replace('R$','').trim(),{obs:o.desconto?`já com desconto de ${brl(o.desconto)}`:''})}
  ${campo('Alíquota do ISS',u.nfAliq?String(u.nfAliq).replace('.',',')+'%':'',{copia:u.nfAliq?String(u.nfAliq).replace('.',','):''})}
  <h3>Depois de emitir</h3>
  <div class="grid"><label><span>Número da nota${REQ}</span><input id="nfeNum" inputmode="numeric" value="${esc(S.nfeNum||'')}" autocomplete="off"></label>
   <label>PDF ou XML da nota (opcional)<input type="file" id="nfeArq" accept=".pdf,.xml,application/pdf,text/xml,application/xml"></label></div>
  <p class="row" style="margin-top:12px;gap:8px"><button class="btn p" data-act="nfeOK" data-id="${esc(o.id)}">Marcar como emitida</button><button class="btn" data-act="fechar">Depois</button></p>`}

function discrNF(o){return textoNF(o)}
/* ============ EQUIPE E PRODUÇÃO ============ */
// semana de pagamento: sábado a sexta; paga na sexta
const sextaDe=y=>{const d=fromYmd(y);d.setDate(d.getDate()+((5-d.getDay()+7)%7));return ymd(d)};
const somaDias=(y,n)=>{const d=fromYmd(y);d.setDate(d.getDate()+n);return ymd(d)};
const EQ_MOM={pronto:'quando o serviço fica pronto',entregue:'quando o par é entregue ao cliente',entrada:'quando a OS é aberta'};
const EQ_BASE={cobrado:'valor cobrado (já com o desconto da OS)',tabela:'preço de tabela (sem desconto)',pago:'valor cobrado, só depois que a OS está paga'};
function eqCfg(){return {momento:'pronto',base:'cobrado',confirmado:false,...(S.cfg?.equipe||{})}}
function regraDe(e,dia){const r=(e.regras||[]).filter(x=>x.desde<=dia).sort((a,b)=>a.desde<b.desde?1:-1)[0];return r||{tipo:'nenhum'}}
function txtRegra(r){return r.tipo==='producao'?`${String(r.pct).replace('.',',')}% da produção${r.cats?.length?' ('+r.cats.join(', ')+')':''}`:r.tipo==='semanal'?`${brl(r.valor)} por semana`:'não recebe por aqui'}
function equipeAtiva(){return Object.values(S.equipe||{}).filter(e=>e.ativo!==false).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'))}
function dataMomento(o,it,mom){if(mom==='entrada')return o.entradaYmd;const hs=it.hist||[];const h=mom==='entregue'?hs.find(x=>x.e==='entregue'):hs.find(x=>['pronto','devolvido','entregue'].includes(x.e));return h?ymdOf(h.em):null}
function baseServ(o,sv,base){const p=sv.preco||0;if(base==='tabela')return p;const f=o.subtotal>0?Math.min(1,(o.total||0)/o.subtotal):1;const v=Math.round(p*f);if(base==='pago')return saldo(o)>0?0:v;return v}
// serviços da semana (pelo momento configurado), com quem fez
function servicosSemana(F){const c=eqCfg();const ini=somaDias(F,-6);const out=[];
  Object.values(S.os).forEach(o=>{if(o.status==='cancelada')return;const q=S.prod?.[o.id]?.quem||{};
    o.itens.forEach((it,i)=>{const d=dataMomento(o,it,c.momento);if(!d||d<ini||d>F)return;it.servicos.forEach((sv,j)=>{const k=i+':'+j;out.push({o,it,sv,k,d,quem:q[k]||'',base:baseServ(o,sv,c.base)})})})});
  return out.sort((a,b)=>a.d.localeCompare(b.d)||a.o.numFmt.localeCompare(b.o.numFmt))}
function calcSemana(F){const ls=servicosSemana(F);return equipeAtiva().map(e=>{const r=regraDe(e,F);
   if(r.tipo==='producao'){const ss=ls.filter(x=>x.quem===e.id&&(!r.cats?.length||r.cats.includes(x.sv.cat)));const prod=ss.reduce((a,x)=>a+x.base,0);return {e,r,ss,prod,valor:Math.round(prod*(Number(r.pct)||0)/100)}}
   if(r.tipo==='semanal')return {e,r,ss:[],prod:0,valor:r.valor||0};return null}).filter(Boolean)}
function vEquipe(){const p=papel();const dono=p==='dono';const F=S.eqSem||(S.eqSem=sextaDe(hoje()));const ini=somaDias(F,-6);const c=eqCfg();const aba=S.eqAba||'semana';
  const fs=S.fechsem?.[F];const fechada=!!fs?.fechado;
  const abas=[['semana','Semana e fechamento'],['historico','Pagamentos anteriores'],['cadastro','Pessoas e regras']];
  let h=`<div><h1 style="margin:0">Equipe e produção</h1><p class="pg-sub">Quem fez cada serviço, o fechamento de sexta e o pagamento de cada pessoa. A semana vai de sábado a sexta.</p></div>
  <div class="subtabs" style="margin-top:12px">${abas.map(([k,n])=>`<button class="btn s ${aba===k?'p':''}" data-act="eqAba" data-k="${k}">${n}</button>`).join('')}</div>`;
  if(!c.confirmado)h+=`<div class="warn" style="margin-bottom:12px"><b>Regra de produção a confirmar.</b> Hoje o sistema conta o serviço ${EQ_MOM[c.momento]} e calcula sobre o ${EQ_BASE[c.base]}. ${dono?'Ajuste em "Pessoas e regras" quando o Gustavo confirmar.':'O administrador ajusta quando confirmar com a operação.'}</div>`;
  if(aba==='cadastro')return h+htmlEqCadastro(dono);
  if(aba==='historico')return h+htmlEqHistorico();
  const ls=servicosSemana(F);const eqs=equipeAtiva();const calc=fechada?null:calcSemana(F);const semQuem=ls.filter(x=>!x.quem);
  const filtro=S.eqSoSem;const vis=filtro?semQuem:ls;
  h+=`<div class="card"><div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><div class="row" style="gap:6px;align-items:center"><button class="btn s" data-act="eqSemNav" data-d="-7" aria-label="Semana anterior">‹</button><b>Semana de ${br(ini)} a ${br(F)}</b><button class="btn s" data-act="eqSemNav" data-d="7" aria-label="Próxima semana">›</button>${F!==sextaDe(hoje())?`<button class="btn s" data-act="eqSemNav" data-d="0">Esta semana</button>`:''}</div>
   ${fechada?`<span class="chip c-pronto">Semana fechada em ${br(ymdOf(fs.em))}</span>`:`<span class="note">${ls.length} serviço(s) · ${semQuem.length} sem quem fez</span>`}</div></div>`;
  // quem fez
  h+=`<div class="card"><h3>Quem fez cada serviço${Q('Lista os serviços que contaram nesta semana. Escolha quem fez cada um: só entra na comissão de uma pessoa o serviço marcado com o nome dela, nas categorias da regra dela. Se o Gustavo ou outra pessoa sem comissão fez, marque o nome dela: o serviço fica registrado e não gera pagamento. Deixe em branco o que ainda não sabe.')}</h3>
   ${eqs.length?'':'<p class="warn">Nenhuma pessoa cadastrada. Cadastre em "Pessoas e regras".</p>'}
   <label class="chk" style="margin:6px 0 10px"><input type="checkbox" data-act="eqSoSem"${filtro?' checked':''}> Mostrar só os sem quem fez (${semQuem.length})</label>
   ${vis.length?`<table class="stack cm"><thead><tr><th>Data</th><th>OS</th><th>Serviço</th><th class="num">Base</th><th>Quem fez</th></tr></thead><tbody>${vis.map(x=>`<tr><td>${br(x.d)}</td><td class="click cm-t" data-os="${esc(x.o.id)}"><b>${esc(x.o.numFmt)}</b> <span class="sub">${esc(x.o.cliente?.nome||'')} · ${esc(S.unid[x.o.unidade]?.nome||'')}</span></td><td>${esc(x.sv.nome)} <span class="sub">${esc(x.sv.cat||'')}</span></td><td class="num">${brl(x.base)}</td><td class="cm-nl"><select data-quem="${esc(x.o.id)}|${x.k}"${fechada?' disabled':''} style="min-width:150px"><option value="">—</option>${eqs.map(e=>`<option value="${esc(e.id)}"${x.quem===e.id?' selected':''}>${esc(e.nome)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table>`:'<p class="empty">Nenhum serviço nesta semana.</p>'}</div>`;
  // fechamento
  if(fechada){h+=`<div class="card"><h3>Fechamento da semana</h3><table class="stack cm"><thead><tr><th>Pessoa</th><th>Regra</th><th class="num">Produção</th><th class="num">A pagar</th><th>Situação</th></tr></thead><tbody>${(fs.linhas||[]).map(l=>`<tr><td class="cm-t">${esc(l.nome)}</td><td>${esc(l.regra)}</td><td class="num">${l.prod?brl(l.prod):'—'}</td><td class="num">${brl(l.valor)}</td><td>${l.pagar?'<span class="chip c-pronto">pago</span>':`<span class="chip">não pago</span> <span class="sub">${esc(l.motivo||'')}</span>`}</td></tr>`).join('')}</tbody></table>
    <p class="note">Total pago: <b>${brl((fs.linhas||[]).filter(l=>l.pagar).reduce((a,l)=>a+l.valor,0))}</b>, lançado em Financeiro como despesa "Pessoal" de ${br(F)}.${fs.manual?' Fechamento lançado à mão (pagamento feito antes do sistema).':''}</p>
    ${dono?`<p><button class="btn r s" data-act="eqReabrir">Reabrir semana</button></p>`:''}</div>`;return h}
  const st=S.eqSt||(S.eqSt={});
  h+=`<div class="card"><h3>Fechamento de sexta${Q('Prévia calculada agora com as regras de cada pessoa. Desmarque "pagar" se houver divergência e escreva o motivo. Ao fechar, a semana fica travada e cada pagamento vira uma despesa "Pessoal" paga no Financeiro, na data da sexta.')}</h3>
   ${calc.length?`<table class="stack cm"><thead><tr><th>Pessoa</th><th>Regra</th><th class="num">Produção</th><th class="num">A pagar</th><th>Pagar?</th></tr></thead><tbody>${calc.map(l=>{const s2=st[l.e.id]||{pagar:true,motivo:''};return `<tr><td class="cm-t">${esc(l.e.nome)}${l.ss.length?` <span class="sub">${l.ss.length} serviço(s)</span>`:''}</td><td>${esc(txtRegra(l.r))}</td><td class="num">${l.r.tipo==='producao'?brl(l.prod):'—'}</td><td class="num"><b>${brl(l.valor)}</b></td><td class="cm-nl"><label class="chk"><input type="checkbox" data-eqpagar="${esc(l.e.id)}"${s2.pagar?' checked':''}> pagar</label>${s2.pagar?'':`<input data-eqmot="${esc(l.e.id)}" placeholder="motivo" value="${esc(s2.motivo)}" style="margin-top:6px">`}</td></tr>`}).join('')}</tbody></table>
   ${semQuem.length?`<p class="warn">${semQuem.length} serviço(s) sem quem fez não entram em nenhuma comissão.</p>`:''}
   <p class="note">Total a pagar: <b>${brl(calc.filter(l=>(st[l.e.id]?.pagar??true)).reduce((a,l)=>a+l.valor,0))}</b></p>
   <p><button class="btn p" data-act="eqFechar"${hoje()<F?` disabled title="A semana só pode ser fechada a partir da sexta, ${br(F)}"`:''}>Fechar semana e lançar pagamentos</button></p>`:'<p class="empty">Ninguém com regra de pagamento ativa.</p>'}</div>`;
  return h}
function htmlEqHistorico(){const fss=Object.values(S.fechsem||{}).filter(f=>f.fechado).sort((a,b)=>a.fim<b.fim?1:-1);if(!fss.length)return '<div class="card"><p class="empty">Nenhuma semana fechada ainda.</p></div>';
  const pess={};fss.forEach(f=>(f.linhas||[]).forEach(l=>{if(!l.pagar)return;(pess[l.nome]=pess[l.nome]||[]).push({fim:f.fim,valor:l.valor,prod:l.prod,regra:l.regra})}));
  return Object.entries(pess).sort().map(([n,l])=>`<div class="card"><h3>${esc(n)} <span class="chip">${brl(l.reduce((a,x)=>a+x.valor,0))} em ${l.length} semana(s)</span></h3><table class="stack cm"><thead><tr><th>Semana até</th><th>Regra</th><th class="num">Produção</th><th class="num">Pago</th></tr></thead><tbody>${l.map(x=>`<tr><td class="cm-t">${br(x.fim)}</td><td>${esc(x.regra)}</td><td class="num">${x.prod?brl(x.prod):'—'}</td><td class="num">${brl(x.valor)}</td></tr>`).join('')}</tbody></table></div>`).join('')}
function htmlEqCadastro(dono){const l=Object.values(S.equipe||{}).sort((a,b)=>(a.ativo===false)-(b.ativo===false)||a.nome.localeCompare(b.nome,'pt-BR'));const c=eqCfg();const cats=[...new Set(Object.values(S.serv).map(s=>s.cat))];
  let h=`<div class="card"><h3>Pessoas${Q('Cadastre aqui quem trabalha no ateliê, com ou sem acesso ao sistema: sapateiro, lavadora, o próprio Gustavo. Quem tem login pode ser ligado ao usuário dele, mas não precisa. A regra de pagamento vale a partir da data informada: mudar a regra não altera semanas já fechadas.')}</h3>
   ${l.length?`<table class="stack cm"><thead><tr><th>Nome</th><th>Função</th><th>Unidade</th><th>Regra atual</th><th>Acesso ao sistema</th>${dono?'<th></th>':''}</tr></thead><tbody>${l.map(e=>`<tr${e.ativo===false?' style="opacity:.55"':''}><td class="cm-t"><b>${esc(e.nome)}</b>${e.ativo===false?' <span class="chip">inativo</span>':''}</td><td>${esc(e.funcao||'—')}</td><td>${esc(S.unid[e.loja||e.unidade]?.nome||'—')}</td><td>${esc(txtRegra(regraDe(e,'9999-12-31')))}</td><td>${e.usuario&&S.usu[e.usuario]?esc(S.usu[e.usuario].nome||S.usu[e.usuario].email):'sem login'}</td>${dono?`<td class="cm-nl cm-r"><button class="btn s" data-act="eqEditar" data-id="${esc(e.id)}">Editar</button></td>`:''}</tr>`).join('')}</tbody></table>`:'<p class="empty">Ninguém cadastrado.</p>'}
   ${dono?'<p><button class="btn p" data-act="eqNovo">Cadastrar pessoa</button></p>':''}</div>`;
  const f=S.eqForm;
  if(dono&&f){h+=`<div class="card" id="eqForm"><h3>${f.id?'Editar '+esc(f.nome):'Nova pessoa'}</h3><div class="grid">
   <label>Nome<input data-eq="nome" value="${esc(f.nome)}"></label><label>Função<input data-eq="funcao" value="${esc(f.funcao)}" placeholder="ex.: sapateiro, lavadora, sócio"></label>
   <label>Unidade onde trabalha<select data-eq="unidade">${Object.values(S.unid).map(u=>`<option value="${esc(u.id)}"${f.unidade===u.id?' selected':''}>${esc(u.nome)}</option>`).join('')}</select></label>
   <label><span>Usuário do sistema (opcional)${Q('Se a pessoa tem login, ligue ao usuário dela. Quem não tem login funciona do mesmo jeito: o gerente ou o administrador marca o que ela fez.')}</span><select data-eq="usuario"><option value="">Sem login</option>${Object.values(S.usu).filter(u=>u.papel).map(u=>`<option value="${esc(u.id)}"${f.usuario===u.id?' selected':''}>${esc(u.nome||u.email)}</option>`).join('')}</select></label>
   <label>Como recebe<select data-eq="tipo"><option value="producao"${f.tipo==='producao'?' selected':''}>Percentual da produção</option><option value="semanal"${f.tipo==='semanal'?' selected':''}>Valor fixo por semana</option><option value="nenhum"${f.tipo==='nenhum'?' selected':''}>Não recebe por aqui (ex.: sócio)</option></select></label>
   ${f.tipo==='producao'?`<label>Percentual (%)<input data-eq="pct" inputmode="decimal" value="${esc(f.pct)}"></label>`:''}
   ${f.tipo==='semanal'?`<label>Valor por semana (R$)<input data-eq="valor" inputmode="decimal" value="${esc(f.valor)}"></label>`:''}
   <label>Regra vale a partir de<input type="date" data-eq="desde" value="${esc(f.desde)}"></label>
   <label>Situação<select data-eq="ativo"><option value="1"${f.ativo!==false?' selected':''}>Ativo</option><option value="0"${f.ativo===false?' selected':''}>Inativo</option></select></label></div>
   ${f.tipo==='producao'?`<p class="note" style="margin-bottom:4px">Categorias de serviço que entram no percentual:</p><div class="row" style="gap:8px;flex-wrap:wrap">${cats.map(ct=>`<label class="chk"><input type="checkbox" data-eqcat="${esc(ct)}"${(f.cats||[]).includes(ct)?' checked':''}> ${esc(ct)}</label>`).join('')}</div>`:''}
   <p class="row" style="gap:8px;margin-top:12px"><button class="btn p" data-act="eqSalvar">Salvar</button><button class="btn" data-act="eqCancelar">Cancelar</button></p></div>`}
  h+=`<div class="card"><h3>Regra de produção${Q('Vale para todos que recebem percentual da produção. Enquanto não estiver confirmada, aparece um aviso no topo desta tela.')}</h3>
   ${dono?`<div class="grid"><label>O serviço conta na semana<select data-eqc="momento">${Object.entries(EQ_MOM).map(([k,n])=>`<option value="${k}"${c.momento===k?' selected':''}>${n}</option>`).join('')}</select></label><label>O percentual é calculado sobre o<select data-eqc="base">${Object.entries(EQ_BASE).map(([k,n])=>`<option value="${k}"${c.base===k?' selected':''}>${n}</option>`).join('')}</select></label><label>Situação<select data-eqc="confirmado"><option value="0"${!c.confirmado?' selected':''}>A confirmar com a operação</option><option value="1"${c.confirmado?' selected':''}>Confirmada</option></select></label></div><p><button class="btn p" data-act="eqCfgSalvar">Salvar regra</button></p>`
   :`<p>O serviço conta ${EQ_MOM[c.momento]}; o percentual é sobre o ${EQ_BASE[c.base]}.</p>`}</div>`;
  return h}
/* ============ AUDITORIA E ALERTAS (só administrador) ============ */
const AUD_ACAO={I:['Incluiu','ok'],U:['Alterou','info'],D:['Excluiu','bad'],L:['Entrou','ok'],O:['Saiu','neu'],S:['Trocou a senha','warn']};
const AUD_ONDE={os:'OS',desp:'Despesas',vendas:'Vendas no balcão',clientes:'Clientes',cfg:'Configurações',servicos:'Serviços e preços',unidades:'Unidades',marcas:'Marcas',equipe:'Equipe',prod:'Quem fez (equipe)',fechsem:'Fechamento da equipe',fech:'Fechamento do mês',acesso:'Acesso ao sistema',perfis:'Usuários e perfis'};
const AUD_CAMPO={desc:'descrição',cat:'categoria',valor:'valor',total:'total',subtotal:'tabela',desconto:'desconto',motivoDesc:'motivo do desconto',status:'situação',data:'data',venc:'vencimento',pagoEm:'pago em',forma:'forma',natureza:'natureza',nome:'nome',papel:'função',unidade:'loja',preco:'preço',custoMat:'custo de material',numFmt:'OS',funcao:'função',ativo:'ativo',sla:'prazo',permissoes:'permissões',loja:'loja',regras:'regras',parc:'parcela',de:'de',tipo:'tipo',fechado:'fechado'};
const AUD_DINHEIRO=new Set(['valor','total','subtotal','desconto','preco','custoMat','prod']);
function audOnde(r){if(r.tabela==='acesso')return AUD_ONDE.acesso;if(r.tabela==='perfis')return AUD_ONDE.perfis;const c=r.chave.split('/')[0];return AUD_ONDE[c]||c}
function audNum(r){if(r.tabela==='acesso'||r.tabela==='perfis')return r.chave.replace(/^acesso\//,'');const [c,id]=r.chave.split('/');if(c==='os'){const o=S.os[id];return o?.numFmt||r.mudou?.numFmt||id}return id||''}
function audQuem(r){return S.usu[r.usuario]?.nome||S.usu[r.usuario]?.email||(r.tabela==='acesso'?r.chave.slice(7):r.usuario?'usuário removido':'direto no banco')}
function audVal(k,v){if(v==null||v==='')return '—';if(AUD_DINHEIRO.has(k)&&typeof v==='number')return brl(v);if(typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v))return br(v);if(typeof v==='boolean')return v?'sim':'não';if(k==='papel')return PAPEIS[v]||v;if(k==='unidade'||k==='loja')return S.unid[v]?.nome||v;if(typeof v==='object')return Array.isArray(v)?v.length+' item(ns)':'alterado';return String(v).slice(0,80)}
function audDetalhe(r){const m=r.mudou||{};if(r.tabela==='acesso'){const ip=m.ip?'IP '+m.ip:'';return ip}
  if(r.chave.startsWith('os/')&&r.acao!=='D')return resumoAud(r);
  if(r.tabela==='perfis')return Object.entries(m).map(([k,v])=>`${AUD_CAMPO[k]||k}: ${audVal(k,v)}`).join(' · ');
  const ks=Object.keys(m).filter(k=>!['por','criado','atualizado','log','hist','id','serie','pagoPor','em','despIds','linhas','servicos','quem'].includes(k));
  const t=ks.slice(0,10).map(k=>`${AUD_CAMPO[k]||k}: ${audVal(k,m[k])}`).join(' · ');return t||(r.acao==='D'?'Registro apagado':'Alteração')}
function audNav(r){if(r.tabela!=='acesso'||!r.mudou?.aparelho)return '';const p=aparelho(r.mudou.aparelho).split(' · ');return p.length===2?p[1]+' / '+p[0]:p[0]}
async function carregarAud(){const f=S.audF||{};try{const l=await window.AtelieDB.auditoria({chave:f.q||'',acao:f.acao||'',onde:f.onde||'',de:f.de||'',ate:f.ate||''});S.audLista=(l||[]).sort((a,b)=>a.em<b.em?1:-1);schedule()}catch(e){S.audLista=[];toast('Não foi possível carregar a auditoria.')}}
async function carregarAlertas(){if(papel()!=='dono'||!window.AtelieDB?.alertas)return;try{const l=await window.AtelieDB.alertas();S.alertas=(l||[]).sort((a,b)=>a.em<b.em?1:-1);const n=S.alertas.filter(a=>!a.visto_em).length;if(n!==S.alertasN){S.alertasN=n;schedule()}else if(S.view==='auditoria')schedule()}catch(e){}}
function faixaAlertas(){if(papel()!=='dono'||!S.alertasN)return '';return `<div class="al-faixa" role="alert"><span>⚠ ${S.alertasN} alerta${S.alertasN>1?'s':''} de segurança não visto${S.alertasN>1?'s':''}.</span> <a href="#auditoria">Ver alertas</a></div>`}
function vAuditoria(){if(papel()!=='dono')return '<p class="empty">Só o administrador vê a auditoria.</p>';
  if(!S.audLista&&!S.audCarregando){S.audCarregando=true;carregarAud().finally(()=>S.audCarregando=false)}
  if(!S.alertas)carregarAlertas();
  const f=S.audF||(S.audF={q:'',acao:'',onde:'',de:'',ate:''});const al=S.alertas||[];const nv=al.filter(a=>!a.visto_em).length;const aud=S.audLista;
  let h=`<div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px"><div><h1 style="margin:0">Auditoria</h1><p class="pg-sub">Tudo o que foi incluído, alterado ou excluído, e cada entrada e saída do sistema. Este histórico não pode ser alterado nem apagado pelo sistema.</p></div><button class="btn" data-act="audRelatorio"${aud?.length?'':' disabled'}>Gerar relatório</button></div>
  <div class="card"><div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Alertas de segurança${Q('Criados sozinhos pelo banco quando algo foge do normal: entrada de aparelho ou rede nunca usados por aquela pessoa, entrada entre 22h e 6h, 5 ou mais exclusões em 10 minutos, usuário criado, removido ou com função alterada, alteração feita direto no banco (fora do sistema), desconto acima de 20%, OS com data retroativa e pagamento já registrado alterado. Ninguém consegue criar nem apagar um alerta pelo sistema.')}</h3>${nv?`<button class="btn p s" data-act="audVisto">Marcar ${nv>1?'os '+nv+' alertas':'o alerta'} como visto${nv>1?'s':''}</button>`:''}</div>
   ${!S.alertas?'<p class="empty">Carregando…</p>':al.length?`<table class="stack cm" style="margin-top:8px"><thead><tr><th>Quando</th><th>Situação</th><th>O que aconteceu</th><th>Quem</th></tr></thead><tbody>${al.slice(0,S.alLim||30).map(a=>`<tr class="${a.visto_em?'':'al-nv'}"><td>${brdt(a.em)}</td><td>${a.visto_em?`<span class="chip c-pronto">Visto ${brdt(a.visto_em)}</span>`:'<span class="chip ab-bad">Não visto</span>'}</td><td class="cm-t">${esc(a.texto)}</td><td>${esc(S.usu[a.usuario]?.nome||(a.usuario?'—':'direto no banco'))}</td></tr>`).join('')}</tbody></table>${al.length>(S.alLim||30)?`<p><button class="btn s" data-act="alMais">Ver mais alertas</button></p>`:''}`:'<p class="empty">Nenhum alerta até agora.</p>'}</div>
  <div class="card"><h3>Histórico</h3><div class="grid aud-f">
   <label>O que aconteceu<select data-audf="acao"><option value="">Tudo</option>${Object.entries(AUD_ACAO).map(([k,[n]])=>`<option value="${k}"${f.acao===k?' selected':''}>${n}</option>`).join('')}</select></label>
   <label>Onde<select data-audf="onde"><option value="">Todas</option>${Object.entries(AUD_ONDE).map(([k,n])=>`<option value="${k}"${f.onde===k?' selected':''}>${n}</option>`).join('')}</select></label>
   <label>De<input type="date" data-audf="de" value="${esc(f.de)}"></label><label>Até<input type="date" data-audf="ate" value="${esc(f.ate)}"></label>
   <label>Buscar<input data-audf="q" value="${esc(f.q)}" placeholder="nº da OS (cu-12), registro ou e-mail"></label></div>
   <p class="row" style="gap:8px"><button class="btn p" data-act="audFiltrar">Filtrar</button>${f.q||f.acao||f.onde||f.de||f.ate?'<button class="btn" data-act="audLimpar">Limpar filtros</button>':''}</p>
   ${!aud?'<p class="empty">Carregando…</p>':`<p class="note">${aud.length} registro(s)${aud.length>=500?' (mostrando os 500 mais recentes; use os filtros para achar os mais antigos)':''}</p>${aud.length?`<table class="stack cm aud-t"><thead><tr><th>Quando</th><th>Quem</th><th>O que</th><th>Onde</th><th>Nº</th><th>Detalhes</th><th>Navegador</th></tr></thead><tbody>${aud.slice(0,S.audLim||100).map(r=>{const [n,cl]=AUD_ACAO[r.acao]||[r.acao,'neu'];const o=r.chave.startsWith('os/')?S.os[r.chave.slice(3)]:null;
     return `<tr><td>${brdt(r.em)}</td><td class="cm-t">${esc(audQuem(r))}</td><td><span class="chip ab-${cl}">${n}</span></td><td>${esc(audOnde(r))}</td><td>${o?`<span class="click" data-os="${esc(o.id)}" style="cursor:pointer;text-decoration:underline">${esc(o.numFmt)}</span>`:esc(audNum(r))}</td><td class="aud-d">${esc(audDetalhe(r))}</td><td>${esc(audNav(r))}</td></tr>`}).join('')}</tbody></table>${aud.length>(S.audLim||100)?`<p><button class="btn s" data-act="audMais">Ver mais ${Math.min(100,aud.length-(S.audLim||100))}</button></p>`:''}`:''}`}</div>`;
  return h}
function audRelatorio(){const l=S.audLista||[];const f=S.audF||{};const fil=[f.acao&&'o que: '+AUD_ACAO[f.acao][0],f.onde&&'onde: '+AUD_ONDE[f.onde],f.de&&'de '+br(f.de),f.ate&&'até '+br(f.ate),f.q&&'busca: "'+f.q+'"'].filter(Boolean).join(' · ')||'sem filtro';
  const quem=S.usu[S.uid]?.nome||S.usu[S.uid]?.email||'';const w=window.open('','_blank');if(!w){toast('O navegador bloqueou a janela do relatório. Libere pop-ups para este site.');return}
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Auditoria · Ateliê do Tênis</title><style>body{font:12px/1.4 Inter,Arial,sans-serif;color:#1b1d21;margin:24px}h1{font-size:18px;margin:0 0 4px}p{margin:0 0 12px;color:#555}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #ddd;vertical-align:top}th{font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:#666}@media print{button{display:none}}</style></head><body>
   <h1>Auditoria · Ateliê do Tênis</h1><p>Filtro: ${esc(fil)} · ${l.length} registro(s) · gerado em ${brdt(new Date().toISOString())}${quem?' por '+esc(quem):''}</p><p><button onclick="print()">Imprimir ou salvar em PDF</button></p>
   <table><thead><tr><th>Quando</th><th>Quem</th><th>O que</th><th>Onde</th><th>Nº</th><th>Detalhes</th><th>Navegador</th></tr></thead><tbody>${l.map(r=>`<tr><td>${brdt(r.em)}</td><td>${esc(audQuem(r))}</td><td>${(AUD_ACAO[r.acao]||[r.acao])[0]}</td><td>${esc(audOnde(r))}</td><td>${esc(audNum(r))}</td><td>${esc(audDetalhe(r))}</td><td>${esc(audNav(r))}</td></tr>`).join('')}</tbody></table></body></html>`);w.document.close()}
function vNotas(){const un=S.unitSel;const l=Object.values(S.os).filter(o=>o.nf?.precisa&&o.status!=='cancelada'&&(un==='todas'||o.unidade===un)).sort((a,b)=>a.entrada<b.entrada?1:-1);
  const pend=l.filter(o=>o.nf.status!=='emitida').sort((a,b)=>(limiteNF(a)||a.entradaYmd).localeCompare(limiteNF(b)||b.entradaYmd)||a.entrada.localeCompare(b.entrada)),emi=l.filter(o=>o.nf.status==='emitida');const ro=papel()!=='dono';const sel=S.nfSel||(S.nfSel={});const nSel=pend.filter(o=>sel[o.id]).length;
  const imp=S.nfImport||[];
  const atras=pend.filter(o=>{const l=limiteNF(o);return l&&l<hoje()}).length,venceHoje=pend.filter(o=>limiteNF(o)===hoje()).length;
  return `<div><h1 style="margin:0">Notas fiscais de serviço</h1><p class="pg-sub">Emitidas no Emissor Nacional da NFS-e. Clique em <b>Emitir</b> para abrir a ficha com os dados prontos para copiar.</p></div>
  <div class="kgrid"><div class="kpi y"><span>Pendentes</span><b>${pend.length}</b><span class="sub">${brl(pend.reduce((a,o)=>a+o.total,0))}</span></div><div class="kpi ${atras?'red':''}"><span>Fora do prazo${Q('Notas pendentes cujo prazo de emissão já passou. O prazo é definido por loja em Configurações › Unidades.')}</span><b>${atras}</b></div><div class="kpi o"><span>Vencem hoje</span><b>${venceHoje}</b></div><div class="kpi g"><span>Emitidas no mês</span><b>${emi.filter(o=>(o.nf.em||'').slice(0,7)===mesAtual()).length}</b></div></div>
  ${ro?'':`<div class="card"><h2>Anexar notas emitidas${Q('Selecione os PDFs ou XMLs das notas emitidas no Emissor Nacional da NFS-e (nfse.gov.br) (pode ser vários de uma vez). O sistema lê cada arquivo, procura o nº da OS, o CPF/CNPJ e o valor, e marca a OS como emitida com o número da nota. O arquivo fica anexado à OS.')}</h2>
   <div class="row"><label class="btn p" style="cursor:pointer">Escolher arquivos (PDF ou XML)<input type="file" id="nfFiles" accept=".pdf,.xml,application/pdf,text/xml,application/xml" multiple hidden></label>${S.nfLendo?'<span class="note">Lendo arquivos…</span>':''}</div>
   <p class="note">Dica: a descrição da ficha de emissão já traz o nº da OS. Assim, ao anexar o arquivo, o sistema identifica a OS sozinho.</p>
   ${imp.length?`<table class="stack cm" style="margin-top:10px"><thead><tr><th>Arquivo</th><th>Nº da nota</th><th>Valor lido</th><th>OS</th><th>Situação</th></tr></thead><tbody>${imp.map((r,k)=>`<tr><td>${esc(r.nome)}</td><td>${r.ok?esc(r.numero):`<input data-imp="numero" data-k="${k}" value="${esc(r.numero||'')}" style="max-width:110px">`}</td><td>${r.valor?brl(r.valor):'—'}</td>
     <td>${r.ok?`<b>${esc(S.os[r.osId]?.numFmt||'')}</b>`:`<select data-imp="osId" data-k="${k}"><option value="">Escolher OS…</option>${pend.map(o=>`<option value="${esc(o.id)}"${r.osId===o.id?' selected':''}>${esc(o.numFmt)} · ${esc(o.cliente?.nome)} · ${brl(o.total)}</option>`).join('')}</select>`}</td>
     <td>${r.ok?`<span class="ok">Marcada como emitida</span>`:`<span class="${r.erro?'late':'today'}">${esc(r.motivo||'Confirme a OS')}</span> <button class="btn s p" data-act="impOK" data-k="${k}">Marcar</button>`}</td></tr>`).join('')}</tbody></table><p><button class="btn s" data-act="impLimpar">Limpar lista</button></p>`:''}</div>`}
  <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Pendentes (${pend.length})</h2>${!ro&&pend.length?`<button class="btn p" data-act="nfLote" ${nSel?'':'disabled'}>Marcar ${nSel||''} selecionada(s) como emitida(s)</button>`:''}</div>
   ${pend.length?`<table class="stack cm" style="margin-top:8px"><thead><tr>${ro?'':`<th><input type="checkbox" id="nfTodas" style="width:22px;min-height:22px" aria-label="Selecionar todas"${nSel&&nSel===pend.length?' checked':''}></th>`}<th>OS</th><th>Cliente</th><th>CPF/CNPJ</th><th class="num">Valor</th><th>Entrada</th><th>Emitir até</th>${ro?'':'<th>Nº da nota (opcional)</th><th></th>'}</tr></thead><tbody>${pend.map(o=>`<tr>${ro?'':`<td class="cm-x"><input type="checkbox" data-nfsel="${esc(o.id)}" style="width:22px;min-height:22px"${sel[o.id]?' checked':''} aria-label="Selecionar ${esc(o.numFmt)}"></td>`}<td class="click cm-t" data-os="${esc(o.id)}"><b>${esc(o.numFmt)}</b></td><td>${esc(o.cliente?.nome)}</td><td>${esc(o.nf.doc||'—')}</td><td class="num">${brl(o.total)}</td><td>${br(o.entradaYmd)}</td><td>${(()=>{const l=limiteNF(o);return l?`<span class="${l<hoje()?'late':l===hoje()?'today':''}">${br(l)}</span>`:'—'})()}</td>${ro?'':`<td class="cm-nl"><input data-nfnum="${esc(o.id)}" value="${esc(S.nfNum?.[o.id]||'')}" placeholder="nº" style="max-width:120px"></td><td class="cm-nl cm-r"><button class="btn s p" data-act="abrirNFE" data-id="${esc(o.id)}">Emitir</button></td>`}</tr>`).join('')}</tbody></table>`:'<p class="empty">Nenhuma nota pendente.</p>'}</div>
  <div class="card"><h2>Emitidas</h2>${emi.length?`<table class="stack cm"><thead><tr><th>OS</th><th>Cliente</th><th>Nota</th><th class="num">Valor</th><th>Emitida em</th><th>Arquivos</th></tr></thead><tbody>${emi.slice(0,200).map(o=>`<tr><td class="click" data-os="${esc(o.id)}"><b>${esc(o.numFmt)}</b></td><td>${esc(o.cliente?.nome)}</td><td>${esc(o.nf.numero||'sem nº')}</td><td class="num">${brl(o.total)}</td><td>${brdt(o.nf.em)}</td><td>${(o.nf.arquivos||[]).map(f=>`<a href="#" data-blobhref="${esc(f.id)}" target="_blank" rel="noopener">${esc(f.nome)}</a>`).join('<br>')||'—'}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Nenhuma nota registrada.</p>'}</div>
  <div class="card"><h3>Integração NFS-e</h3><p class="note">Sem integração automática: a nota é emitida no Emissor Nacional da NFS-e (nfse.gov.br) com a ficha de emissão e registrada aqui. Os dados fiscais de cada loja (CNPJ, inscrição municipal, código de tributação, alíquota e texto da descrição) ficam em Configurações › Unidades.</p></div>`}
/* Ponto de integração NFS-e: substituir quando houver emissor contratado. */
const NFSE={configurada:false,async emitir(os){throw new Error('Integração NFS-e não configurada')}};
let pdfjsP=null;
function carregarPDFjs(){if(!pdfjsP)pdfjsP=new Promise((ok,ko)=>{const a=document.createElement('script');a.src='vendor/pdf.min.js';a.onload=()=>{const b=document.createElement('script');b.src='vendor/pdf.worker.min.js';b.onload=()=>ok(window.pdfjsLib);b.onerror=ko;document.head.appendChild(b)};a.onerror=ko;document.head.appendChild(a)});return pdfjsP}
async function textoArquivo(f){
  if(/\.xml$/i.test(f.name)||/xml/.test(f.type)){const t=await f.text();const x=new DOMParser().parseFromString(t,'application/xml');
    const tag=(...ns)=>{for(const n of ns){const e=[...x.getElementsByTagName('*')].find(el=>el.localName.toLowerCase()===n.toLowerCase());if(e&&e.textContent.trim())return e.textContent.trim()}return ''};
    return {xml:true,texto:x.documentElement?.textContent||t,numero:tag('NumeroNfse','nNFSe','Numero','nNF','NumeroNota'),valor:tag('ValorServicos','vServ','ValorLiquidoNfse','vLiq','ValorTotal')}}
  const lib=await carregarPDFjs();const doc=await lib.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false}).promise;let t='';
  for(let p=1;p<=Math.min(doc.numPages,4);p++){const pg=await doc.getPage(p);const c=await pg.getTextContent();t+=c.items.map(i=>i.str).join(' ')+'\n'}return {xml:false,texto:t}}
const normTxt=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();
function lerNumeroNF(t){const m=t.match(/N[UÚ]MERO\s+DA\s+(?:NFS-?E|NOTA)[^0-9]{0,40}(\d{1,15})/i)||t.match(/NFS-?E\s*N[º°O.]*\s*:?\s*(\d{1,15})/i)||t.match(/N[º°]\s*DA\s*NOTA[^0-9]{0,20}(\d{1,15})/i);return m?m[1].replace(/^0+(?=\d)/,''):''}
function valoresNoTexto(t){const out=new Set();(t.match(/\d{1,3}(?:\.\d{3})*,\d{2}/g)||[]).forEach(v=>out.add(parseBRL(v)));(t.match(/\b\d+\.\d{2}\b/g)||[]).forEach(v=>out.add(Math.round(parseFloat(v)*100)));return out}
function identificarNF(info,pend){
  const T=normTxt(info.texto);const dig=digits(info.texto);const vals=valoresNoTexto(info.texto);if(info.valor)vals.add(info.valor.includes(',')?parseBRL(info.valor):Math.round(parseFloat(info.valor)*100));
  // 1) nº da OS no texto
  const porOS=pend.filter(o=>{const n=normTxt(o.numFmt);const alt=n.replace(/-0+/,'-');return new RegExp(`(^|[^A-Z0-9])(${n}|${alt})([^0-9]|$)`).test(T)});
  if(porOS.length===1)return {osId:porOS[0].id,conf:'alta',motivo:'nº da OS encontrado na nota'};
  // 2) CPF/CNPJ + valor
  const porDoc=pend.filter(o=>{const d=digits(o.nf?.doc);return d.length>=11&&dig.includes(d)});
  const docVal=porDoc.filter(o=>vals.has(o.total));if(docVal.length===1)return {osId:docVal[0].id,conf:'alta',motivo:'CPF/CNPJ e valor conferem'};
  // 3) nome + valor
  const nomeVal=pend.filter(o=>vals.has(o.total)&&normTxt(o.cliente?.nome).split(/\s+/).filter(p=>p.length>2).slice(0,2).every(p=>T.includes(p)));
  if(nomeVal.length===1)return {osId:nomeVal[0].id,conf:'media',motivo:'nome e valor conferem: confirme'};
  if(porDoc.length===1)return {osId:porDoc[0].id,conf:'media',motivo:'CPF/CNPJ confere, valor diferente: confirme'};
  const soVal=pend.filter(o=>vals.has(o.total));if(soVal.length===1)return {osId:soVal[0].id,conf:'baixa',motivo:'só o valor confere: confirme'};
  return {osId:'',conf:'nenhuma',motivo:'OS não identificada: escolha'}}
async function marcarNF(osId,numero,arquivo){const o=S.os[osId];if(!o)return false;
  const arquivos=[...(o.nf?.arquivos||[])];if(arquivo)arquivos.push(arquivo);
  return await w('os/'+osId,{nf:{...(o.nf||{}),precisa:true,status:'emitida',numero:numero||o.nf?.numero||'',em:new Date().toISOString(),por:S.uid,arquivos}},'update')}
async function importarNFs(files){
  const un=S.unitSel;S.nfLendo=true;renderAll();const lista=S.nfImport||(S.nfImport=[]);
  for(const f of files){const r={nome:f.name};lista.push(r);
    try{const info=await textoArquivo(f);r.numero=(info.numero||lerNumeroNF(info.texto)||'').replace(/^0+(?=\d)/,'');const vs=[...valoresNoTexto(info.texto)].filter(v=>v>0);
      r.valor=info.valor?(info.valor.includes(',')?parseBRL(info.valor):Math.round(parseFloat(info.valor)*100)):(vs.length?Math.max(...vs):0);
      const pend=Object.values(S.os).filter(o=>o.nf?.precisa&&o.nf.status!=='emitida'&&o.status!=='cancelada'&&(un==='todas'||o.unidade===un)&&!lista.some(x=>x.ok&&x.osId===o.id));
      const id=identificarNF(info,pend);r.osId=id.osId;r.motivo=id.motivo;
      if(S.assets){try{const up=await S.assets.upload(f);r.arquivo={id:up.id,nome:f.name}}catch(e){r.motivo+=' (arquivo não anexado)'}}
      if(id.conf==='alta'&&r.osId){r.ok=await marcarNF(r.osId,r.numero,r.arquivo)}
    }catch(e){console.error(e);r.erro=true;r.motivo='Não consegui ler este arquivo: escolha a OS e informe o nº'}
    renderAll()}
  S.nfLendo=false;renderAll();const ok=lista.filter(x=>x.ok).length;toast(`${ok} nota(s) marcada(s) automaticamente.`)}

/* ============ CONFIGURAÇÕES ============ */
const CFG_SEC=[
 ['servicos','lavar','Serviços, preços e prazos','servico preco prazo categoria lavagem conserto pintura tingimento acessorio'],
 ['marcas','marca','Marcas','marca tenis sapatenis'],
 ['unidades','loja','Unidades e calendário','loja box central horario feriado sigla etiqueta cor cnpj endereco'],
 ['pagamentos','caixa','Formas de pagamento','pix cartao credito debito dinheiro taxa maquininha'],
 ['mensagens','msg','Mensagens do WhatsApp','whatsapp texto entrada pronto aviso cliente modelo mensagem variavel'],
 ['usuarios','usu','Usuários','usuario acesso funcao atendente administrador dono contador central'],
 ['permissoes','usu','Permissões por perfil','permissao acesso tela menu atendente central contador relatorio financeiro configuracao'],
 ['geral','config','Dados gerais','nome condicoes os termo garantia lacre etiqueta numerado'],
 ['notif','sino','Notificações','sino push aviso gatilho prazo escalar 7h30 resumo semanal celular computador'],
 ['uso','banco','Espaço e auditoria','espaco banco fotos auditoria log acesso login']];
function resumoCfg(k){const sv=Object.values(S.serv||{});const at=sv.filter(x=>x.ativo!==false);
  switch(k){
   case'servicos':return `${at.length} serviço(s) ativo(s) em ${new Set(at.map(x=>x.cat)).size} categoria(s)`;
   case'marcas':return `${Object.values(S.marcas||{}).filter(m=>m.ativo!==false).length} marca(s) cadastrada(s)`;
   case'unidades':{const u=Object.values(S.unid||{}).sort((a,b)=>(a.ordem||0)-(b.ordem||0));return `${u.filter(x=>x.ativa!==false).map(x=>x.nome).join(', ')||'nenhuma'} · horários, feriados e etiquetas`}
   case'pagamentos':return `${taxas().length} forma(s) · taxas da maquininha`;
   case'mensagens':{const n=(S.cfg?.modelos||[]).length;return `modelos de abertura e de pronto${n?` + ${n} modelo(s) próprio(s)`:''} · copiar ou abrir no WhatsApp a partir da OS`}
   case'usuarios':{const u=Object.values(S.usu||{});const pend=u.filter(x=>!x.papel).length;return `${u.length} usuário(s) · ${u.filter(x=>x.papel==='dono').length} administrador(es)${pend?` · <span class="late">${pend} sem função</span>`:''}`}
   case'permissoes':return PAPEIS_PERM.map(([k,n])=>`${n}: ${permDe(k).length} tela(s)`).join(' · ');
   case'geral':return `condições impressas na OS · etiqueta ${S.cfg?.lacreManual?'com lacre pré-numerado':'automática'}`;
   case'notif':return (S.ntAtivo?'<span class="ok">celular ativado neste aparelho</span>':'sino com gatilhos e alertas')+' · prazos dos avisos · o que roda sozinho';
   case'uso':{const u=S.uso;if(!u)return 'espaço usado e registro de alterações e acessos';const L=limites();const pc=Math.round(u.banco/L.banco*100);return `banco ${pc}% usado · ${u.qtd_auditoria} evento(s) de auditoria`}
  }return ''}
function cfgNotifSec(){if(S.ntAtivo===undefined)setTimeout(estadoPush,0);return `<div class="card">${htmlNotif(true)}</div>`}
function cardsUnidades(){const u=Object.values(S.unid||{}).sort((a,b)=>(a.ordem||0)-(b.ordem||0));const h=fromYmd(hoje()).getDay();
  return `<p class="cfg-cap">Unidades</p><p class="note" style="margin:-4px 0 10px">As lojas e a central de produção. Clique numa unidade para abrir o cadastro.</p><div class="cfg-cards">${u.map(x=>{const ab=x.horario?.[h];const ativa=x.ativa!==false;
   return `<button class="cfg-ucard ${ativa?'':'ina'}" data-act="editUnid" data-id="${esc(x.id)}"><span class="etqchip" style="${estChip(x.cor)}">${esc(siglaDe(x))}</span><b>${esc(x.nome)}</b><span class="note">${x.tipo==='central'?'Central de Operações':'Box de atendimento'}</span><span class="cfg-st ${ativa?(ab?.aberto?'ok':'mut'):'mut'}">● ${!ativa?'inativa':ab?.aberto?`aberta hoje${ab.abre?` · ${esc(ab.abre)}–${esc(ab.fecha||'')}`:''}`:'fechada hoje'}</span></button>`}).join('')}</div>`}
function vConfig(){const ab=S.cfgAbertos||(S.cfgAbertos=new Set());const q=semAc((S.cfgQ||'').trim());
  const secs=CFG_SEC.filter(([k,,t,kw])=>!q||semAc(t+' '+kw+' '+resumoCfg(k).replace(/<[^>]+>/g,'')).includes(q));
  const render={servicos:cfgServ,marcas:cfgMarcas,unidades:cfgUnid,pagamentos:cfgPag,mensagens:cfgMsg,usuarios:cfgUsu,permissoes:cfgPerm,geral:cfgGeral,notif:cfgNotifSec,uso:cfgUso};
  return `<div class="cfg-top"><div><h1 style="margin:0">Configurações</h1><p class="note" style="margin:4px 0 0">Tudo organizado por assunto. Clique numa seção para abrir.</p></div></div>
  <div class="cfg-busca"><input id="cfgQ" type="search" placeholder="Buscar nas configurações: preço, feriado, taxa, usuário, marca…" value="${esc(S.cfgQ||'')}" autocomplete="off"><button class="btn s" data-act="cfgTudo" data-v="1">Abrir tudo</button><button class="btn s" data-act="cfgTudo" data-v="0">Fechar tudo</button></div>
  ${q?'':cardsUnidades()}
  <div class="cfg-lista">${secs.map(([k,ic,t])=>{const o=ab.has(k)||(q&&secs.length===1);
   return `<section class="cfg-sec ${o?'on':''}" data-sec="${k}"><button class="cfg-h" data-act="cfgSec" data-k="${k}" aria-expanded="${o}"><span class="cfg-ic" aria-hidden="true">${ico(ic)}</span><span class="cfg-tx"><b>${t}</b><span>${resumoCfg(k)}</span></span><span class="cfg-ch" aria-hidden="true"></span></button>${o?`<div class="cfg-body">${render[k]()}</div>`:''}</section>`}).join('')||'<p class="empty">Nada encontrado nas configurações.</p>'}</div>`}
function cfgServ(){const l=Object.values(S.serv).sort((a,b)=>(a.ordem||0)-(b.ordem||0));const cats=[...new Set(l.map(s=>s.cat))];
  const optCats=sel=>cats.map(c=>`<option${c===sel?' selected':''}>${esc(c)}</option>`).join('');
  return `<div class="card"><p class="note">Preço vigente pela data. Para mudar um preço, informe o novo valor e a data a partir da qual vale: as OS antigas mantêm o preço da época. Prazo em dias úteis, contado pelo calendário de cada unidade, ou por coleta semanal (tingimento). As setas ↑↓ mudam a ordem dos serviços e das categorias: é a mesma ordem da Nova OS, então deixe igual à placa de preços. Para trocar um serviço de categoria, mude a categoria na linha e salve. <b>Custo de material</b> é quanto se gasta de material em cada serviço (ex.: tinta de um tingimento): entra como estimativa no Financeiro e na margem dos Relatórios.</p>
  ${cats.map(c=>`<div class="row" style="justify-content:space-between;margin-top:16px" data-catbox="${esc(c)}"><h3 style="margin:0">${esc(c)}</h3><div class="row" style="gap:4px"><button class="btn s" data-act="ordCat" data-c="${esc(c)}" data-d="-1" title="Subir a categoria" aria-label="Subir a categoria">↑</button><button class="btn s" data-act="ordCat" data-c="${esc(c)}" data-d="1" title="Descer a categoria" aria-label="Descer a categoria">↓</button><button class="btn s" data-act="renCat" data-c="${esc(c)}">Renomear categoria</button></div></div>
  <table class="stack tbl-serv"><thead><tr><th>Serviço</th><th>Categoria</th><th>Preço vigente</th><th>Novo preço</th><th>A partir de</th><th>Prazo${Q('Dias úteis: conta só os dias em que a loja abre. Coleta semanal: o serviço sai num dia fixo da semana (ex.: tingimento coletado toda terça antes de abrir); o número é de dias corridos da coleta até a entrega ao cliente (8 = quarta seguinte). Quem deixa até o dia anterior à coleta entra nela.')}</th><th>Custo material</th><th>Ativo</th><th></th></tr></thead><tbody>${l.filter(s=>s.cat===c).map(s=>{const pr=precoServ(s);const fut=(s.hist||[]).filter(h=>h.desde>hoje());
   return `<tr data-sv="${esc(s.id)}"><td><input data-sf="nome" value="${esc(s.nome)}"></td><td><select data-sf="cat">${optCats(s.cat)}</select></td><td>${pr==null?'<span class="late">sem preço</span>':brl(pr)}${fut.length?`<div class="sub">${fut.map(h=>`${brl(h.preco)} a partir de ${br(h.desde)}`).join('; ')}</div>`:''}</td><td><input data-sf="preco" inputmode="decimal" placeholder="0,00" style="max-width:110px"></td><td><input type="date" data-sf="desde" value="${hoje()}" style="max-width:160px"></td><td><div class="row" style="gap:4px;flex-wrap:nowrap"><input data-sf="sla" inputmode="numeric" value="${esc(s.ciclo&&s.ciclo.dia!=null?(s.ciclo.dias??8):(s.sla??''))}" style="max-width:60px"><select data-sf="pmodo" style="max-width:150px"><option value="">dias úteis</option>${[1,2,3,4,5,6,0].map(w=>`<option value="${w}"${s.ciclo&&+s.ciclo.dia===w?' selected':''}>coleta ${DSEM[w].toLowerCase()}</option>`).join('')}</select></div></td><td><input data-sf="custoMat" inputmode="decimal" placeholder="0,00" value="${s.custoMat?esc(fmtIn(s.custoMat)):''}" style="max-width:100px"></td><td><input type="checkbox" data-sf="ativo" style="width:22px;min-height:22px"${s.ativo!==false?' checked':''}></td><td><div class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn s" data-act="ordServ" data-id="${esc(s.id)}" data-d="-1" title="Subir na lista" aria-label="Subir">↑</button><button class="btn s" data-act="ordServ" data-id="${esc(s.id)}" data-d="1" title="Descer na lista" aria-label="Descer">↓</button><button class="btn s p" data-act="salvarServ" data-id="${esc(s.id)}">Salvar</button></div></td></tr>`}).join('')}</tbody></table>`).join('')}</div>
  <div class="card"><h3>Novo serviço ou produto</h3><div class="grid"><label>Categoria<select data-ns="catSel">${optCats('Consertos')}<option value="__nova">+ Nova categoria…</option></select></label>
   <label id="nsNovaBox" style="display:none">Nome da nova categoria<input data-ns="catNova"></label><label>Nome do serviço<input data-ns="nome"></label><label>Preço (R$, vazio = a orçar)<input data-ns="preco" inputmode="decimal"></label><label>Prazo (dias úteis)<input data-ns="sla" inputmode="numeric" value="3"></label></div><p><button class="btn p" data-act="addServ">Adicionar</button></p></div>`}
const DSEM=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
function horarioPadrao(u){return [0,1,2,3,4,5,6].map(w=>({aberto:w===0?!!u.domingo:w===6?u.sabado!==false:true,abre:'',fecha:''}))}
function resumoHorario(u){const h=u.horario||horarioPadrao(u);const ab=[1,2,3,4,5,6,0].filter(w=>h[w]?.aberto).map(w=>DSEM[w].slice(0,3));const hr=[1,2,3,4,5,6,0].map(w=>h[w]).find(x=>x?.aberto&&x.abre);return (ab.length?ab.join(', '):'Fechada')+(hr?` · ${hr.abre}–${hr.fecha}`:'')}
function cfgUnid(){const l=Object.values(S.unid).sort((a,b)=>(a.ordem||0)-(b.ordem||0));
  return `<div class="card"><p class="note">Cada unidade tem o próprio horário de funcionamento e o próprio calendário de dias fechados. Os dias fechados não contam no prazo de entrega. Clique em Editar para mudar.</p><table class="stack"><thead><tr><th>Unidade</th><th>Tipo</th><th>Funcionamento</th><th>Dias fechados</th><th>Situação</th><th></th></tr></thead><tbody>${l.map(u=>`<tr><td><b>${esc(u.nome)}</b><div class="sub">${esc(u.endereco||'')}${u.cnpj?' · CNPJ '+esc(u.cnpj):''}</div></td><td><span class="etqchip" style="${estChip(u.cor||(u.tipo==='central'?'#13213f':'#f7c531'))}">${esc(siglaDe(u)||'—')}</span> ${u.tipo==='central'?'Central · recebe os pares das lojas':`Box · ${u.enviarPadrao?'envia à central por padrão':'faz no box por padrão'}`}</td><td>${esc(resumoHorario(u))}</td><td>${(u.feriados||[]).filter(d=>d>=hoje()).length} próximos</td><td>${u.ativa===false?'Inativa':'Ativa'}</td><td><button class="btn s" data-act="editUnid" data-id="${esc(u.id)}">Editar</button></td></tr>`).join('')}</tbody></table>
  <p><button class="btn p" data-act="editUnid" data-id="">+ Nova unidade</button></p></div>`}
function htmlUnidForm(){const u=S.unidForm;const fer=(u.feriados||[]).slice().sort();const outras=Object.values(S.unid).filter(x=>x.id!==u.id);
  return `<h2 style="margin-top:34px">${u._novo?'Nova unidade':'Editar '+esc(u.nome)}</h2><div class="grid">
 <label>Nome<input data-uf="nome" value="${esc(u.nome)}"></label><label>Tipo<select data-uf="tipo"><option value="box"${u.tipo!=='central'?' selected':''}>Box (atendimento)</option><option value="central"${u.tipo==='central'?' selected':''}>Central de Operações</option></select></label>
 ${u.tipo!=='central'?`<label>Na abertura da OS, "Enviar à central" vem${Q('Define se a caixa "Enviar este par para a central" já vem marcada na Nova OS. A atendente pode mudar par a par.')}<select data-uf="enviarPadrao"><option value="0"${!u.enviarPadrao?' selected':''}>Desmarcado (faz no box)</option><option value="1"${u.enviarPadrao?' selected':''}>Marcado (envia à central)</option></select></label>`:''}
 <label>CNPJ (opcional)<input data-uf="cnpj" value="${esc(u.cnpj||'')}" placeholder="00.000.000/0000-00"></label>
 <label>Endereço<input data-uf="endereco" value="${esc(u.endereco||'')}"></label><label>WhatsApp da unidade<input data-uf="telefone" value="${esc(u.telefone||'')}"></label>
 <label>Sigla da loja (2 a 4 letras)${Q('Aparece no número da OS, no lacre e na etiqueta de cada par (ex.: CTU-0012-1). Precisa ser única para a central não confundir pares de lojas diferentes.')}<input data-uf="sigla" maxlength="4" value="${esc(u.sigla||'')}" style="text-transform:uppercase"></label>
 <label>Cor da etiqueta${Q('Cor da faixa na etiqueta em folha A4 e nas telas. Na impressora térmica (preto e branco) a loja é identificada pela faixa preta com a sigla; se quiser, use rolos ou lacres coloridos nesta cor.')}<select data-uf="cor">${CORES_ETQ.map(([c,n])=>`<option value="${c}"${(u.cor||'#f7c531')===c?' selected':''}>${n}</option>`).join('')}</select></label><label>Próximo nº de OS<input data-uf="proximo" inputmode="numeric" value="${esc(u.proximo||'')}"></label>
 ${u.tipo!=='central'?`</div><h3 style="margin:18px 0 4px">Nota fiscal (Emissor Nacional)${Q('Dados usados na ficha de emissão da nota. Confirme o código, a alíquota e o texto com o contador. Se a loja não tiver CNPJ próprio, repita os dados da empresa que emite as notas dela.')}</h3><div class="grid">
 <label>Inscrição municipal<input data-uf="im" value="${esc(u.im||'')}"></label>
 <label>Código de tributação nacional${Q('O código do serviço no Emissor Nacional (lista nacional de serviços). Peça ao contador; para limpeza e conserto de calçados costuma ser um subitem do item 14, mas confirme.')}<input data-uf="nfCod" value="${esc(u.nfCod||'')}" placeholder="a confirmar"></label>
 <label>Alíquota do ISS (%)<input data-uf="nfAliq" inputmode="decimal" value="${esc(u.nfAliq||'')}" placeholder="a confirmar"></label>
 <label>Prazo para emitir (dias após a entrada)${Q('Opcional. Define a data limite que aparece na fila de notas. Em branco, a fila só ordena pela data de entrada.')}<input data-uf="nfPrazo" inputmode="numeric" value="${esc(u.nfPrazo??'')}" placeholder="opcional"></label></div>
 <label style="margin-top:10px">Texto da descrição do serviço${Q('Use {os} para o número da OS, {itens} para os pares e serviços, {cliente} e {data}.')}<textarea data-uf="nfTexto" rows="2" placeholder="${esc(NF_TXT_PADRAO)}">${esc(u.nfTexto||'')}</textarea></label><div class="grid">`:''}
 <label>Situação<select data-uf="ativa"><option value="1"${u.ativa!==false?' selected':''}>Ativa</option><option value="0"${u.ativa===false?' selected':''}>Inativa</option></select></label></div>
 ${u.tipo!=='central'?`<div style="margin-top:12px"><span class="note">Como fica a etiqueta desta loja (exemplo)</span><div class="etq-wrap">${etqPreview(u)}<ol class="etq-leg"><li><b>Faixa colorida:</b> sigla e nome da loja de origem. A central bate o olho e sabe de qual loja é o par.</li><li><b>${esc((u.sigla||siglaDe(u)||'SIG').toUpperCase())}-0012-1:</b> OS nº 0012, par 1. É o código para achar o par na busca.</li><li><b>NICHO 2:</b> último número da OS (00<b>12</b>). Quando o par volta pronto, fica no nicho 2 da prateleira de prontos. Na entrega, é ali que se procura.</li><li><b>Cliente, tênis e serviços</b> do par.</li><li><b>Entrega 16/12:</b> data prometida ao cliente para esse par.</li><li><b>Par 1/2:</b> é o 1º de 2 pares da mesma OS, para ninguém entregar um par e esquecer o outro.</li><li><b>CENTRAL ou BOX:</b> onde o par vai ser feito. CENTRAL = sai da loja e vai para a Central de Operações; BOX = fica e é feito na própria loja.</li></ol></div></div>`:''}
 <div class="g2" style="margin-top:14px"><div class="card" style="margin:0"><h3>Horário de funcionamento${Q('Dias marcados como fechados não contam no prazo de entrega. O horário fica registrado para consulta.')}</h3>
  <table><thead><tr><th>Dia</th><th>Abre</th><th>Fecha</th></tr></thead><tbody>${[1,2,3,4,5,6,0].map(w=>{const h=u.horario[w];return `<tr><td style="width:40%"><label style="display:flex;gap:8px;align-items:center;font-size:15px;color:var(--ink)"><input type="checkbox" data-hr="aberto" data-w="${w}" style="width:22px;min-height:22px"${h.aberto?' checked':''}> ${DSEM[w]}</label></td><td><input type="time" data-hr="abre" data-w="${w}" value="${esc(h.abre||'')}"${h.aberto?'':' disabled'}></td><td><input type="time" data-hr="fecha" data-w="${w}" value="${esc(h.fecha||'')}"${h.aberto?'':' disabled'}></td></tr>`}).join('')}</tbody></table></div>
 <div class="card" style="margin:0"><h3>Dias fechados e feriados${Q('Feriados municipais, datas em que o shopping fecha e folgas da loja. Esses dias não contam no prazo de entrega.')}</h3>
  <div class="row"><input type="date" id="ferNovo" style="max-width:190px"><button class="btn s p" data-act="addFer">Adicionar</button></div>
  ${outras.length?`<div class="row" style="margin-top:8px"><select id="ferCopia" style="max-width:220px">${outras.map(o=>`<option value="${esc(o.id)}">${esc(o.nome)}</option>`).join('')}</select><button class="btn s" data-act="copyFer">Copiar dias desta unidade</button></div>`:''}
  <div class="row" style="margin-top:10px;gap:6px">${fer.length?fer.map(d=>`<span class="chip${d<hoje()?' sub':''}">${br(d)} <button type="button" data-act="rmFer" data-d="${d}" aria-label="Remover" style="border:0;background:none;cursor:pointer;font-weight:700;color:var(--red);padding:0 2px">×</button></span>`).join(''):'<span class="note">Nenhum dia cadastrado.</span>'}</div></div></div>
 <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-act="fechar">Cancelar</button><button class="btn p" data-act="salvarUnid">Salvar unidade</button></div>`}
function cfgPag(){const l=taxas();return `<div class="card"><p class="note">Percentual que a maquininha desconta para receber na hora. O ateliê absorve a taxa; o cliente paga o valor da OS.</p><table class="stack"><thead><tr><th>Forma</th><th>Taxa (%)</th><th></th></tr></thead><tbody>${l.map((t,i)=>`<tr><td><input data-tx="nome" data-i="${i}" value="${esc(t.nome)}"></td><td><input data-tx="pct" data-i="${i}" inputmode="decimal" value="${esc(String(t.pct).replace('.',','))}" style="max-width:100px"></td><td>${t.id==='dinheiro'?'':`<button class="btn s r" data-act="rmTx" data-i="${i}">Remover</button>`}</td></tr>`).join('')}</tbody></table>
 <div class="row" style="margin-top:10px"><button class="btn" data-act="addTx">+ Forma</button><button class="btn p" data-act="salvarTx">Salvar taxas</button></div></div>`}
/* ============ Modelos de mensagem do WhatsApp ============ */
document.addEventListener('dragstart',e=>{const c=e.target.closest?.('.var-chip');if(c){e.dataTransfer.setData('text/plain',c.dataset.v);e.dataTransfer.effectAllowed='copy'}});
document.addEventListener('drop',e=>{if(e.target.id==='mfTexto')setTimeout(()=>e.target.dispatchEvent(new Event('input',{bubbles:true})),0)});
const VARS_MSG=[['cliente','Primeiro nome do cliente'],['nome','Nome completo'],['os','Número da OS'],['entrada','Data de entrada'],['previsao','Previsão de entrega'],['itens','Pares e serviços, um por linha'],['itensDet','Pares com serviços e valores, em lista'],['pagamento','Bloco de pagamento: total, pago e a pagar'],['total','Total da OS'],['pago','Valor já pago'],['restante','Valor a pagar'],['saldo','Frase pronta do saldo'],['unidade','Nome da loja'],['endereco','Endereço e WhatsApp da loja']];
const MSG_FIXOS=[{id:'entrada',nome:'Abertura da OS',desc:'Botão "WhatsApp: enviar OS" na janela da OS.',fixo:true},{id:'pronto',nome:'Pronto para retirada',desc:'Botão "Avisar que está pronto" (OS e Fluxo dos pares).',fixo:true}];
function modelosMsg(){const c=S.cfg||{};return [...MSG_FIXOS.map(m=>({...m,texto:m.id==='entrada'?tplEntrada():tplPronto(),ativo:true})),...(c.modelos||[])]}
function osExemplo(){const real=Object.values(S.os).filter(o=>o.status!=='cancelada').sort((a,b)=>a.entrada<b.entrada?1:-1)[0];if(real)return real;
  const un=boxesAtivos()[0]?.id||Object.keys(S.unid)[0]||'';const p=fromYmd(hoje());p.setDate(p.getDate()+3);
  return {numFmt:(siglaDe(S.unid[un])||'CTU')+'-0012',unidade:un,cliente:{nome:'Maria Souza',tel:'85999990000'},entradaYmd:hoje(),prev:ymd(p),total:9000,pagamentos:[{valor:4500}],
    itens:[{tipo:'Tênis',marca:'Nike',cor:'branco',tam:'38',servicos:[{nome:'Lavagem'},{nome:'Pintura (peça)'}]}]}}
function previaMsg(tpl){const v=varsMsg(osExemplo());return esc(tpl||'').replace(/\{(\w+)\}/g,(m,k)=>k in v?`<mark>${esc(v[k])}</mark>`:`<span class="late">${m}</span>`).replace(/\n/g,'<br>')}
function cfgMsg(){const ms=modelosMsg();const sel=S.msgSel||'entrada';const f=S.msgForm&&S.msgForm._id===sel?S.msgForm:(S.msgForm=sel==='_novo'?{_id:'_novo',nome:'',desc:'',texto:'',ativo:true}:{_id:sel,...clone(ms.find(m=>m.id===sel)||ms[0])});
  const lista=ms.map(m=>`<button type="button" class="mdl-it${m.id===sel?' on':''}${m.ativo===false?' off':''}" data-act="msgSel" data-id="${esc(m.id)}"><b>${esc(m.nome)}</b>${m.ativo===false?' <span class="chip">desativado</span>':''}<span class="sub">${esc(m.desc||'Modelo para copiar na janela da OS')}</span><span class="sub mdl-t">${esc((m.texto||'').replace(/\s+/g,' ').slice(0,70))}${(m.texto||'').length>70?'…':''}</span></button>`).join('');
  return `<div class="mdl-wrap"><aside class="card mdl-lista"><button type="button" class="btn p" style="width:100%" data-act="msgNovo">+ Novo modelo</button>${sel==='_novo'?`<div class="mdl-it on"><b>Novo modelo</b><span class="sub">ainda não salvo</span></div>`:''}${lista}</aside>
  <section class="card mdl-ed"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">${sel==='_novo'?'Novo modelo':'Editar modelo'}</h3>${f.fixo?'<span class="chip c-pronto">usado em botão</span>':`<label class="chk ${f.ativo!==false?'on':''}" style="margin:0"><input type="checkbox" id="mfAtivo"${f.ativo!==false?' checked':''}> Ativo</label>`}</div>
   <label style="margin-top:12px"><span>Nome do modelo${REQ}</span><input id="mfNome" value="${esc(f.nome||'')}" maxlength="60"${f.fixo?' disabled':''} placeholder="ex.: Lembrete de retirada"></label>
   <label style="margin-top:10px">Para que serve (opcional)<input id="mfDesc" value="${esc(f.desc||'')}" maxlength="120"${f.fixo?' disabled':''} placeholder="ex.: cliente que não buscou depois de 7 dias"></label>
   <label style="margin-top:10px"><span>Texto da mensagem${REQ}</span><textarea id="mfTexto" rows="11">${esc(f.texto||'')}</textarea></label>
   <p class="note" style="margin:8px 0 6px">Variáveis: clique para inserir onde está o cursor ou arraste até o ponto do texto.</p>
   <div class="var-l">${VARS_MSG.map(([k,d])=>`<button type="button" class="var-chip" draggable="true" data-act="insVar" data-v="{${k}}" title="${esc(d)}">{${k}}</button>`).join('')}</div>
   <p class="cfg-cap" style="margin:16px 0 6px">Prévia (com ${Object.values(S.os).length?'a última OS':'dados de exemplo'})</p><div class="mdl-prev" id="mfPrev">${previaMsg(f.texto)}</div>
   <p class="row" style="margin:14px 0 0;gap:8px"><button class="btn p" data-act="msgSalvar">Salvar modelo</button>${!f.fixo&&sel!=='_novo'?`<button class="btn r" data-act="msgExcluir">Excluir</button>`:''}${f.fixo?`<button class="btn" data-act="msgPadrao">Voltar ao texto padrão</button>`:''}</p>
  </section></div>`}
async function salvarModelo(){const f=S.msgForm;const c=S.cfg||{};const texto=$('#mfTexto').value;const nome=($('#mfNome')?.value||'').trim();
  if(!texto.trim()){toast('Escreva o texto da mensagem.');return}
  if(f.fixo){const k=f._id==='entrada'?'msgEntrada':'msgPronto';if(await w('cfg/geral',{...c,[k]:texto})){toast('Modelo salvo.')}return}
  if(nome.length<2){toast('Dê um nome ao modelo.');return}
  const l=clone(c.modelos||[]);const reg={id:f._id==='_novo'?'m'+rid():f._id,nome,desc:($('#mfDesc')?.value||'').trim(),texto,ativo:!!$('#mfAtivo')?.checked};
  const i=l.findIndex(m=>m.id===reg.id);if(i>=0)l[i]=reg;else l.push(reg);
  if(await w('cfg/geral',{...c,modelos:l})){S.msgSel=reg.id;S.msgForm=null;toast('Modelo salvo.');renderAll()}}
function htmlModelosOS(o){const ms=(S.cfg?.modelos||[]).filter(m=>m.ativo!==false&&m.texto);if(!ms.length)return '';
  return `<div class="mdl-os"><p class="cfg-cap" style="margin:0 0 6px">Outras mensagens</p>${ms.map(m=>`<div class="row" style="justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid var(--line)"><span><b>${esc(m.nome)}</b>${m.desc?`<span class="sub"> · ${esc(m.desc)}</span>`:''}</span><span class="row" style="gap:6px"><button class="btn s" data-act="copiarModelo" data-id="${esc(m.id)}">Copiar</button><a class="btn s wa" href="${esc(waLink(o.cliente?.tel,montarMsg(m.texto,o)))}" target="_blank" rel="noopener">WhatsApp</a></span></div>`).join('')}</div>`}
function cfgPerm(){const f=S.permForm||(S.permForm=Object.fromEntries(PAPEIS_PERM.map(([k])=>[k,new Set(permDe(k))])));
  const linhas=TELAS.filter(t=>t[0]!=='ajuda');
  return `<div class="card"><p class="note" style="margin-top:0">Escolha quais telas cada perfil enxerga no menu. O <b>Administrador</b> sempre vê tudo. <b>Configurações</b> e <b>Avisos do dia</b> são só do administrador. Telas que o perfil não pode usar aparecem com —. A Central de ajuda fica liberada para todos.</p>
  <div class="tbl-wrap"><table class="perm"><thead><tr><th>Tela</th><th class="pa">Administrador</th>${PAPEIS_PERM.map(([,n])=>`<th>${n}</th>`).join('')}</tr></thead><tbody>
  ${linhas.map(([k,n])=>`<tr><td>${n}</td><td class="pc pa">✓</td>${PAPEIS_PERM.map(([pk])=>(PERM_OPC[pk]||[]).includes(k)?`<td class="pc"><input type="checkbox" data-perm="${pk}" data-tela="${k}" aria-label="${esc(n)} para ${pk}"${f[pk].has(k)?' checked':''}></td>`:'<td class="pc mut">—</td>').join('')}</tr>`).join('')}
  </tbody></table></div>
  <p class="note">A permissão controla o que aparece na tela. O que cada perfil pode gravar continua protegido no banco: atendente não cancela OS nem altera valores, e Financeiro e Relatórios ficam só para consulta para quem não é administrador.</p>
  <div class="row" style="justify-content:flex-end;gap:8px"><button class="btn" data-act="permPadrao">Voltar ao padrão</button><button class="btn p" data-act="salvarPerm">Salvar permissões</button></div></div>`}
function cfgUsu(){const l=Object.entries(S.usu).sort((a,b)=>(a[1].papel?1:0)-(b[1].papel?1:0)||String(a[1].nome).localeCompare(String(b[1].nome)));const pend=l.filter(([,u])=>!u.papel).length;
  const f=S.usuNovo||(S.usuNovo={nome:'',email:'',papel:'atendente',unidade:''});const lojas=Object.values(S.unid).filter(x=>x.tipo!=='central');const cr=S.usuCriado;
  return `<div class="card"><h3 style="margin-top:0">Adicionar pessoa${Q('A conta só é criada por aqui, por um administrador. O cadastro pela tela de login está fechado. Você define a senha provisória e passa pessoalmente. No primeiro acesso a pessoa é obrigada a trocar.')}</h3>
   <div class="grid"><label>Nome<input data-un="nome" value="${esc(f.nome)}" autocomplete="off"></label><label>E-mail<input data-un="email" type="email" inputmode="email" value="${esc(f.email)}" autocomplete="off"></label>
   <label>Função<select data-un="papel">${Object.entries(PAPEIS).map(([k,n])=>`<option value="${k}"${f.papel===k?' selected':''}>${n}</option>`).join('')}</select></label>
   <label>Senha provisória${Q('Você define a senha e passa pessoalmente. Pelo menos 8 caracteres, com letras e números. No primeiro acesso a pessoa é obrigada a trocar.')}<span class="row" style="gap:6px;flex-wrap:nowrap"><input data-un="senha" type="${S.usuVer?'text':'password'}" autocomplete="new-password" value="${esc(f.senha||'')}" style="flex:1;min-width:0"><button class="btn s" type="button" data-act="verSenhaUsu" aria-label="${S.usuVer?'Esconder':'Mostrar'} senha">${S.usuVer?'Esconder':'Mostrar'}</button></span></label>
   ${['atendente','gerente'].includes(f.papel)?`<div class="lbl-g"><span class="lbl-t">Lojas${Q('Marque uma ou mais lojas. Atendente: só vê e abre OS nas lojas marcadas. Gerente: sem nenhuma marcada, vê todas; marcando, fica só nelas.')}</span>${chkLojas('data-unl',f.unidades||[],false)}</div>`:''}</div>
   <div class="row" style="margin-top:10px"><button class="btn p" data-act="criarUsu"${S.usuCriando?' disabled':''}>${S.usuCriando?'Criando…':'Criar acesso'}</button></div>
   ${cr?`<div class="senha-prov" role="status"><b>${esc(cr.titulo)}</b><span>${esc(cr.email)}</span><small>Passe a senha pessoalmente (não mande por grupo). No primeiro acesso, a pessoa é obrigada a criar a dela.</small><button class="btn s" data-act="fecharSenhaProv">Ok</button></div>`:''}
  </div>
  <div class="card">
  ${pend?`<p class="warn">${pend} pessoa(s) sem função. Contas antigas criadas por conta própria: só dê função se você conhece a pessoa.</p>`:''}
  <table class="stack"><thead><tr><th>Pessoa</th><th>Função</th><th>Lojas</th><th></th></tr></thead><tbody>${l.map(([id,u])=>`<tr data-usu="${esc(id)}"${u.papel?'':' style="background:var(--hl)"'}><td><b>${esc(u.nome||'—')}</b><div class="sub">${esc(u.email||'')}${id===S.uid?' · você':''}</div></td>
   <td><select data-uu="papel"${id===S.uid?' disabled':''}><option value="">Sem acesso</option>${Object.entries(PAPEIS).map(([k,n])=>`<option value="${k}"${u.papel===k?' selected':''}>${n}</option>`).join('')}</select></td>
   <td>${['atendente','gerente'].includes(u.papel)||S.usuPapelTmp?.[id]?chkLojas('data-uul',lojasDoUsu(u),id===S.uid):'<span class="note">todas</span>'}</td>
   <td>${id===S.uid?'':`<div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn s p" data-act="salvarUsu" data-id="${esc(id)}">Salvar</button><button class="btn s" data-act="novaSenhaUsu" data-id="${esc(id)}" title="Definir nova senha provisória">Nova senha</button></div>${S.usuSenhaId===id?`<div class="row" style="gap:6px;margin-top:6px;flex-wrap:nowrap"><input type="password" autocomplete="new-password" id="ns_${esc(id)}" placeholder="Nova senha provisória" style="flex:1;min-width:0"><button class="btn s p" data-act="novaSenhaOk" data-id="${esc(id)}">Salvar senha</button></div>`:''}`}</td></tr>`).join('')}</tbody></table></div>`}
const MB=b=>(b/1048576).toFixed(b<10485760?1:0).replace('.',',')+' MB';
function limites(){const c=S.cfg||{};return {banco:(c.limiteBancoMB||500)*1048576,arq:(c.limiteArquivosMB||1000)*1048576}}
async function carregarUso(){if(!['dono','contador'].includes(papel()))return;try{S.uso=await window.AtelieDB.uso();S.usoEm=Date.now();schedule()}catch(e){console.error(e)}}
function alertaEspaco(){const u=S.uso;if(!u||papel()!=='dono')return '';const L=limites();const pb=u.banco/L.banco,pa=u.arquivos/L.arq;const m=[];
  if(pb>=.7)m.push(`banco de dados em ${Math.round(pb*100)}% (${MB(u.banco)} de ${MB(L.banco)})`);if(pa>=.7)m.push(`arquivos e fotos em ${Math.round(pa*100)}% (${MB(u.arquivos)} de ${MB(L.arq)})`);
  return m.length?`<p class="${pb>=.9||pa>=.9?'err':'warn'}">Espaço: ${m.join(' · ')}. Veja Configurações › Espaço e auditoria.</p>`:''}
function barraUso(v,max,t){const p=Math.min(100,v/max*100);return `<div style="margin:10px 0"><div class="row" style="justify-content:space-between"><span>${t}</span><b>${MB(v)} de ${MB(max)} · ${Math.round(p)}%</b></div><div style="background:var(--line);border-radius:5px;height:12px"><div style="height:12px;border-radius:5px;width:${Math.max(1,p)}%;background:${p>=90?'var(--red)':p>=70?'var(--org)':'var(--grn)'}"></div></div></div>`}
const aparelho=ua=>{if(!ua)return '';const so=/iPhone|iPad/.test(ua)?(/iPad/.test(ua)?'iPad':'iPhone'):/Android/.test(ua)?'Android':/Mac OS X|Macintosh/.test(ua)?'Mac':/Windows/.test(ua)?'Windows':/Linux/.test(ua)?'Linux':'';
  const nav=/Edg\//.test(ua)?'Edge':/OPR\//.test(ua)?'Opera':/SamsungBrowser/.test(ua)?'Samsung':/CriOS|Chrome\//.test(ua)?'Chrome':/FxiOS|Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'';return [so,nav].filter(Boolean).join(' · ')||'aparelho não identificado'};
function resumoAud(r){const m=r.mudou||{};
  if(r.tabela==='acesso'){const a=aparelho(m.aparelho);const ip=m.ip?' · IP '+m.ip:'';return ({L:'Entrou no sistema',O:'Saiu do sistema',S:'Trocou a senha'}[r.acao]||'Acesso')+(r.acao!=='S'?` · ${a}${ip}`:'')}const o=r.chave.startsWith('os/')?S.os[r.chave.slice(3)]:null;const out=[];
  if(r.acao==='I')return r.chave.startsWith('os/')?`Abriu a OS · ${brl(m.total)} · ${(m.itens||[]).length} par(es)`:'Criou o registro';
  if(r.acao==='D')return 'Apagou o registro';
  for(const [k,v] of Object.entries(m)){
    if(k==='itens'&&v&&typeof v==='object'&&!Array.isArray(v))Object.entries(v).forEach(([i,d])=>{out.push(`Par ${+i+1}: `+Object.entries(d).map(([kk,vv])=>kk==='etapa'?'etapa → '+(ETAPA[vv]||vv):kk+' alterado').join(', '))});
    else if(k==='pagamentos'&&v?.['+'])v['+'].forEach(p=>out.push(`Pagamento ${brl(p.valor)} (${p.nomeForma||p.forma})`));
    else if(k==='envios'&&v?.['+'])out.push('WhatsApp aberto');
    else if(k==='status')out.push('situação → '+v);
    else if(k==='nf')out.push('nota fiscal: '+(v.status||'alterada')+(v.numero?' nº '+v.numero:''));
    else if(k==='papel')out.push('função → '+(PAPEIS[v]||'sem acesso'));
    else out.push(k+' alterado')}
  return out.join(' · ')||'Alteração'}
function cfgUso(){const u=S.uso;const L=limites();const c=S.cfg||{};const dias=S.limpDias||90;
  const cand=Object.values(S.os).filter(o=>(o.status==='entregue'||o.status==='cancelada')&&(o.entregueEm||o.cancel?.em)&&diasEntre(ymdOf(o.entregueEm||o.cancel.em),hoje())>=dias&&o.itens.some(it=>it.fotos?.length));
  const nf=cand.reduce((a,o)=>a+o.itens.reduce((b,it)=>b+(it.fotos?.length||0),0),0);const aud=S.audLista;
  return `<div class="g2"><div class="card"><h3>Espaço usado${Q('O plano gratuito do Supabase inclui 500 MB de banco e 1 GB de arquivos. Ajuste os limites se mudar de plano. Acima de 70% aparece um aviso no Painel para os administradores.')}</h3>
   ${u?barraUso(u.banco,L.banco,'Banco de dados')+barraUso(u.arquivos,L.arq,'Arquivos (fotos e notas)')+`<p class="note">${u.qtd_docs} registros · ${u.qtd_auditoria} eventos de auditoria (${MB(u.auditoria)}) · ${u.qtd_arquivos} arquivos · medido ${brdt(new Date(S.usoEm).toISOString())}</p>`:'<p class="empty">Carregando…</p>'}
   <div class="row"><button class="btn s" data-act="atualizarUso">Atualizar</button></div>
   <div class="grid" style="margin-top:10px"><label>Limite do banco (MB)<input id="limB" inputmode="numeric" value="${esc(c.limiteBancoMB||500)}"></label><label>Limite de arquivos (MB)<input id="limA" inputmode="numeric" value="${esc(c.limiteArquivosMB||1000)}"></label></div><p><button class="btn s p" data-act="salvarLim">Salvar limites</button></p></div>
  <div class="card"><h3>Liberar espaço${Q('As fotos são o que mais ocupa espaço. Depois que o cliente retira o par, elas servem só para eventual reclamação. Notas fiscais e dados da OS não são apagados.')}</h3>
   <label>Apagar fotos de OS entregues ou canceladas há mais de (dias)<input id="limpDias" inputmode="numeric" value="${esc(dias)}"></label>
   <p class="note">${nf} foto(s) em ${cand.length} OS se encaixam agora.</p>
   ${S.limpConf?`<p class="err">Apagar ${nf} foto(s) definitivamente? Não dá para desfazer.</p><div class="row"><button class="btn r" data-act="limparFotos" data-ok="1">Confirmar exclusão</button><button class="btn" data-act="limparCanc">Cancelar</button></div>`:`<button class="btn" data-act="limparFotos" ${nf?'':'disabled'}>Apagar essas fotos</button>`}</div></div>
  <div class="card"><h3>Auditoria e alertas de segurança</h3><p class="note">O histórico de alterações e acessos e os alertas de segurança ficam na tela Auditoria.</p><p><a class="btn" href="#auditoria">Abrir a auditoria</a></p></div>`}
async function limparFotos(){const dias=S.limpDias||90;const cand=Object.values(S.os).filter(o=>(o.status==='entregue'||o.status==='cancelada')&&(o.entregueEm||o.cancel?.em)&&diasEntre(ymdOf(o.entregueEm||o.cancel.em),hoje())>=dias&&o.itens.some(it=>it.fotos?.length));
  const paths=cand.flatMap(o=>o.itens.flatMap(it=>it.fotos||[]));if(!paths.length)return;
  try{await window.AtelieDB.apagarArquivos(paths);for(const o of cand){const itens=clone(o.itens).map(it=>({...it,fotos:[],fotosApagadas:(it.fotos||[]).length||it.fotosApagadas||0}));await w('os/'+o.id,{itens},'update')}
    toast(`${paths.length} foto(s) apagadas.`);S.limpConf=false;carregarUso()}catch(e){toast('Falha ao apagar fotos.')}}
function cfgMarcas(){const l=Object.entries(S.marcas||{}).sort((a,b)=>a[1].nome.localeCompare(b[1].nome,'pt-BR'));const at=l.filter(([,m])=>m.ativo!==false),ina=l.filter(([,m])=>m.ativo===false);
  return `<div class="card"><h2>Marcas (${at.length})${Q('Aparecem como sugestão no campo Marca da Nova OS. Se o atendente digitar uma marca que não está na lista, ela entra aqui sozinha ao salvar a OS. Use esta tela para corrigir nomes ou desativar marcas digitadas errado.')}</h2>
   <div class="row"><input id="novaMarca" placeholder="Nova marca" style="max-width:280px"><button class="btn p" data-act="addMarca">Adicionar</button></div>
   <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:10px">${at.map(([k,m])=>`<span class="chip" style="display:inline-flex;gap:6px;align-items:center">${esc(m.nome)} <button class="btn s" data-act="renMarca" data-k="${esc(k)}" title="Corrigir nome">✎</button><button class="btn s r" data-act="offMarca" data-k="${esc(k)}" title="Desativar">×</button></span>`).join('')||'<p class="empty">Nenhuma marca.</p>'}</div>
   ${ina.length?`<p class="note" style="margin-top:12px">Desativadas: ${ina.map(([k,m])=>`<button class="btn s" data-act="onMarca" data-k="${esc(k)}">${esc(m.nome)} ↺</button>`).join(' ')}</p>`:''}</div>`}
function cfgGeral(){const c=S.cfg||{};return `<div class="card"><div class="grid"><label>CNPJ padrão (usado quando a unidade não tiver)<input id="gCnpj" value="${esc(c.cnpj||'')}"></label><label>Instagram<input id="gInsta" value="${esc(c.instagram||'')}"></label></div>
 <label class="chk ${c.etqAuto?'on':''}" style="margin-top:12px"><input type="checkbox" id="gEtqAuto"${c.etqAuto?' checked':''}> Imprimir as etiquetas dos pares assim que a OS for salva</label><p class="note" style="margin:4px 0 0">Abre a janela de impressão sozinha, uma etiqueta 60x40 mm por par, com os serviços na ordem lavagem, conserto, pintura e a cor do prendedor de cada setor.</p>
 <label class="chk ${c.lacreManual?'on':''}" style="margin-top:12px"><input type="checkbox" id="gLacre"${c.lacreManual?' checked':''}> Usamos lacres de plástico já numerados de fábrica (a atendente digita o número do lacre de cada par)</label><p class="note" style="margin:4px 0 0"><b>Desligado (recomendado):</b> o sistema cria o código de cada par sozinho (ex.: CTU-0012-1) e ele sai impresso na etiqueta. Ninguém digita nada. <b>Ligado:</b> só serve se as lojas comprarem lacres numerados (aqueles de plástico, tipo os de malote) e quiserem usar o número deles como código do par. Aí a Nova OS ganha o campo "Lacre nº" em cada par.</p>
 <label style="margin-top:10px">Condições gerais (impressas no PDF da OS)<textarea id="gCond" rows="8">${esc(c.condicoes||'')}</textarea></label><p><button class="btn p" data-act="salvarGeral">Salvar</button></p></div>`}
async function resolverNomes(){if(!S.user)return;const ids=Object.keys(S.usu);if(!ids.length)return;const ps=await S.user.profiles(ids);ids.forEach(id=>{S.names[id]=ps[id]?.name||'Pessoa sem nome visível';const el=document.querySelector(`[data-nome="${CSS.escape(id)}"]`);if(el)el.textContent=S.names[id]})}

/* ============ eventos ============ */
document.addEventListener('click',async e=>{
  const envL=e.target.closest('[data-envos]');if(envL){const o=S.os[envL.dataset.envos];if(o)w('os/'+o.id,{envios:[...(o.envios||[]),{tipo:'pronto',em:new Date().toISOString(),por:S.uid}]},'update');return}
  const env=e.target.closest('[data-env]');if(env){const o=S.os[S.modal?.id];if(o)w('os/'+o.id,{envios:[...(o.envios||[]),{tipo:env.dataset.env,em:new Date().toISOString(),por:S.uid}]},'update');return}
  const a=e.target.closest('[data-act]');
  const sn=e.target.closest('[data-sino]');if(sn&&!a){const n=(S.sino||[]).find(x=>x.id===+sn.dataset.sino);if(n){if(!n.lida_em)lerSino([n.id]);abrirLinkSino(n)}return}
  if(S.sinoAberto&&!e.target.closest('#sino,#btNotif')){S.sinoAberto=false;renderSino()}
  if(!a){const cl=e.target.closest('[data-cli]');if(cl&&!e.target.closest('input,button,a')){S.cliEd=null;S.cliErr='';S.modal={t:'cli',tel:cl.dataset.cli};renderModal();return}
  const r=e.target.closest('[data-os]');if(r&&!e.target.closest('input,button,a')){abrirOS(r.dataset.os)}if(e.target.id==='modal')fecharModal();return}
  const act=a.dataset.act,i=+a.dataset.i;const n=S.nf;
  switch(act){
   case'fechar':fecharModal();break;
   case'addItem':n.itens.push(novoItem());refreshNova();break;
   case'dupItem':{const o=n.itens[i];const c=clone(o);c.id=rid();c.lacre='';c.fotos=[];c.obs='';n.itens.splice(i+1,0,c);refreshNova();break}
   case'rmItem':n.itens.splice(i,1);refreshNova();break;
   case'limparNova':iniciarNova();refreshNova();break;
   case'togSvc':{const it=n.itens[i];const s=S.serv[a.dataset.sid];const k=it.servicos.findIndex(x=>x.sid===s.id);
     if(k>=0)it.servicos.splice(k,1);else{const pr=precoServ(s);it.servicos.push({sid:s.id,nome:s.nome,cat:s.cat,sla:s.sla||0,...(s.ciclo?{ciclo:s.ciclo}:{}),preco:pr,manual:pr==null,valorTxt:''})}
     const box=document.querySelector(`.item[data-i="${i}"]`);if(box){box.outerHTML=htmlItemNova(it,i)}refreshTot();break}
   case'salvarNova':salvarNova();break;
   case'mover':moverItem(S.modal.id,i,a.dataset.to);break;
   case'prevEd':S.prevEd={i};renderModal();setTimeout(()=>$('#prevData')?.focus(),30);break;
   case'prevNao':S.prevEd=null;renderModal();break;
   case'prevSug':{const c=$('#prevMot');if(c){c.value=a.dataset.m+(c.value&&!MOTIVOS_PREV.includes(c.value)?': '+c.value:'');c.focus()}break}
   case'prevOK':salvarPrev(S.modal.id,i);break;
   case'moverK':moverItem(a.dataset.os,i,a.dataset.to);break;
   case'receber':receber(S.modal.id);break;
   case'receberEntregar':{const id=S.modal.id;S.payForm.valor=fmtIn(saldo(S.os[id]));if(await receber(id)){await sleep(400);await entregar(id,true)}break}
   case'entregar':entregar(S.modal.id,!!a.dataset.force);break;
   case'pdfOS':pdfOS(S.os[S.modal.id]).catch(()=>toast('Não foi possível gerar o PDF.'));break;
   case'impEtq':pdfEtq(S.os[S.modal.id],'',true).catch(e=>{console.error(e);toast('Não foi possível gerar as etiquetas.')});break;
   case'pdfEtq':pdfEtq(S.os[S.modal.id],a.dataset.m).catch(()=>toast('Não foi possível gerar as etiquetas.'));break;
   case'copiarMsg':{const o=S.os[S.modal.id];try{await navigator.clipboard.writeText(montarMsg(tplEntrada(),o));toast('Texto copiado.')}catch(_){toast('Não foi possível copiar.')}break}
   case'pedirNF':{const o=S.os[S.modal.id];w('os/'+o.id,{nf:{...(o.nf||{}),precisa:true,status:'pendente'}},'update');break}
   case'cancelar':S.cancelando=true;S.devolver=null;renderModal();break;
   case'cancelarNao':S.cancelando=false;renderModal();break;
   case'cancelarOK':{const m=($('#motCanc')?.value||'').trim();if(m.length<3){toast('Informe o motivo.');break}const o=S.os[S.modal.id];const agora=new Date().toISOString();
     const pago=somaPag(o);const dv=S.devolver;const devolver=pago>0&&dv?.on?{valor:pago,forma:$('#devForma')?.value||dv.forma}:null;
     if(papel()==='dono'){if(await w('os/'+o.id,{status:'cancelada',cancel:{motivo:m,em:agora,por:S.uid,...(devolver?{devolvido:devolver.valor}:{})},...(devolver?{pagamentos:[...(o.pagamentos||[]),estornoPag(devolver,agora)]}:{})},'update')){S.cancelando=false;S.devolver=null;toast('OS cancelada.')}}
     else if(await w('os/'+o.id,{cancelPedido:{motivo:m,em:agora,por:S.uid,...(devolver?{devolver}:{})}},'update')){S.cancelando=false;S.devolver=null;toast('Pedido enviado. Um administrador precisa aprovar.')}break}
   case'cancAprovar':{const o=S.os[S.modal.id];const pc=o?.cancelPedido;if(!pc||papel()!=='dono')break;const agora=new Date().toISOString();
     const dv=pc.devolver&&somaPag(o)>0?{valor:Math.min(pc.devolver.valor,somaPag(o)),forma:pc.devolver.forma}:null;
     if(await w('os/'+o.id,{status:'cancelada',cancel:{motivo:pc.motivo,em:agora,por:S.uid,solicitadoPor:pc.por,solicitadoEm:pc.em,...(dv?{devolvido:dv.valor}:{})},cancelPedido:{...pc,decisao:'aprovado',decididoPor:S.uid,decididoEm:agora},...(dv?{pagamentos:[...(o.pagamentos||[]),estornoPag(dv,agora)]}:{})},'update'))toast('Cancelamento aprovado.');break}
   case'cancRecusar':{S.recusando=true;renderModal();break}
   case'cancRecusarNao':{S.recusando=false;renderModal();break}
   case'cancRecusarOK':{const o=S.os[S.modal.id];const pc=o?.cancelPedido;if(!pc||papel()!=='dono')break;const mr=($('#motRecusa')?.value||'').trim();
     if(await w('os/'+o.id,{cancelPedido:{...pc,decisao:'recusado',decididoPor:S.uid,decididoEm:new Date().toISOString(),...(mr?{motivoRecusa:mr}:{})}},'update')){S.recusando=false;toast('Pedido recusado. A OS continua aberta.')}break}
   case'vender':vender();break;
   case'estVenda':S.estVenda=a.dataset.id;renderAll();setTimeout(()=>$('#estMot')?.focus(),30);break;
   case'estNao':S.estVenda=null;renderAll();break;
   case'estOK':estornarVenda(a.dataset.id);break;
   case'saida':saida();break;
   case'addDesp':{const f=S.despForm;const v=parseBRL(f.valor);const t=f.tipo||'avulsa';const n=t==='avulsa'?1:parseInt(f.n)||0;
     if(!f.desc.trim()||!v||!f.unidade||!f.data){toast('Preencha data, unidade, descrição e valor.');break}if(n<1||n>60){toast('Informe de 1 a 60 meses/parcelas.');break}
     const serie=rid()+rid();const agora=new Date().toISOString();let ok=0;
     for(let i=0;i<n;i++){const venc=addMeses(f.data,i);const pago=f.situacao==='pago'&&i===0;if(pago&&fechado(f.unidade,venc.slice(0,7))){toast('Mês fechado para essa unidade: '+mesNome(venc.slice(0,7))+'.');break}
       const doc={unidade:f.unidade,data:venc,venc,cat:f.cat,desc:f.desc.trim(),valor:v,forma:f.forma,natureza:f.natureza==='investimento'?'investimento':'despesa',tipo:t,status:pago?'pago':'apagar',por:S.uid,criado:agora,...(pago?{pagoEm:venc}:{}),...(n>1?{serie,parc:i+1,de:n}:{})};
       if(await w('desp/'+(n>1?serie+'-'+(i+1):serie),doc))ok++;else break}
     if(ok){S.despForm={...f,desc:'',valor:''};toast(ok>1?`${ok} lançamentos gerados.`:'Lançado.')}break}
   case'pagarDesp':S.pagForm=null;S.modal={t:'pagarDesp',id:a.dataset.id};renderModal();break;
   case'pagarDespOK':{const x=S.desp[a.dataset.id];const f=S.pagForm;if(!x||!f)break;const v=parseBRL(f.valor);if(!v||!f.data){toast('Informe data e valor.');break}if(fechado(x.unidade,f.data.slice(0,7))){toast('Mês fechado para essa unidade.');break}
     const d=clone(x);delete d.id;Object.assign(d,{status:'pago',pagoEm:f.data,data:f.data,valor:v,forma:f.forma,pagoPor:S.uid});if(await w('desp/'+a.dataset.id,d)){S.modal=null;renderModal();toast('Pagamento registrado.')}break}
   case'rmSerie':{if(papel()!=='dono')break;if(!a.dataset.ok){a.dataset.ok='1';a.textContent='Confirmar exclusão?';break}const ls=Object.values(S.desp).filter(d=>d.serie===a.dataset.serie&&d.status==='apagar');for(const d of ls)await w('desp/'+d.id,null,'delete');S.modal=null;renderModal();toast(`${ls.length} lançamento(s) excluído(s).`);break}
   case'rmDesp':{const x=S.desp[a.dataset.id];if(x&&fechado(x.unidade,x.data.slice(0,7))){toast('Mês fechado.');break}if(a.dataset.ok){await w('desp/'+a.dataset.id,null,'delete');if(S.modal?.t==='pagarDesp'){S.modal=null;renderModal()}toast('Lançamento excluído.')}else{a.dataset.ok='1';a.textContent='Confirmar?'}break}
   case'fecharMes':fecharMes(false);break;
   case'reabrir':fecharMes(true);break;
   case'csv':csv();break;
   case'nfOK':{const id=a.dataset.id;const num=(document.querySelector(`[data-nfnum="${CSS.escape(id)}"]`)?.value||'').trim();if(!num){toast('Informe o número da nota.');break}const o=S.os[id];await w('os/'+id,{nf:{...o.nf,status:'emitida',numero:num,em:new Date().toISOString(),por:S.uid}},'update');break}
   case'cfgTab':S.cfgTab=a.dataset.t;if(S.cfgTab==='uso'){carregarUso()}renderAll();break;
   case'cfgSec':{const k=a.dataset.k;const ab=S.cfgAbertos||(S.cfgAbertos=new Set());if(ab.has(k))ab.delete(k);else{ab.add(k);if(k==='uso'){carregarUso()}if(k==='notif'){estadoPush();carregarPrefsNotif()}}renderAll();break}
   case'cfgTudo':{const ab=S.cfgAbertos||(S.cfgAbertos=new Set());if(a.dataset.v==='1'){CFG_SEC.forEach(([k])=>ab.add(k));carregarUso()}else ab.clear();renderAll();break}
   case'atualizarUso':carregarUso();break;
   case'salvarLim':{const b=parseInt($('#limB').value)||500,c2=parseInt($('#limA').value)||1000;if(await w('cfg/geral',{...(S.cfg||{}),limiteBancoMB:b,limiteArquivosMB:c2}))toast('Limites salvos.');break}
   case'limparFotos':S.limpDias=parseInt($('#limpDias')?.value)||90;if(a.dataset.ok){limparFotos()}else{S.limpConf=true;renderAll()}break;
   case'limparCanc':S.limpConf=false;renderAll();break;
   case'audFiltrar':S.audLista=null;S.audLim=100;renderAll();break;
   case'audLimpar':S.audF={q:'',acao:'',onde:'',de:'',ate:''};S.audLista=null;S.audLim=100;renderAll();break;
   case'audMais':S.audLim=(S.audLim||100)+100;renderAll();break;
   case'alMais':S.alLim=(S.alLim||30)+50;renderAll();break;
   case'audRelatorio':audRelatorio();break;
   case'audVisto':{const ids=(S.alertas||[]).filter(x=>!x.visto_em).map(x=>x.id);try{await window.AtelieDB.marcarAlertas(ids);S.alertas=null;S.alertasN=0;await carregarAlertas();toast('Alertas marcados como vistos.');renderAll()}catch(e){toast('Não foi possível marcar: '+(e.message||e))}break}
   case'impLimpar':S.nfImport=[];renderAll();break;
   case'impOK':{const r=S.nfImport[+a.dataset.k];if(!r.osId){toast('Escolha a OS.');break}if(await marcarNF(r.osId,r.numero,r.arquivo)){r.ok=true;renderAll();toast('Nota marcada.')}break}
   case'nfLote':{const ids=Object.keys(S.nfSel||{}).filter(k=>S.nfSel[k]&&S.os[k]?.nf?.status!=='emitida');let n=0;for(const id of ids){if(await marcarNF(id,(S.nfNum?.[id]||'').trim(),null))n++}S.nfSel={};toast(`${n} nota(s) marcada(s) como emitida(s).`);break}
   case'copiarNF':{try{await navigator.clipboard.writeText(discrNF(S.os[a.dataset.id]));toast('Texto copiado. Cole na discriminação da nota.')}catch(_){toast('Não foi possível copiar.')}break}
   case'pipeIr':{const e=a.dataset.e;if(e==='cliente'){S.painelF='pronto';renderAll();requestAnimationFrame(()=>$('#pnLista')?.scrollIntoView({behavior:'smooth',block:'start'}));break}location.hash=viewsDoPapel().some(v=>v[0]==='producao')?'#producao':'#ordens';break}
   case'painelF':S.painelF=a.dataset.f;renderAll();requestAnimationFrame(()=>{const l=$('#pnLista');if(!l)return;l.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});l.classList.remove('pisca');void l.offsetWidth;l.classList.add('pisca')});break;
   case'ordSort':{const k=a.dataset.k;const cur=S.ordSort||{k:'entrada',d:-1};const txt=['cliente','unidade','situacao','nicho'].includes(k);S.ordSort=cur.k===k?{k,d:-cur.d}:{k,d:txt?1:-1};renderAll();break}
   case'relP':S.relP=a.dataset.p;renderAll();break;
   case'sinoFechar':S.sinoAberto=false;renderSino();break;
   case'sinoAba':S.sinoAba=a.dataset.k;renderSino();break;
   case'sinoTodas':lerSino([],true);break;
   case'sinoLer':lerSino([+a.dataset.id]);break;
   case'sinoConfig':S.sinoAberto=false;renderSino();S.modal={t:'notif'};S.ntMsg='';S.ntPrefs=null;renderModal();estadoPush();carregarPrefsNotif();break;
   case'salvarPrazosNotif':{const n={};for(const k of Object.keys(PRAZOS_NOTIF)){const v=parseInt($('#np_'+k)?.value);if(!(v>0)){toast('Preencha todos os prazos com números.');return}n[k]=v}
     if(n.prontoEscala<n.prontoAviso||n.transitoEscalaH<n.transitoH){toast('O prazo para escalar precisa ser maior ou igual ao do primeiro aviso.');return}
     if(await w('cfg/geral',{...(S.cfg||{}),notif:n}))toast('Prazos salvos. Valem a partir da próxima conferência (até 15 min).');break}
   case'jornadaCSV':jornadaCSV();break;
   case'lote':moverLote(a.dataset.un,a.dataset.e);break;
   case'confNicho':pdfNichos(a.dataset.un).catch(e=>{console.error(e);toast('Não foi possível gerar a lista.')});break;
   case'romaneio':pdfRomaneio(a.dataset.un,a.dataset.e).catch(()=>toast('Não foi possível gerar o romaneio.'));break;
   case'renCat':{const box=a.closest('[data-catbox]');const c=a.dataset.c;box.innerHTML=`<div class="row" style="flex:1"><input id="renCatIn" value="${esc(c)}" style="max-width:320px"><button class="btn s p" data-act="renCatOK" data-c="${esc(c)}">Salvar nome</button><button class="btn s" data-act="cfgTab" data-t="servicos">Cancelar</button></div>`;$('#renCatIn').focus();break}
   case'renCatOK':{const c=a.dataset.c;const nv=($('#renCatIn')?.value||'').trim();if(!nv){toast('Informe o nome.');break}if(nv===c){renderAll();break}
     const ids=Object.values(S.serv).filter(s=>s.cat===c).map(s=>s.id);for(const id of ids){if(!await w('servicos/'+id,{cat:nv},'update'))break}toast(`Categoria renomeada (${ids.length} serviço(s)).`);break}
   case'addFer':{const v=$('#ferNovo')?.value;if(!v){toast('Escolha a data.');break}const f=new Set(S.unidForm.feriados||[]);f.add(v);S.unidForm.feriados=[...f].sort();renderModal();break}
   case'rmFer':S.unidForm.feriados=(S.unidForm.feriados||[]).filter(d=>d!==a.dataset.d);renderModal();break;
   case'copyFer':{const o=S.unid[$('#ferCopia')?.value];if(!o)break;const f=new Set([...(S.unidForm.feriados||[]),...(o.feriados||[])]);S.unidForm.feriados=[...f].sort();renderModal();toast(`Dias de ${o.nome} copiados.`);break}
   case'salvarServ':{const id=a.dataset.id;const tr=a.closest('tr');const g=k=>tr.querySelector(`[data-sf="${k}"]`);const s=clone(S.serv[id]);
     s.nome=g('nome').value.trim()||s.nome;s.cat=g('cat').value||s.cat;{const pm=g('pmodo').value;const nv=parseInt(g('sla').value)||0;if(pm===''){s.sla=nv;delete s.ciclo}else{s.ciclo={dia:+pm,dias:nv||8};s.sla=Math.max(1,Math.ceil((nv||8)*6/7))}}s.ativo=g('ativo').checked;{const cm=parseBRL(g('custoMat').value||'0');if(cm>0)s.custoMat=cm;else delete s.custoMat}const pv=g('preco').value.trim();
     if(pv){const desde=g('desde').value||hoje();s.hist=(s.hist||[]).filter(h=>h.desde!==desde).concat([{desde,preco:parseBRL(pv)}]).sort((x,y)=>x.desde<y.desde?-1:1)}
     delete s.id;if(await w('servicos/'+id,s))toast('Serviço salvo.');break}
   case'prodModo':S.prodModo=a.dataset.m;renderAll();break;
   case'lsGrp':S.listaGrp=a.dataset.g;renderAll();break;
   case'lsFeito':lsFeito(a.dataset.os,+a.dataset.i,a.dataset.c);break;
   case'lsPronto':{const o=S.os[a.dataset.os];if(o)await moverItem(o.id,+a.dataset.i,'pronto');toast('Par marcado como pronto.');break}
   case'lsPdf':pdfLista(a.dataset.g);break;
   case'oeAbrir':{const o=S.os[S.modal.id];if(!podeEditarOS(o))break;iniciarEdOS(o);S.prevEd=null;renderModal();setTimeout(()=>document.querySelector('.os-ed')?.scrollIntoView({behavior:'smooth',block:'start'}),30);break}
   case'oeSair':S.osEd=null;renderModal();break;
   case'oeSalvar':salvarEdOS();break;
   case'oeLacreConf':if(S.osEd){S.osEd.lacreConf=S.osEd.lacreSig;salvarEdOS()}break;
   case'oeLacreNao':if(S.osEd){S.osEd.avisoLacre='';renderModal();setTimeout(()=>document.querySelector('[data-oei=lacre]')?.focus(),30)}break;
   case'lacreConf':S.nf.lacreConf=S.nf.lacreSig;salvarNova();break;
   case'lacreNao':S.nf.avisoLacre='';refreshNova();setTimeout(()=>document.querySelector('[data-it=lacre]')?.focus(),30);break;
   case'oeRm':{const e=S.osEd;if(!e||papel()!=='dono')break;e.itens[i].servicos.splice(+a.dataset.k,1);renderModal();break}
   case'oeRmNovo':{const e=S.osEd;if(!e)break;e.itens[i].novos.splice(+a.dataset.k,1);renderModal();break}
   case'ordServ':case'ordCat':{const l=Object.values(S.serv).sort((a,b)=>(a.ordem||0)-(b.ordem||0));const cats=[...new Set(l.map(x=>x.cat))];const d=+a.dataset.d;
     let grupos=cats.map(c=>l.filter(x=>x.cat===c));
     if(act==='ordCat'){const k=cats.indexOf(a.dataset.c),j=k+d;if(k<0||j<0||j>=grupos.length)break;[grupos[k],grupos[j]]=[grupos[j],grupos[k]]}
     else{const sv=S.serv[a.dataset.id];const g=grupos[cats.indexOf(sv?.cat)];const k=g?g.findIndex(x=>x.id===sv.id):-1,j=k+d;if(k<0||j<0||j>=g.length)break;[g[k],g[j]]=[g[j],g[k]]}
     const nova=grupos.flat();const muda=nova.map((x,i)=>[x,i+1]).filter(([x,o])=>x.ordem!==o);
     let ok=true;for(const [x,o] of muda){if(!await w('servicos/'+x.id,{ordem:o},'update')){ok=false;break}}if(ok)toast('Ordem atualizada.');break}
   case'addServ':{const g=k=>document.querySelector(`[data-ns="${k}"]`).value.trim();if(!g('nome')){toast('Informe o nome.');break}const pv=g('preco');const cat=g('catSel')==='__nova'?g('catNova'):g('catSel');if(!cat){toast('Informe a categoria.');break}
     const ordem=Math.max(0,...Object.values(S.serv).map(s=>s.ordem||0))+1;
     if(await w('servicos/s'+rid(),{cat,nome:g('nome'),sla:parseInt(g('sla'))||0,ativo:true,ordem,hist:pv?[{desde:hoje(),preco:parseBRL(pv)}]:[]}))toast('Serviço adicionado.');break}
   case'editUnid':{const u=a.dataset.id?clone(S.unid[a.dataset.id]):{_novo:true,nome:'',tipo:'box',local:true,enviarPadrao:false,sigla:'',cor:'#1f6fd1',sabado:true,domingo:false,ativa:true,feriados:[]};
     const sq=a.dataset.id?await S.db.doc('seq/'+a.dataset.id).get().catch(()=>null):null;u.proximo=sq?.exists?sq.data().proximo:1;u.horario=clone(u.horario||horarioPadrao(u));if(!u.sigla)u.sigla=siglaDe(u);u.feriados=[...(u.feriados||[])];S.unidForm=u;S.modal={t:'unid'};renderModal();break}
   case'salvarUnid':{const u=S.unidForm;if(!u.nome?.trim()){toast('Informe o nome.');break}
     if(u.horario.some(x=>x.aberto&&x.abre&&x.fecha&&x.fecha<=x.abre)){toast('Horário de fechamento antes da abertura.');break}
     const sg=(u.sigla||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(u.tipo!=='central'&&(sg.length<2||sg.length>4)){toast('Sigla da loja: de 2 a 4 letras ou números.');break}
     if(sg&&Object.values(S.unid).some(x=>x.id!==u.id&&siglaDe(x)===sg)){toast('Essa sigla já é usada por outra unidade.');break}
     const id=u._novo?('u'+rid()):u.id;const ordem=u._novo?Object.keys(S.unid).length+1:(u.ordem||0);
     const doc={nome:u.nome.trim(),tipo:u.tipo,enviarPadrao:!!u.enviarPadrao,local:!u.enviarPadrao,sigla:sg,cor:u.cor||'#f7c531',cnpj:(u.cnpj||'').trim(),im:(u.im||'').trim(),nfCod:(u.nfCod||'').trim(),nfAliq:String(u.nfAliq||'').trim().replace(',','.'),nfPrazo:String(u.nfPrazo??'').trim()===''?'':String(parseInt(u.nfPrazo)||0),nfTexto:(u.nfTexto||'').trim(),endereco:u.endereco||'',telefone:digits(u.telefone),prefixo:sg?sg+'-':'',horario:u.horario,sabado:!!u.horario[6].aberto,domingo:!!u.horario[0].aberto,ativa:u.ativa!==false,feriados:[...new Set(u.feriados||[])].sort(),ordem};
     if(await w('unidades/'+id,doc)){const px=parseInt(u.proximo);if(px>0)await w('seq/'+id,{proximo:px});fecharModal();toast('Unidade salva.')}break}
   case'addTx':{const l=clone(taxas());l.push({id:'f'+rid(),nome:'Nova forma',pct:0});await w('cfg/geral',{...(S.cfg||{}),taxas:l});break}
   case'rmTx':{const l=clone(taxas());l.splice(i,1);await w('cfg/geral',{...(S.cfg||{}),taxas:l});break}
   case'salvarTx':{const l=clone(taxas());document.querySelectorAll('[data-tx]').forEach(el=>{const k=+el.dataset.i;if(el.dataset.tx==='nome')l[k].nome=el.value.trim()||l[k].nome;else l[k].pct=parseFloat(el.value.replace(',','.'))||0});if(await w('cfg/geral',{...(S.cfg||{}),taxas:l}))toast('Taxas salvas.');break}
   case'msgSel':S.msgSel=a.dataset.id;S.msgForm=null;renderAll();break;
   case'msgNovo':S.msgSel='_novo';S.msgForm=null;renderAll();setTimeout(()=>$('#mfNome')?.focus(),50);break;
   case'msgSalvar':await salvarModelo();break;
   case'msgPadrao':{const t=$('#mfTexto');if(t){t.value=S.msgForm._id==='entrada'?MSG_ENTRADA:MSG_PRONTO;S.msgForm.texto=t.value;$('#mfPrev').innerHTML=previaMsg(t.value);toast('Texto padrão restaurado. Clique em Salvar para manter.')}break}
   case'msgExcluir':{if(!a.dataset.ok){a.dataset.ok='1';a.textContent='Confirmar exclusão';break}const c=S.cfg||{};if(await w('cfg/geral',{...c,modelos:(c.modelos||[]).filter(m=>m.id!==S.msgForm._id)})){S.msgSel='entrada';S.msgForm=null;toast('Modelo excluído.');renderAll()}break}
   case'insVar':{const t=$('#mfTexto');if(!t)break;const v=a.dataset.v;const st=t.selectionStart??t.value.length,en=t.selectionEnd??st;t.setRangeText(v,st,en,'end');t.focus();t.dispatchEvent(new Event('input',{bubbles:true}));break}
   case'copiarModelo':{const o=S.os[S.modal?.id];const m=(S.cfg?.modelos||[]).find(x=>x.id===a.dataset.id);if(o&&m){try{await navigator.clipboard.writeText(montarMsg(m.texto,o));toast('Mensagem copiada.')}catch(_){toast('Não foi possível copiar.')}}break}
   case'salvarMsg':if(await w('cfg/geral',{...(S.cfg||{}),msgEntrada:$('#msgEntrada').value,msgPronto:$('#msgPronto').value}))toast('Mensagens salvas.');break;
   case'abrirNotif':S.modal={t:'notif'};S.ntMsg='';S.ntPrefs=null;renderModal();estadoPush();carregarPrefsNotif();break;
   case'ativarPush':ativarPush();break;
   case'desativarPush':desativarPush();break;
   case'testePush':testePush();break;
   case'verAviso':S.avisoSel=+a.dataset.id;renderAll();break;
   case'recarregarAvisos':S.avisosLista=null;renderAll();break;
   case'pfTirarFoto':salvarFoto('');break;
   case'abrirAvisos':abrirAvisos();break;
   case'tema':{const t=a.dataset.t;document.documentElement.dataset.theme=t;try{localStorage.setItem('atelie-tema',t)}catch(e){}renderAll();renderModal();break}
   case'verSenha':{const inp=$('#'+a.dataset.id);if(inp){const v=inp.type==='password';inp.type=v?'text':'password';a.setAttribute('aria-label',v?'Ocultar senha':'Mostrar senha');a.classList.toggle('on',v)}break}
   case'sideMini':{const m=!document.body.classList.contains('sidemini');document.body.classList.toggle('sidemini',m);try{localStorage.setItem('atelie-side',m?'mini':'')}catch(e){}break}
   case'minhaSenha':S.modal={t:'senha'};S.snMsg='';renderModal();setTimeout(()=>$('#snAtual')?.focus(),50);break;
   case'sair':sairAgora();break;
   case'abrirAjuda':abrirAjuda();break;
   case'ajTemas':$('#ajArvore')?.classList.toggle('fechada');break;
   case'focarBusca':{const b=$('#busca');if(b){b.focus();b.scrollIntoView({block:'center'})}break}
   case'abrirNFE':S.nfeNum='';S.modal={t:'nfe',id:a.dataset.id};renderModal();break;
   case'copiarCampo':{try{await navigator.clipboard.writeText(a.dataset.v||'');const t=a.textContent;a.textContent='Copiado ✓';a.classList.add('ok');setTimeout(()=>{a.textContent=t;a.classList.remove('ok')},1400)}catch(_){toast('Não foi possível copiar.')}break}
   case'nfeOK':{const id=a.dataset.id;const num=($('#nfeNum')?.value||'').trim();if(!num){toast('Informe o número da nota.');$('#nfeNum')?.focus();break}
     a.disabled=true;let arq=null;const f=$('#nfeArq')?.files?.[0];if(f&&S.assets){try{const up=await S.assets.upload(f);arq={id:up.id,nome:f.name}}catch(e){toast('Arquivo não anexado; a nota foi registrada sem ele.')}}
     if(await marcarNF(id,num,arq)){S.modal=null;renderModal();toast(`Nota ${num} registrada na ${S.os[id]?.numFmt||'OS'}.`)}else a.disabled=false;break}
   case'cliOrd':S.cliOrd=a.dataset.k;S.cliSort=null;S.cliLim=60;renderAll();break;
   case'cliSort':{const k=a.dataset.k;const PRE={recentes:{k:'ultima',d:-1},os:{k:'os',d:-1},valor:{k:'total',d:-1},nome:{k:'nome',d:1},sumidos:{k:'ultima',d:1}};const cur=S.cliSort||PRE[S.cliOrd||'recentes']||PRE.recentes;const txt=['nome','tel','loja'].includes(k);S.cliSort=cur.k===k?{k,d:-cur.d}:{k,d:txt?1:-1};if(S.cliOrd!=='sumidos')S.cliOrd='livre';S.cliLim=60;renderAll();break}
   case'cliMais':S.cliLim=(S.cliLim||60)+60;renderAll();break;
   case'cliEditar':S.cliEd=S.modal?.tel;S.cliErr='';renderModal();break;
   case'cliCancelar':S.cliEd=null;renderModal();break;
   case'verOS':abrirOS(a.dataset.os);break;
   case'relEvo':S.relEvo=a.dataset.k;renderAll();break;
   case'pagModo':if(S.nf){S.nf.pagModo=a.dataset.m;if(a.dataset.m!=='parcial')S.nf.pagar='';refreshNova();salvarRascunho?.()}break;
   case'abrirMais':S.modal={t:'mais'};renderModal();break;
   case'fecharMais':S.modal=null;renderModal();break;
   case'addMarca':{const nm=($('#novaMarca')?.value||'').trim();if(!nm)break;const sl=slugMarca(nm);if(!sl)break;if(S.marcas?.[sl]){toast('Essa marca já existe.');break}if(await w('marcas/'+sl,{nome:nm,ativo:true,criadoPor:S.uid,em:new Date().toISOString()}))toast('Marca adicionada.');break}
   case'renMarca':{const k=a.dataset.k;const m=S.marcas[k];const nm=prompt('Nome da marca',m.nome);if(nm&&nm.trim()&&nm.trim()!==m.nome)await w('marcas/'+k,{nome:nm.trim()},'update');break}
   case'offMarca':await w('marcas/'+a.dataset.k,{ativo:false},'update');break;
   case'onMarca':await w('marcas/'+a.dataset.k,{ativo:true},'update');break;
   case'eqAba':S.eqAba=a.dataset.k;S.eqForm=null;renderAll();break;
   case'eqSemNav':{const d=+a.dataset.d;S.eqSem=d?somaDias(S.eqSem||sextaDe(hoje()),d):sextaDe(hoje());S.eqSt={};renderAll();break}
   case'eqSoSem':S.eqSoSem=a.checked;renderAll();break;
   case'eqNovo':S.eqForm={nome:'',funcao:'',unidade:Object.values(S.unid).sort((x,y)=>(x.ordem||0)-(y.ordem||0))[0]?.id||'',usuario:'',tipo:'producao',pct:'',valor:'',cats:[],desde:somaDias(sextaDe(hoje()),-6),ativo:true};renderAll();setTimeout(()=>$('#eqForm')?.scrollIntoView({behavior:'smooth'}),50);break;
   case'eqEditar':{const e=S.equipe[a.dataset.id];if(!e)break;const r=regraDe(e,'9999-12-31');S.eqForm={id:e.id,nome:e.nome,funcao:e.funcao||'',unidade:e.loja||e.unidade||'',usuario:e.usuario||'',tipo:r.tipo||'nenhum',pct:r.pct!=null?String(r.pct).replace('.',','):'',valor:r.valor?fmtIn(r.valor):'',cats:r.cats||[],desde:r.desde||hoje(),ativo:e.ativo!==false};renderAll();setTimeout(()=>$('#eqForm')?.scrollIntoView({behavior:'smooth'}),50);break}
   case'eqCancelar':S.eqForm=null;renderAll();break;
   case'eqSalvar':{if(papel()!=='dono')break;const f=S.eqForm;if(!f)break;if(f.nome.trim().length<2){toast('Informe o nome.');break}
     const pct=parseFloat(String(f.pct).replace(',','.'));if(f.tipo==='producao'&&!(pct>0&&pct<=100)){toast('Informe o percentual (ex.: 35).');break}if(f.tipo==='producao'&&!f.cats.length){toast('Marque as categorias que entram no percentual.');break}
     const val=parseBRL(f.valor);if(f.tipo==='semanal'&&!val){toast('Informe o valor por semana.');break}if(!f.desde){toast('Informe a partir de quando vale a regra.');break}
     const regra={desde:f.desde,tipo:f.tipo,...(f.tipo==='producao'?{pct,cats:f.cats}:{}),...(f.tipo==='semanal'?{valor:val}:{})};
     const id=f.id||rid()+rid();const at=f.id?S.equipe[f.id]:null;const regras=(at?.regras||[]).filter(r=>r.desde!==f.desde).concat([regra]).sort((x,y)=>x.desde<y.desde?-1:1);
     if(await w('equipe/'+id,{nome:f.nome.trim(),funcao:f.funcao.trim(),loja:f.unidade,usuario:f.usuario||'',ativo:!!f.ativo,regras,atualizado:new Date().toISOString(),por:S.uid})){S.eqForm=null;toast('Pessoa salva.');renderAll()}break}
   case'eqCfgSalvar':{if(papel()!=='dono')break;const g=k=>document.querySelector(`[data-eqc="${k}"]`)?.value;const eq={momento:g('momento'),base:g('base'),confirmado:g('confirmado')==='1'};
     if(await w('cfg/geral',{...(S.cfg||{}),equipe:eq})){toast('Regra salva.');renderAll()}break}
   case'eqFechar':{const p=papel();if(p!=='dono'&&p!=='gerente')break;const F=S.eqSem;if(S.fechsem?.[F]?.fechado)break;
     if(hoje()<F){toast('A semana só pode ser fechada a partir da sexta, '+br(F)+'.');break}const calc=calcSemana(F);const st=S.eqSt||{};const ini=somaDias(F,-6);
     const linhas=calc.map(l=>{const s2=st[l.e.id]||{pagar:true,motivo:''};return {eq:l.e.id,nome:l.e.nome,unidade:l.e.loja||l.e.unidade||'',regra:txtRegra(l.r),tipo:l.r.tipo,prod:l.prod,valor:l.valor,pagar:!!s2.pagar&&l.valor>0,motivo:s2.pagar?'':(s2.motivo||'').trim(),servicos:l.ss.map(x=>x.o.id+'|'+x.k)}});
     if(linhas.some(l=>!l.pagar&&l.valor>0&&!l.motivo)){toast('Escreva o motivo de quem não vai receber.');break}
     const pagar=linhas.filter(l=>l.pagar);const unid0=Object.values(S.unid)[0]?.id;if(pagar.some(l=>fechado(l.unidade||unid0,F.slice(0,7)))){toast('O mês dessa sexta está fechado no Financeiro.');break}
     if(!a.dataset.ok){a.dataset.ok='1';a.textContent=`Confirmar: lançar ${brl(pagar.reduce((x,l)=>x+l.valor,0))}`;break}
     const agora=new Date().toISOString();const despIds=[];
     for(const l of pagar){const id=`fs-${F}-${l.eq}`;if(await w('desp/'+id,{unidade:l.unidade||unid0,data:F,venc:F,pagoEm:F,status:'pago',cat:'Pessoal',desc:`${l.nome} · ${l.regra} · semana ${br(ini)} a ${br(F)}`,valor:l.valor,forma:'pix',natureza:'despesa',tipo:'avulsa',origem:'fechsem',semana:F,por:S.uid,criado:agora}))despIds.push(id);else break}
     if(despIds.length!==pagar.length){toast('Não foi possível lançar todos os pagamentos. Tente de novo.');break}
     if(await w('fechsem/'+F,{fim:F,ini,fechado:true,em:agora,por:S.uid,linhas,despIds,log:[...(S.fechsem?.[F]?.log||[]),{acao:'fechada',em:agora,por:S.uid}]})){S.eqSt={};toast('Semana fechada e pagamentos lançados.')}break}
   case'eqReabrir':{if(papel()!=='dono')break;const F=S.eqSem;const fs=S.fechsem?.[F];if(!fs)break;if(!a.dataset.ok){a.dataset.ok='1';a.textContent='Confirmar: apagar os pagamentos lançados e reabrir';break}
     for(const id of fs.despIds||[])await w('desp/'+id,null,'delete');const agora=new Date().toISOString();
     if(await w('fechsem/'+F,{...fs,id:undefined,fechado:false,despIds:[],log:[...(fs.log||[]),{acao:'reaberta',em:agora,por:S.uid}]}))toast('Semana reaberta.');break}
   case'salvarPerm':{const f=S.permForm;if(!f)break;const perm=Object.fromEntries(PAPEIS_PERM.map(([k])=>[k,[...f[k]]]));if(PAPEIS_PERM.some(([k])=>!perm[k].length)){toast('Cada perfil precisa de pelo menos uma tela.');break}
     if(await w('cfg/geral',{...(S.cfg||{}),permissoes:perm})){S.permForm=null;toast('Permissões salvas.');renderAll()}break}
   case'permPadrao':{S.permForm=Object.fromEntries(PAPEIS_PERM.map(([k])=>[k,new Set(PERM_PAD[k])]));renderAll();break}
   case'salvarGeral':if(await w('cfg/geral',{...(S.cfg||{}),cnpj:$('#gCnpj').value.trim(),instagram:$('#gInsta').value.trim(),condicoes:$('#gCond').value,lacreManual:!!$('#gLacre')?.checked,etqAuto:!!$('#gEtqAuto')?.checked}))toast('Dados salvos.');break;
   case'verSenhaUsu':{const el=document.querySelector('[data-un=senha]');if(el){S.usuNovo=S.usuNovo||{};S.usuNovo.senha=el.value}S.usuVer=!S.usuVer;renderAll();break}
   case'criarUsu':{const f=S.usuNovo||(S.usuNovo={});document.querySelectorAll('[data-un]').forEach(el=>f[el.dataset.un]=el.value);f.unidades=[...document.querySelectorAll('[data-unl]:checked')].map(x=>x.value);f.nome=f.nome||'';f.email=f.email||'';f.senha=f.senha||'';if(f.nome.trim().length<2){toast('Informe o nome.');break}if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())){toast('Confira o e-mail.');break}if(f.papel==='atendente'&&!f.unidades.length){toast('Marque pelo menos uma loja da atendente.');break}
     {const r=senhaFraca(f.senha);if(r){toast(r);break}}
     S.usuCriando=true;renderAll();try{await chamarServidor({acao:'criarUsuario',nome:f.nome,email:f.email,papel:f.papel,unidades:['atendente','gerente'].includes(f.papel)?f.unidades:[],senha:f.senha});S.usuCriado={titulo:'Acesso criado para '+f.nome.trim(),email:f.email.trim().toLowerCase()};S.usuNovo=null;S.usuVer=false}catch(e){toast(e.message)}S.usuCriando=false;renderAll();break}
   case'novaSenhaUsu':S.usuSenhaId=S.usuSenhaId===a.dataset.id?null:a.dataset.id;renderAll();setTimeout(()=>document.getElementById('ns_'+a.dataset.id)?.focus(),50);break;
   case'novaSenhaOk':{const id=a.dataset.id;const v=document.getElementById('ns_'+id)?.value||'';const r=senhaFraca(v);if(r){toast(r);break}const u=S.usu[id];a.disabled=true;
     try{await chamarServidor({acao:'novaSenhaUsuario',id,senha:v});S.usuSenhaId=null;S.usuCriado={titulo:'Nova senha provisória definida para '+(u?.nome||''),email:u?.email||''};renderAll()}catch(e){a.disabled=false;toast(e.message)}break}
   case'copiarSenhaProv':{try{await navigator.clipboard.writeText(S.usuCriado?.senha||'');toast('Senha copiada.')}catch(e){toast('Não foi possível copiar. Anote a senha.')}break}
   case'fecharSenhaProv':S.usuCriado=null;renderAll();break;
   case'salvarUsu':{const tr=a.closest('tr');const pp=tr.querySelector('[data-uu="papel"]').value;const ls=[...tr.querySelectorAll('[data-uul]:checked')].map(x=>x.value);
     if(pp==='atendente'&&!ls.length){toast('Marque pelo menos uma loja da atendente.');break}const un=['atendente','gerente'].includes(pp)?ls:[];
     if(await w('usuarios/'+a.dataset.id,{papel:pp,unidade:un[0]||'',unidades:un})){if(S.usuPapelTmp)delete S.usuPapelTmp[a.dataset.id];toast('Acesso atualizado.')}break}
   case'entrar':case'criarConta':case'esqueci':case'novaSenha':login(act);break;
   case'lgModo':S.lgModo=a.dataset.m;S.lgMsg='';renderAll();break;
   case'addUsu':{const pp=$('#usuPapel').value,uu=$('#usuUnid').value;if(pp==='atendente'&&!uu){toast('Escolha a unidade do atendente.');break}if(await w('usuarios/'+a.dataset.id,{papel:pp,unidade:pp==='atendente'?uu:''})){toast('Usuário cadastrado.')}break}
   case'rmUsu':if(a.dataset.ok){await w('usuarios/'+a.dataset.id,null,'delete')}else{a.dataset.ok='1';a.textContent='Confirmar?'}break;
  }});
document.addEventListener('input',e=>{const t=e.target;const d=t.dataset;const val=t.type==='checkbox'?t.checked:t.value;
  if(d.nf!==undefined){S.nf[d.nf]=val;if(d.nf==='nome'){const bn=$('#barNova');if(bn)bn.innerHTML=htmlBarNova()}if(['desconto','pagar'].includes(d.nf))refreshTot();if(d.nf==='tel')procurarCliente(val)}
  else if(d.it!==undefined){S.nf.itens[+d.i][d.it]=val}
  else if(d.man!==undefined){const s=S.nf.itens[+d.i].servicos.find(x=>x.sid===d.man);if(s){s.valorTxt=val;refreshTot()}}
  else if(d.pf!==undefined)S.payForm[d.pf]=val;
  else if(d.oe!==undefined){if(S.osEd)S.osEd[d.oe]=val}
  else if(d.oei!==undefined){if(S.osEd)S.osEd.itens[+d.i][d.oei]=val}
  else if(d.oep!==undefined){if(S.osEd){S.osEd.itens[+d.i].servicos[+d.oep].preco=parseBRL(val);const o=S.os[S.modal?.id];const tb=document.querySelector('.os-ed .os-tot');if(o&&tb){const t=edTotais(o);tb.children[3].textContent=brl(t.total)}}}
  else if(d.oem!==undefined){if(S.osEd){S.osEd.itens[+d.i].novos[+d.oem].valorTxt=val;const o=S.os[S.modal?.id];const tb=document.querySelector('.os-ed .os-tot');if(o&&tb){const t=edTotais(o);tb.children[3].textContent=brl(t.total)}}}
  else if(d.imp!==undefined){S.nfImport[+d.k][d.imp]=val}
  else if(d.nfnum!==undefined){(S.nfNum=S.nfNum||{})[d.nfnum]=val}
  else if(d.vf!==undefined){S.vendaForm[d.vf]=val}
  else if(d.sx!==undefined)S.saidaForm[d.sx]=val;
  else if(d.audf!==undefined){(S.audF=S.audF||{})[d.audf]=val}
  else if(d.eq!==undefined){if(S.eqForm){S.eqForm[d.eq]=d.eq==='ativo'?val==='1':val;if(d.eq==='tipo')renderAll()}}
  else if(d.eqmot!==undefined){const st=S.eqSt||(S.eqSt={});st[d.eqmot]={...(st[d.eqmot]||{pagar:false}),motivo:val}}
  else if(d.df!==undefined){S.despForm[d.df]=val;if(['tipo','natureza','situacao'].includes(d.df))renderAll();else{const pv=$('#dfPrev');if(pv)pv.textContent=prevDesp(S.despForm)}}
  else if(d.pg!==undefined){if(S.pagForm)S.pagForm[d.pg]=val}
  else if(d.hr!==undefined){const x=S.unidForm.horario[+d.w];if(d.hr==='aberto'){x.aberto=t.checked;renderModal()}else x[d.hr]=val}
  else if(d.ns==='catSel'){const b=$('#nsNovaBox');if(b)b.style.display=val==='__nova'?'':'none'}
  else if(d.uf!==undefined){S.unidForm[d.uf]=['local','ativa','enviarPadrao'].includes(d.uf)?val==='1':val}
  else if(t.id==='mfAtivo'){t.closest('.chk')?.classList.toggle('on',t.checked)}
  else if(t.id==='mfTexto'||t.id==='mfNome'||t.id==='mfDesc'){if(S.msgForm){S.msgForm[{mfTexto:'texto',mfNome:'nome',mfDesc:'desc'}[t.id]]=val}if(t.id==='mfTexto'){const pv=$('#mfPrev');if(pv)pv.innerHTML=previaMsg(val)}}
  else if(t.id==='cliQ'){S.cliQ=val;S.cliLim=60;clearTimeout(S.clq);S.clq=setTimeout(()=>{const pos=t.selectionStart;renderAll();const n2=$('#cliQ');if(n2){n2.focus();n2.setSelectionRange(pos,pos)}},250)}
  else if(t.id==='cfgQ'){S.cfgQ=val;clearTimeout(S.cq);S.cq=setTimeout(()=>{const pos=t.selectionStart;renderAll();const n2=$('#cfgQ');if(n2){n2.focus();n2.setSelectionRange(pos,pos)}},250)}
  else if(t.id==='lsQ'){S.listaQ=val;clearTimeout(S.lq);S.lq=setTimeout(()=>{const pos=t.selectionStart;renderAll();const n2=$('#lsQ');if(n2){n2.focus();n2.setSelectionRange(pos,pos)}},250)}
  else if(t.id==='ordQ'){S.ordQ=val;clearTimeout(S.oq);S.oq=setTimeout(()=>{const pos=t.selectionStart;renderAll();const n2=$('#ordQ');if(n2){n2.focus();n2.setSelectionRange(pos,pos)}},250)}
  else if(t.id==='usuBusca'){buscarUsu(val)}});
document.addEventListener('change',async e=>{const t=e.target;
  if(t.dataset.oeadd!==undefined){const ed=S.osEd;const sv=S.serv[t.value];if(ed&&sv){const pr=precoServ(sv);ed.itens[+t.dataset.oeadd].novos.push({sid:sv.id,nome:sv.nome,cat:sv.cat,sla:sv.sla||0,...(sv.ciclo?{ciclo:sv.ciclo}:{}),preco:pr,manual:pr==null,valorTxt:''});renderModal()}return}
  if(t.dataset.unl!==undefined){S.usuNovo=S.usuNovo||{};S.usuNovo.unidades=[...document.querySelectorAll('[data-unl]:checked')].map(x=>x.value);return}
  if(t.dataset.uu==='papel'){const id=t.closest('tr')?.dataset.usu;if(id){S.usuPapelTmp=S.usuPapelTmp||{};const tr=t.closest('tr');const td=tr.children[2];const u=S.usu[id];td.innerHTML=['atendente','gerente'].includes(t.value)?chkLojas('data-uul',lojasDoUsu(u),false):'<span class="note">todas</span>'}return}
  if(t.dataset.un){S.usuNovo=S.usuNovo||{};S.usuNovo[t.dataset.un]=t.value;if(t.dataset.un==='papel'){document.querySelectorAll('[data-un]').forEach(el=>S.usuNovo[el.dataset.un]=el.value);renderAll()}return}
  if(t.dataset.ntpref){const off=new Set(S.ntPrefs||[]);if(t.checked)off.delete(t.dataset.ntpref);else off.add(t.dataset.ntpref);S.ntPrefs=[...off];try{await window.AtelieDB.salvarPrefsNotif(S.uid,S.ntPrefs);toast('Preferência salva.')}catch(er){toast('Não foi possível salvar. Tente de novo.')}return}
  if(t.dataset.quem){const [oid,k]=t.dataset.quem.split('|');const o=S.os[oid];if(!o)return;const at=S.prod?.[oid]||{};const quem={...(at.quem||{})};if(t.value)quem[k]=t.value;else delete quem[k];
    if(await w('prod/'+oid,{unidade:o.unidade,quem,em:new Date().toISOString(),por:S.uid})){S.prod[oid]={id:oid,unidade:o.unidade,quem};}return}
  if(t.dataset.eqpagar){const st=S.eqSt||(S.eqSt={});st[t.dataset.eqpagar]={...(st[t.dataset.eqpagar]||{motivo:''}),pagar:t.checked};renderAll();return}
  if(t.dataset.eqcat&&S.eqForm){const c=t.dataset.eqcat;S.eqForm.cats=t.checked?[...new Set([...S.eqForm.cats,c])]:S.eqForm.cats.filter(x=>x!==c);return}
  if(t.id==='unitSel'){S.unitSel=t.value;try{localStorage.setItem('at_unit',t.value)}catch(_){}S.vendaForm=null;S.despForm=null;renderAll()}
  else if(t.id==='ordSt'){S.ordSt=t.value;renderAll()}
  else if(t.dataset.nfsel!==undefined){(S.nfSel=S.nfSel||{})[t.dataset.nfsel]=t.checked;renderAll()}
  else if(t.id==='nfTodas'){S.nfSel={};if(t.checked)Object.values(S.os).filter(o=>o.nf?.precisa&&o.nf.status!=='emitida'&&o.status!=='cancelada'&&(S.unitSel==='todas'||o.unidade===S.unitSel)).forEach(o=>S.nfSel[o.id]=true);renderAll()}
  else if(t.id==='nfFiles'&&t.files.length){importarNFs([...t.files])}
  else if(t.id==='finMes'&&t.value){S.finMes=t.value;t.blur();renderAll()}
  else if(t.id==='relMes'&&t.value){S.relMes=t.value;t.blur();renderAll()}
  else if((t.id==='relIni'||t.id==='relFim')&&t.value){S[t.id]=t.value;t.blur();renderAll()}
  else if(t.id==='caixaDia'&&t.value){S.caixaDia=t.value;t.blur();renderAll()}
  else if(t.dataset.nf==='unidade'){S.nf.unidade=t.value;S.nf.itens.forEach(it=>it.central=centralPadrao(t.value));refreshNova()}
  else if(t.dataset.it==='central'){refreshNova()}
  else if(t.dataset.uf==='cor'||t.dataset.uf==='sigla'){renderModal()}
  else if(t.dataset.nf==='nfPrecisa'){S.nf.nfPrecisa=t.checked;refreshNova()}
  else if(t.dataset.perm!==undefined){const f=S.permForm;if(f){t.checked?f[t.dataset.perm].add(t.dataset.tela):f[t.dataset.perm].delete(t.dataset.tela)}}
  else if(t.id==='devOn'){if(S.devolver){S.devolver.on=t.checked;const m=$('#motCanc')?.value||'';renderModal();const mi=$('#motCanc');if(mi)mi.value=m}}
  else if(t.id==='devForma'){if(S.devolver)S.devolver.forma=t.value}
  else if(t.dataset.nf==='usaTalao'){S.nf.usaTalao=t.checked;if(!t.checked)S.nf.numTalao='';refreshNova()}
  else if(t.dataset.nf==='retro'){S.nf.retro=t.checked;if(!t.checked){S.nf.dataRetro='';S.nf.motivoRetro=''}refreshNova()}
  else if(t.dataset.nf==='dataRetro'){S.nf.dataRetro=t.value;refreshTot()}
  else if(t.dataset.nf==='temDesc'){S.nf.temDesc=t.checked;if(!t.checked){S.nf.desconto='';S.nf.motivo=''}refreshNova()}
  else if(t.dataset.nf==='palmilha'||t.dataset.nf==='cadarco'){t.closest('.chk')?.classList.toggle('on',t.checked)}
  else if(t.dataset.vf==='item'){S.vendaForm.item=t.value;t.blur();renderAll()}
  else if(t.dataset.foto!==undefined){const i=+t.dataset.foto;const it=S.nf.itens[i];const files=[...t.files];if(!files.length)return;it.subindo=true;refreshNova();
    for(const f of files){try{const b=await comprimir(f);const r=await S.assets.upload(new File([b],'foto.jpg',{type:'image/jpeg'}));it.fotos.push(r.id)}catch(err){console.error(err);toast('Falha ao enviar uma foto.')}}
    it.subindo=false;refreshNova()}});
function buscar(q){q=(q||'').trim();if(!q)return;const Q2=q.toUpperCase();const vs=viewsDoPapel().map(x=>x[0]);
  const os=Object.values(S.os);let hit=os.find(o=>o.itens.some(it=>(it.lacre||'').toUpperCase()===Q2))||os.find(o=>(o.numFmt||'').toUpperCase()===Q2);
  if(!hit&&/^[A-Z0-9]{2,4}-\d{1,4}-\d+$/.test(Q2)){const [s,n]=Q2.split('-');hit=os.find(o=>o.numFmt===`${s}-${n.padStart(4,'0')}`)}
  if(hit){abrirOS(hit.id);$('#busca').value='';return}
  if(vs.includes('ordens')){S.ordQ=q;S.ordSt='todas';location.hash='ordens';renderAll()}else toast('Nada encontrado.')}
async function buscarUsu(q){if(!S.user)return;const r=await S.user.search(q);const el=$('#usuRes');if(!el)return;el.innerHTML='';
  r.forEach(p=>{const b=document.createElement('button');b.className='btn s';b.dataset.act='addUsu';b.dataset.id=p.id;b.textContent=`Cadastrar ${p.name}${p.email?' ('+p.email+')':''}`;el.appendChild(b)});
  if(!r.length&&q)el.innerHTML='<span class="note">Ninguém encontrado. A pessoa precisa estar na organização ou ter sido convidada para este sistema.</span>'}
document.addEventListener('focusin',e=>{if(e.target.id==='usuBusca')buscarUsu(e.target.value||'')});
document.addEventListener('keydown',e=>{if(e.target.id==='busca'&&e.key==='Enter'){buscar(e.target.value);return}if(e.key==='Escape'&&S.sinoAberto){S.sinoAberto=false;renderSino()}if(e.key==='Escape'&&S.modal)fecharModal();if((e.key==='Enter'||e.key===' ')&&e.target.matches('[role=button][data-act]')){e.preventDefault();e.target.click()}});
window.addEventListener('hashchange',()=>{S.pfMsg='';S.snMsg='';if(S.view==='nova')S.nfRendered=false;renderAll();window.scrollTo(0,0)});

/* ============ ajuda (?) ============ */
function mostrarTip(b){const t=$('#tip');t.textContent=b.dataset.help;t.hidden=false;const r=b.getBoundingClientRect();const w=t.offsetWidth,hh=t.offsetHeight;
  let x=r.left+r.width/2-w/2;x=Math.max(8,Math.min(x,innerWidth-w-8));let y=r.bottom+8;if(y+hh>innerHeight-8)y=r.top-hh-8;t.style.left=x+'px';t.style.top=y+'px'}
const esconderTip=()=>{$('#tip').hidden=true};
document.addEventListener('mouseover',e=>{const b=e.target.closest('.q');if(b)mostrarTip(b)});
document.addEventListener('mouseout',e=>{if(e.target.closest('.q'))esconderTip()});
document.addEventListener('focusin',e=>{const b=e.target.closest('.q');if(b)mostrarTip(b)});
document.addEventListener('focusout',e=>{if(e.target.closest('.q'))esconderTip()});
document.addEventListener('click',e=>{const b=e.target.closest('.q');if(b){e.stopPropagation();e.preventDefault();if($('#tip').hidden)mostrarTip(b);else esconderTip()}},true);
addEventListener('scroll',esconderTip,true);

/* ============ login ============ */
function vLogin(){const m=S.recuperar?'nova':(S.lgModo||'entrar');const msg=S.lgMsg?`<p class="${S.lgErro?'err':'warn'}" style="margin:0 0 14px">${esc(S.lgMsg)}</p>`:'';
  const tit={entrar:'Entrar',criar:'Criar acesso',esqueci:'Recuperar senha',nova:S.convite?'Crie sua senha':'Definir nova senha'}[m];
  const olho=id=>`<button type="button" class="lg-olho" data-act="verSenha" data-id="${id}" aria-label="Mostrar senha"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button>`;
  const campoSenha=(id,rot,ac)=>`<label class="lg-l">${rot}<span class="lg-pw"><input id="${id}" type="password" autocomplete="${ac}" minlength="8" required placeholder="••••••••">${olho(id)}</span></label>`;
  return `<div class="lg-wrap"><div class="lg-card">
   <img class="lg-logo" src="logo.jpg" alt="Ateliê do Tênis">
   ${m!=='entrar'?`<h2 class="lg-tit">${tit}</h2>`:''}
   ${m==='nova'&&S.convite?'<p class="note" style="margin:0 0 14px">Bem-vindo ao sistema do Ateliê do Tênis. Escolha uma senha com pelo menos 8 caracteres, com letras e números.</p>':''}
   ${m==='esqueci'?'<p class="note" style="margin:0 0 14px">Informe seu e-mail. Enviaremos um link para criar uma nova senha.</p>':''}
   ${msg}<form id="lgForm" data-m="${m}">
   ${m==='criar'?'<label class="lg-l">Seu nome<input id="lgNome" autocomplete="name" required></label>':''}
   ${m!=='nova'?'<label class="lg-l">E-mail<input id="lgEmail" type="email" autocomplete="email" inputmode="email" required placeholder="seu@email.com"></label>':''}
   ${m!=='esqueci'?campoSenha('lgSenha',m==='nova'?'Nova senha':'Senha',m==='entrar'?'current-password':'new-password'):''}
   ${m==='nova'?campoSenha('lgSenha2','Repita a nova senha','new-password'):''}
   <button class="lg-btn" type="submit">${m==='esqueci'?'Enviar link':tit}</button></form>
   ${m==='nova'?'':m==='entrar'?'<button class="lg-link" data-act="lgModo" data-m="esqueci">Esqueci minha senha</button>':'<button class="lg-link" data-act="lgModo" data-m="entrar">Voltar para entrar</button>'}
  </div>${seletorTema()}</div>`}
function temaAtual(){return document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}
function seletorTema(){const t=temaAtual();return `<div class="lg-tema" role="group" aria-label="Tema"><button type="button" data-act="tema" data-t="dark" class="${t==='dark'?'on':''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>Escuro</button><button type="button" data-act="tema" data-t="light" class="${t==='light'?'on':''}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>Claro</button></div>`}
const msgErro=e=>{const m=e?.message||'';if(/Cadastro fechado|Database error saving new user/i.test(m))return 'O cadastro é feito pelo administrador do Ateliê. Peça a ele para criar seu acesso.';if(/Invalid login/i.test(m))return 'E-mail ou senha incorretos.';if(/different from the old|should be different/i.test(m))return 'A nova senha precisa ser diferente da atual.';if(/not confirmed/i.test(m))return 'Confirme o e-mail pelo link que enviamos antes de entrar.';if(/already registered/i.test(m))return 'Este e-mail já tem acesso. Use "Esqueci a senha" se precisar.';if(/at least|Password should/i.test(m))return 'A senha precisa ter pelo menos 8 caracteres, com letras e números.';if(/rate limit/i.test(m))return 'Muitas tentativas. Aguarde alguns minutos.';return 'Não foi possível concluir: '+m};
async function login(act){const sb=window.SB;const g=id=>($('#'+id)?.value||'').trim();const volta=location.origin+location.pathname;S.lgErro=false;
  try{
    if(act==='entrar'){const {error}=await sb.auth.signInWithPassword({email:g('lgEmail'),password:$('#lgSenha').value});if(error)throw error}
    else if(act==='criarConta'){if(g('lgNome').length<2)throw {message:'Informe seu nome.'};const {error}=await sb.auth.signUp({email:g('lgEmail'),password:$('#lgSenha').value,options:{data:{nome:g('lgNome')},emailRedirectTo:volta}});if(error)throw error;S.lgModo='entrar';S.lgMsg='Acesso criado. Confirme pelo link enviado ao seu e-mail e depois entre com a senha.'}
    else if(act==='esqueci'){const {error}=await sb.auth.resetPasswordForEmail(g('lgEmail'),{redirectTo:volta});if(error)throw error;S.lgMsg='Se o e-mail estiver cadastrado, enviamos um link para criar nova senha.'}
    else if(act==='novaSenha'){if($('#lgSenha').value!==$('#lgSenha2').value)throw {message:'As duas senhas não são iguais.'};const {error}=await sb.auth.updateUser({password:$('#lgSenha').value});if(error)throw error;S.recuperar=false;S.convite=false;S.lgMsg='';toast('Senha salva.');history.replaceState(null,'',location.pathname);location.reload();return}
  }catch(e){S.lgErro=true;S.lgMsg=msgErro(e)}renderAll()}
document.addEventListener('submit',e=>{if(e.target.id==='lgForm'){e.preventDefault();const m=e.target.dataset.m;login({entrar:'entrar',criar:'criarConta',esqueci:'esqueci',nova:'novaSenha'}[m])}});
document.addEventListener('click',e=>{if(e.target.closest?.('#btAjuda')){abrirAjuda();return}if(e.target.closest?.('#btNotif')){abrirSino();return}if(e.target.id==='minhaConta2'){S.modal={t:'senha'};S.snMsg='';renderModal();return}if(e.target.id==='sair'||e.target.id==='sair2'||e.target.id==='sair3'){sairAgora()}if(e.target.id==='minhaConta'){S.modal={t:'senha'};S.snMsg='';renderModal();setTimeout(()=>$('#snAtual')?.focus(),50)}});
function htmlSenha(){const em=S.email||S.usu?.[S.uid]?.email||'';const msg=S.snMsg?`<p class="${S.snErro?'err':'warn'}">${esc(S.snMsg)}</p>`:'';
  const f=S.modal?.forcar;
  return `<h2>${f?'Crie sua senha pessoal':'Trocar minha senha'}</h2>${f?'<p class="warn">Você entrou com a senha provisória. Por segurança, crie agora uma senha só sua para continuar usando o sistema.</p>':''}<p class="note">${esc(em)}</p>${msg}<form id="snForm" style="max-width:380px">
   <label>Senha atual<input id="snAtual" type="password" autocomplete="current-password" required></label>
   <label style="margin-top:8px">Nova senha (mínimo 8 caracteres, com letras e números)<input id="snNova" type="password" autocomplete="new-password" minlength="8" required></label>
   <label style="margin-top:8px">Repita a nova senha<input id="snNova2" type="password" autocomplete="new-password" minlength="8" required></label>
   <p><button class="btn p" type="submit">Salvar nova senha</button></p></form>
   ${S.modal?.forcar?'<p class="row"><button class="btn s" id="sair2">Sair</button></p>':'<p class="note">Esqueceu a senha atual? Clique em Sair e use "Esqueci a senha" na tela de entrada.</p>'}`}
async function trocarSenha(){const sb=window.SB;S.snErro=false;
  try{const em=S.email||S.usu?.[S.uid]?.email;const atual=$('#snAtual').value,nova=$('#snNova').value;
    if(nova!==$('#snNova2').value)throw {message:'As duas senhas novas não são iguais.'};
    if(nova===atual)throw {message:'A nova senha precisa ser diferente da atual.'};
    const r=await sb.auth.signInWithPassword({email:em,password:atual});if(r.error)throw {message:'Senha atual incorreta.'};
    const {error}=await sb.auth.updateUser({password:nova});if(error)throw error;
    try{await sb.rpc('senha_trocada')}catch(e){}if(S.usu?.[S.uid])S.usu[S.uid].precisa_trocar=false;const naTela=!S.modal;S.modal=null;renderModal();toast('Senha alterada.');if(naTela){S.snErro=false;S.snMsg='Senha alterada.';renderAll()}return}
  catch(e){S.snErro=true;S.snMsg=/incorreta|iguais|diferente/.test(e.message||'')?e.message:msgErro(e)}if(S.modal)renderModal();else renderAll()}
document.addEventListener('submit',e=>{if(e.target.id==='snForm'){e.preventDefault();trocarSenha()}});
function hidratar(){document.querySelectorAll('[data-blob]:not([data-h]),[data-blobhref]:not([data-h])').forEach(async el=>{el.dataset.h='1';const p=el.dataset.blob||el.dataset.blobhref;const u=await window.AtelieDB.urlArquivo(p);if(!u)return;if(el.dataset.blob)el.src=u;else el.href=u})}
new MutationObserver(hidratar).observe(document.body,{childList:true,subtree:true});
function iniciarSessao(ses){if(S.uid)return;S.login=false;S.uid=ses.user.id;S.email=ses.user.email;regSW();const A=window.AtelieDB;S.db=A.db;S.user=A.user(S.uid);S.dl=A.downloads;S.assets=A.assets;const db=S.db;
  subDoc('cfg/geral','cfg');subCol('unidades','unid');subCol('servicos','serv');subCol('usuarios','usu');subCol('marcas','marcas');
  subCol('os','os',db.collection('os').orderBy('entrada','desc').limit(3000));
  subCol('desp','desp',db.collection('desp').orderBy('data','desc').limit(3000));
  subCol('vendas','vend',db.collection('vendas').orderBy('data','desc').limit(3000));
  subCol('fech','fech');
  subCol('equipe','equipe');subCol('prod','prod');subCol('fechsem','fechsem');
  setTimeout(carregarAlertas,1500);setTimeout(iniciarSino,1200);if(!window.__alTimer){window.__alTimer=setInterval(carregarAlertas,5*60e3);document.addEventListener('visibilitychange',()=>{if(!document.hidden)carregarAlertas()})}
  setInterval(()=>{if(S._dia!==hoje()){S._dia=hoje();schedule()}},60000);S._dia=hoje();setTimeout(carregarUso,4000);setInterval(carregarUso,6*3600e3);renderAll()}
/* sair: a tela de entrada aparece na hora; depois a página recarrega para limpar os dados da memória */
function sairAgora(){if(S.saindo)return;S.saindo=true;ajbFechar?.();S.modal=null;try{renderModal()}catch(e){}S.login=true;S.lgModo='entrar';S.lgMsg='';
  try{renderAll()}catch(e){}document.body.classList.add('saindo');
  Promise.resolve(window.SB?.auth.signOut()).catch(()=>{}).finally(()=>location.replace(location.pathname))}
/* ============ início ============ */
(async()=>{
  const A=window.AtelieDB;if(!A||!A.sb){S.semConfig=true;renderAll();return}
  if(/type=(recovery|invite)/.test(location.hash)){S.recuperar=true;S.login=true;S.convite=/type=invite/.test(location.hash)}
  A.sb.auth.onAuthStateChange((ev,ses)=>{if(ev==='PASSWORD_RECOVERY'){S.recuperar=true;S.login=true;renderAll();return}if(ses&&!S.recuperar)setTimeout(()=>iniciarSessao(ses),0);if(ev==='SIGNED_OUT'&&S.uid&&!S.saindo)location.reload()});
  // sem sessão guardada no aparelho: mostra a tela de entrada na hora, sem passar por "Carregando"
  try{if(!S.recuperar&&!Object.keys(localStorage).some(k=>/^sb-.*-auth-token$/.test(k))){S.login=true;renderAll()}}catch(e){}
  const {data:{session}}=await A.sb.auth.getSession();
  if(session&&!S.recuperar)iniciarSessao(session);else{S.login=true;renderAll()}
})();
/* ===== fluidez: rascunho automático, telefone formatado, atalhos ===== */
['input','change','click'].forEach(ev=>document.addEventListener(ev,()=>{if(S.view==='nova'&&S.nf)salvarRascunho()},true));
document.addEventListener('focusout',e=>{const t=e.target;if(t.matches?.('[data-nf="tel"]')){const f=fone(t.value);if(f&&f!==t.value){t.value=f;if(S.nf)S.nf.tel=f}}
  if(t.matches?.('[data-nf="cpf"]')){const f=fmtDoc(t.value);if(f!==t.value){t.value=f;if(S.nf)S.nf.cpf=f}}});
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key==='Enter'&&S.view==='nova'&&!S.modal&&!S.salvando){e.preventDefault();salvarNova();return}
  const tag=(e.target.tagName||'').toLowerCase();const digitando=['input','textarea','select'].includes(tag)||e.target.isContentEditable;
  if(digitando||e.metaKey||e.ctrlKey||e.altKey||!S.uid||S.login)return;
  if(e.key==='?'){e.preventDefault();if(S.view==='ajuda'&&$('#ajQ')){$('#ajQ').focus()}else abrirAjuda();return}
  if(e.key==='/'){const b=$('#busca');if(b&&!b.hidden&&b.offsetParent){e.preventDefault();b.focus();b.select()}}
  else if((e.key==='n'||e.key==='N')&&!S.modal&&viewsDoPapel().some(([k])=>k==='nova')){e.preventDefault();location.hash='#nova'}
});
}
