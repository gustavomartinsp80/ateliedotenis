/* Ateliê do Tênis · camada de dados sobre o Supabase.
   Imita a API de documentos usada pelo app (doc/collection, set/update/delete/get/onSnapshot). */
(function(){
const cfg=window.ATELIE_CONFIG||{};
const sb=(cfg.url&&cfg.anonKey&&window.supabase)?window.supabase.createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true}}):null;
window.SB=sb;
const erro=e=>{const m=e?.message||String(e);const rls=e?.code==='42501'||/row-level security|permiss/i.test(m);return {code:rls?'invalid_argument':'unavailable',message:m}};
const snapDoc=(id,data)=>({id,exists:data!==undefined&&data!==null,data:()=>data??undefined,metadata:{fromCache:false,hasPendingWrites:false}});
const cache={};const ouvintes={};const prontos={};
function aplicar(col,id,data){(cache[col]=cache[col]||new Map());if(data===null)cache[col].delete(id);else cache[col].set(id,data);(ouvintes[col]||[]).forEach(f=>f({id,data}))}
async function carregar(col){
  if(col==='usuarios'){const {data,error}=await sb.from('perfis').select('id,email,nome,papel,unidade,unidades,precisa_trocar,foto');if(error)throw erro(error);cache.usuarios=new Map(data.map(r=>[r.id,{papel:r.papel,unidade:r.unidade,unidades:r.unidades||[],nome:r.nome,email:r.email,precisa_trocar:!!r.precisa_trocar,foto:r.foto||''}]));prontos.usuarios=true;return}
  const m=new Map();let de=0;const passo=1000;
  for(;;){const {data,error}=await sb.from('docs').select('path,data').eq('col',col).order('updated_at',{ascending:false}).range(de,de+passo-1);if(error)throw erro(error);
    data.forEach(r=>m.set(r.path.slice(col.length+1),r.data));if(data.length<passo||de>=20000)break;de+=passo}
  cache[col]=m;prontos[col]=true}
let canal=null;
function tempoReal(){if(canal||!sb)return;canal=sb.channel('docs-'+Math.random().toString(36).slice(2))
  .on('postgres_changes',{event:'*',schema:'public',table:'docs'},p=>{const row=p.new&&p.new.path?p.new:null;const old=p.old;
    if(p.eventType==='DELETE'){const path=old?.path;if(!path)return;const [c,...r]=path.split('/');aplicar(c,r.join('/'),null)}
    else if(row){const [c,...r]=row.path.split('/');if(cache[c])aplicar(c,r.join('/'),row.data)}})
  .on('postgres_changes',{event:'*',schema:'public',table:'perfis'},p=>{const r=p.new&&p.new.id?p.new:null;if(p.eventType==='DELETE'){if(p.old?.id)aplicar('usuarios',p.old.id,null)}else if(r)aplicar('usuarios',r.id,{papel:r.papel,unidade:r.unidade,unidades:r.unidades||[],nome:r.nome,email:r.email,precisa_trocar:!!r.precisa_trocar,foto:r.foto||''})})
  .subscribe()}
function consulta(col,ordem,lim){
  return {orderBy(f,dir='asc'){return consulta(col,{f,dir},lim)},limit(n){return consulta(col,ordem,n)},where(){return this},
    async get(){if(!prontos[col])await carregar(col);return montar()},
    onSnapshot(next,fail){let vivo=true;tempoReal();const f=m=>{if(vivo)next(montar(m))};(ouvintes[col]=ouvintes[col]||[]).push(f);
      (prontos[col]?Promise.resolve():carregar(col)).then(()=>f(),e=>fail&&fail(erro(e)));return ()=>{vivo=false;ouvintes[col]=(ouvintes[col]||[]).filter(x=>x!==f)}}};
  // mudanca = {id,data} quando veio de uma alteração (tempo real ou gravação): quem ouve pode atualizar só aquele item.
  // A lista completa só é montada se alguém pedir .docs (montagem preguiçosa).
  function montar(mudanca){let arr=null;const lista=()=>{if(arr)return arr;arr=[...(cache[col]||new Map()).entries()].map(([id,d])=>snapDoc(id,d));
    if(ordem){const k=ordem.f,s=ordem.dir==='desc'?-1:1;arr.sort((a,b)=>{const x=a.data()?.[k],y=b.data()?.[k];return x===y?0:(x===undefined?1:y===undefined?-1:(x<y?-s:s))})}
    if(lim)arr=arr.slice(0,lim);return arr};
    return {get docs(){return lista()},get size(){return lista().length},get empty(){return !lista().length},mudanca:mudanca||null,docChanges:()=>[],metadata:{fromCache:false,hasPendingWrites:false}}}}
function docRef(path){const i=path.indexOf('/');const col=path.slice(0,i),id=path.slice(i+1);
  return {id,path,
    async get(){if(col==='usuarios'){if(!prontos.usuarios)await carregar('usuarios');return snapDoc(id,cache.usuarios.get(id))}
      const {data,error}=await sb.from('docs').select('data').eq('path',path).maybeSingle();if(error)throw erro(error);return snapDoc(id,data?.data)},
    async set(d){if(col==='usuarios'){const un=Array.isArray(d.unidades)?d.unidades:(d.unidade?[d.unidade]:[]);const {error}=await sb.from('perfis').update({papel:d.papel||null,unidade:un[0]||null,unidades:un}).eq('id',id);if(error)throw erro(error);const at=cache.usuarios?.get(id)||{};aplicar('usuarios',id,{...at,papel:d.papel||null,unidade:un[0]||null,unidades:un});return}
      const {error}=await sb.from('docs').upsert({path,col,data:d});if(error)throw erro(error);if(cache[col])aplicar(col,id,d)},
    async update(d){const {data,error}=await sb.rpc('doc_merge',{p_path:path,p_data:d});if(error)throw erro(error);if(cache[col])aplicar(col,id,data)},
    async delete(){if(col==='usuarios'){const {error}=await sb.from('perfis').update({papel:null,unidade:null,unidades:[]}).eq('id',id);if(error)throw erro(error);const at=cache.usuarios?.get(id)||{};aplicar('usuarios',id,{...at,papel:null,unidade:null,unidades:[]});return}
      const {error}=await sb.from('docs').delete().eq('path',path);if(error)throw erro(error);if(cache[col])aplicar(col,id,null)},
    onSnapshot(next,fail){return consulta(col).onSnapshot(s=>{if(s.mudanca&&s.mudanca.id!==id)return;next(s.mudanca?snapDoc(id,s.mudanca.data??undefined):(s.docs.find(x=>x.id===id)||snapDoc(id,undefined)))},fail)},
    collection(){throw new TypeError('subcoleções não suportadas')}}}
