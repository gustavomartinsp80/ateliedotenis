// Cenário de demonstração da Central de Ajuda: nomes, telefones e valores inventados.
(()=>{const D=window.__MOCK.docs;const put=(p,d)=>D.set(p,{path:p,col:p.split('/')[0],data:d,updated_at:new Date().toISOString()});
const H=new Date();H.setHours(12,0,0,0);
const ymd=d=>{const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const dia=n=>{const d=new Date(H);d.setDate(d.getDate()+n);return d};
const iso=(n,h=10)=>{const d=dia(n);d.setHours(h,15,0,0);return d.toISOString()};
const NOMES=['Mariana Costa','Pedro Albuquerque','Juliana Rocha','Rafael Menezes','Camila Freitas','Lucas Barreto','Beatriz Nogueira','Thiago Lima','Larissa Pinheiro','Gabriel Sampaio','Fernanda Araújo','Diego Holanda','Natália Brito','Bruno Cavalcante','Isabela Matos','Felipe Bezerra','Amanda Teles','Rodrigo Feitosa','Carolina Viana','André Moreira','Letícia Pontes','Vinícius Carvalho','Paula Sales','Mateus Girão'];
const PARES=[['Tênis','Branco','Nike','40'],['Tênis','Preto','Adidas','42'],['Tênis','Off-white','New Balance','38'],['Sapatênis','Marrom','Democrata','41'],['Tênis','Cinza','Asics','39'],['Tênis','Azul','Mizuno','43'],['Tênis','Branco','Vans','37'],['Tênis','Bege','Converse','36'],['Bota','Caramelo','Timberland','42'],['Tênis','Rosa','Olympikus','35']];
const SV={s01:['Lavagem','Lavagem',4500,3],s04:['Renovação','Renovação couro (pequenas manchas e arranhões)',3500,2],s06:['Consertos','Colagem simples',2500,2],s07:['Consertos','Cola + costura lateral (sola completa)',8500,5],s11:['Consertos','Combo (lavagem + colagem + costura)',11000,5],s16:['Pintura','Pintura completa',11000,7],s02:['Lavagem','Lavagem (peça de camurça)',5000,3]};
const sv=id=>({sid:id,nome:SV[id][1],cat:SV[id][0],preco:SV[id][2],sla:SV[id][3]});
const ORD=['recebido','enviado','servico','pronto','devolvido','entregue'];
let seq={cu:40,eus:18};const tel=k=>'8598'+String(1200000+k*7919%900000).padStart(7,'0');
function os(k,un,{dEnt,etapas,svs,central=true,pag='retirada',nPares=1,parado=0,avisado=false,entregue=false,nf=false}){
  const n=++seq[un];const sg=un==='cu'?'CTU':'EUS';const numFmt=sg+'-'+String(n).padStart(4,'0');
  const itens=[];let tot=0;
  for(let j=0;j<nPares;j++){const p=PARES[(k+j*3)%PARES.length];const ss=(svs[j]||svs[0]).map(sv);const pr=ss.reduce((a,s)=>a+s.preco,0);tot+=pr;
    const et=etapas[j]||etapas[0];const sla=Math.max(...ss.map(s=>s.sla));const prev=ymd(dia(dEnt+sla+(sla>3?1:0)));
    const fluxo=central?ORD:['recebido','servico','pronto','entregue'];const ate=fluxo.indexOf(et);const hist=[];
    for(let q=0;q<=ate;q++){const dd=Math.min(0,dEnt+q);hist.push({e:fluxo[q],em:iso(q===ate&&parado?-parado:dd,9+q),por:'u-bia'})}
    itens.push({id:'i'+k+'_'+j,tipo:p[0],cor:p[1],marca:p[2],tam:p[3],lacre:numFmt+'-'+(j+1),obs:'',fotos:[],central,servicos:ss,etapa:et,prev,hist})}
  const pagamentos=[];if(pag==='total'||entregue)pagamentos.push({id:'p'+k,forma:'pix',nomeForma:'Pix (chave/QR da conta)',pct:0,valor:tot,taxa:0,em:iso(entregue?dEnt+6:dEnt),por:'u-bia',momento:pag==='total'?'entrada':'retirada'});
  if(pag==='parcial')pagamentos.push({id:'p'+k,forma:'cred1',nomeForma:'Crédito à vista',pct:2.99,valor:Math.round(tot/2),taxa:Math.round(tot/2*.0299),em:iso(dEnt),por:'u-bia',momento:'entrada'});
  const nome=NOMES[k%NOMES.length];
  const doc={num:n,numFmt,unidade:un,cliente:{nome,tel:tel(k%NOMES.length)},entrada:iso(dEnt),entradaYmd:ymd(dia(dEnt)),prev:itens.map(i=>i.prev).sort().pop(),itens,subtotal:tot,desconto:0,motivoDesc:'',total:tot,pagamentos,
    status:entregue?'entregue':'aberta',pagEntrada:pag,palmilha:false,cadarco:false,obs:'',nf:{precisa:nf,status:nf?'pendente':'nao',numero:'',doc:''},criadoPor:'u-bia',envios:avisado?[{tipo:'pronto',em:iso(-1,15)}]:[]};
  put('os/'+un+'-'+n,doc)}
// histórico entregue (60 dias) para relatórios e clientes
for(let k=0;k<70;k++){const un=k%3===2?'eus':'cu';const sl=[['s01'],['s11'],['s06'],['s01','s04'],['s16'],['s07']][k%6];os(k,un,{dEnt:-60+Math.floor(k*0.8),etapas:['entregue'],svs:[sl],entregue:true,pag:k%3===0?'total':'retirada',nPares:k%5===0?2:1,nf:k%9===0})}
// em andamento
const A=[
 ['cu',0,['recebido'],[['s01']],{pag:'total'}],
 ['cu',0,['recebido','recebido'],[['s11'],['s01']],{nPares:2,pag:'parcial'}],
 ['cu',-1,['enviado'],[['s07']],{}],
 ['cu',-1,['enviado'],[['s01','s04']],{}],
 ['cu',-2,['servico'],[['s16']],{pag:'total'}],
 ['cu',-3,['servico','pronto'],[['s11'],['s06']],{nPares:2}],
 ['cu',-4,['pronto'],[['s01']],{}],
 ['cu',-5,['devolvido'],[['s01']],{parado:1,avisado:true}],
 ['cu',-8,['devolvido'],[['s06']],{parado:4}],
 ['cu',-2,['recebido'],[['s06']],{central:false}],
 ['cu',-3,['pronto'],[['s01']],{central:false,avisado:true}],
 ['cu',-6,['servico'],[['s07']],{}],
 ['eus',0,['recebido'],[['s01']],{}],
 ['eus',-1,['enviado'],[['s11']],{pag:'total'}],
 ['eus',-3,['servico'],[['s02']],{}],
 ['eus',-4,['pronto'],[['s01','s04']],{}],
 ['eus',-7,['devolvido'],[['s11']],{parado:3}],
 ['eus',-2,['servico'],[['s16']],{nf:true}],
];
A.forEach(([un,d,et,svs,o],i)=>os(100+i,un,{dEnt:d,etapas:et,svs,...o}));
for(const un of ['cu','eus'])put('seq/'+un,{proximo:seq[un]+1});
for(let m=0;m<3;m++){put('desp/d'+m,{data:ymd(dia(-m*30-5)),valor:280000,unidade:'cu',desc:'Aluguel do box'});put('desp/e'+m,{data:ymd(dia(-m*30-8)),valor:45000,unidade:'eus',desc:'Material de limpeza'})}
const u=D.get('unidades/eus');if(u){u.data.endereco='Shopping Tirol, loja 12 · Eusébio';u.data.telefone='85988887777'}
})()