window.AtelieDB={sb,
  db:sb?{doc:docRef,collection:col=>Object.assign(consulta(col),{path:col,doc:id=>docRef(col+'/'+(id||crypto.randomUUID().replace(/-/g,'').slice(0,16))),async add(d){const r=docRef(col+'/'+crypto.randomUUID().replace(/-/g,'').slice(0,16));await r.set(d);return r}})}:null,
  async proximoNumero(un){const {data,error}=await sb.rpc('proximo_numero',{p_unidade:un});if(error)throw erro(error);return data},
  user(uid){return {isOwner:async()=>(cache.usuarios?.get(uid)?.papel==='dono'),id:async()=>uid,canEdit:async()=>(cache.usuarios?.get(uid)?.papel==='dono'),
    async profiles(ids){if(!prontos.usuarios)await carregar('usuarios').catch(()=>{});const o={};[].concat(ids).forEach(i=>{const u=cache.usuarios?.get(i);o[i]={id:i,name:u?.nome||'',email:u?.email||null}});return o},
    async search(){return []}}},
  assets:{async upload(file){const nome=(file.name||'arquivo').normalize('NFD').replace(/[^\w.\-]+/g,'_').slice(-80);const path=`${crypto.randomUUID()}/${nome}`;
      const {error}=await sb.storage.from('arquivos').upload(path,file,{contentType:file.type||undefined,upsert:false});if(error)throw erro(error);return {id:path,url:'',sizeBytes:file.size,contentType:file.type}}},
  downloads:{async save({filename,data}){const b=data instanceof Blob?data:new Blob([data],{type:/\.csv$/i.test(filename)?'text/csv;charset=utf-8':'application/octet-stream'});
      const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);return {status:'saved'}}},
  async uso(){const {data,error}=await sb.rpc('uso_banco');if(error)throw erro(error);return data},
  async auditoria({chave,acao,onde,de,ate,limite=500}={}){let q=sb.from('auditoria').select('id,em,usuario,tabela,chave,acao,mudou').order('em',{ascending:false}).limit(limite);
    if(chave)q=q.ilike('chave','%'+chave+'%');if(acao)q=q.eq('acao',acao);
    if(onde==='acesso'||onde==='perfis')q=q.eq('tabela',onde);else if(onde){q=q.eq('tabela','docs').ilike('chave',onde+'/%')}
    if(de)q=q.gte('em',de+'T00:00:00-03:00');if(ate)q=q.lte('em',ate+'T23:59:59.999-03:00');
    const {data,error}=await q;if(error)throw erro(error);return data},
  async alertas(limite=200){const {data,error}=await sb.from('alertas').select('id,em,tipo,texto,usuario,chave,visto_em,visto_por').order('em',{ascending:false}).limit(limite);if(error)throw erro(error);return data},
  async notificacoes(limite=150){const {data,error}=await sb.from('notificacoes').select('id,tipo,nivel,titulo,texto,link,criado,lida_em,resolvida').order('criado',{ascending:false}).limit(limite);if(error)throw erro(error);return data},
  async marcarNotif(ids,todas=false){const {data,error}=await sb.rpc('marcar_notif',{p_ids:ids&&ids.length?ids:null,p_todas:!!todas});if(error)throw erro(error);return data},
  async prefsNotif(uid){const {data,error}=await sb.from('notif_prefs').select('sem_push').eq('usuario',uid).maybeSingle();if(error)throw erro(error);return data?.sem_push||[]},
  async salvarPrefsNotif(uid,semPush){const {error}=await sb.from('notif_prefs').upsert({usuario:uid,sem_push:semPush,atualizado:new Date().toISOString()});if(error)throw erro(error)},
  ouvirNotif(uid,fn){const c=sb.channel('notif-'+Math.random().toString(36).slice(2)).on('postgres_changes',{event:'*',schema:'public',table:'notificacoes',filter:'usuario=eq.'+uid},()=>fn()).subscribe();return ()=>sb.removeChannel(c)},
  async marcarAlertas(ids){const {data,error}=await sb.rpc('marcar_alertas_vistos',{p_ids:ids&&ids.length?ids:null});if(error)throw erro(error);return data},
  async apagarArquivos(paths){for(let i=0;i<paths.length;i+=100){const {error}=await sb.storage.from('arquivos').remove(paths.slice(i,i+100));if(error)throw erro(error)}},
  async urlArquivo(path){const c=(window.__blobCache=window.__blobCache||{});const ag=Date.now();if(c[path]&&c[path].ate>ag)return c[path].url;
    const {data,error}=await sb.storage.from('arquivos').createSignedUrl(path,3600);if(error)return '';c[path]={url:data.signedUrl,ate:ag+3300e3};return data.signedUrl}
};
})();
