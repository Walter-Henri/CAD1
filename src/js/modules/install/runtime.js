/** Runtime: estado, mapa, rotas, views, bind, F1, busca, menu */
export function installRuntime(app) {
  const {
    $, esc, icon, norm, hash, DAY, NOW, isDesk, tempo, fmt,
    CATS, STATUS, RPA, MORRO, shape, stChip, catChip, toast,
    openHelp, closeHelp, sheetBar,
  } = app;

  let tileBase = null;

/* ---------- estado ---------- */
const KEY='mutirao.v1';
let saved={};
try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){saved={}}
const S={
  user:saved.user||null, mine:saved.mine||[], supported:new Set(saved.supported||[]),
  notes:saved.notes||{}, photos:saved.photos||{}, votes:saved.votes||{}, morro:saved.morro!==false,
  prot:saved.prot||{}, /* protocolo aberto no órgão, por ponto: {n, t} */
  filt:{cats:new Set(Object.keys(CATS)),st:new Set(Object.keys(STATUS))},
  view:'mapa', sel:null, area:'all', rankMode:'apoios', pending:null, draft:null, lastAdded:null, create:false
};
S.votePre=null; /* problema que já vem marcado na votação (vindo do ranking) */
/* Salva no navegador. Retorna 'ok', 'semFotos' (salvou, mas faltou espaço para as fotos) ou false (nada foi salvo). */
function save(){
  const base={user:S.user,supported:[...S.supported],notes:S.notes,votes:S.votes,morro:S.morro,prot:S.prot};
  const put=o=>{try{localStorage.setItem(KEY,JSON.stringify(o));return true}catch(e){return false}};
  if(put({...base,mine:S.mine,photos:S.photos}))return 'ok';
  if(put({...base,mine:S.mine.map(p=>Object.assign({},p,{photos:[]}))}))return 'semFotos';
  return false;
}
const seedPts=SEED.map(p=>Object.assign({},p,{seed:true}));
const all=()=>seedPts.concat(S.mine);
const byId=id=>all().find(p=>p.id===id);
const daysOf=p=>p.seed?p.d:Math.max(0,Math.floor((NOW-p.created)/DAY));
const apoios=p=>p.seed?p.a+(S.supported.has(p.id)?1:0):p.a;
const shown=()=>all().filter(p=>S.filt.cats.has(p.c)&&S.filt.st.has(p.s));


/* Por onde a associação abre o pedido, por tipo de problema (canais oficiais) */
const CANAL={
  barreira:'Defesa Civil do Recife: 0800 081 3400 (24h, grátis), 3036-4873 ou app Conecta Recife',
  alag:'Emlurb: 156 ou app Conecta Recife',
  buraco:'Emlurb: 156 ou app Conecta Recife',
  lixo:'Emlurb: 156 ou app Conecta Recife',
  esgoto:'Compesa: 0800 081 0195 ou app Compesa',
  obra:'Prefeitura do Recife: app ou site Conecta Recife'
};
function protBox(p){
  const pr=S.prot[p.id];
  if(!pr)return `<button class="btn sec full" id="dProt">${icon('check','sm')}Registrar protocolo</button>
      <p class="sub2">Quando a associação abrir o pedido, guarde aqui o número do protocolo.</p>`;
  const dd=Math.max(0,Math.floor((NOW-pr.t)/DAY));
  return `<div class="prot-box"><b>Protocolo nº ${esc(pr.n)}</b>
      <span class="sub2">Aberto em ${fmt(pr.t)}${p.s==='resolvido'?'':` · sem resposta ${dd<1?'desde hoje':'há '+tempo(dd)}`}</span>
      <button class="btn ghost" id="dProt">Corrigir protocolo</button></div>`;
}
function openProt(p){
  const pr=S.prot[p.id]||{}, today=new Date().toISOString().slice(0,10);
  const val=pr.t?new Date(pr.t).toISOString().slice(0,10):today;
  modal(`<h2 id="mt">Registrar protocolo</h2>
    <p class="sub2">Número que ${esc(CATS[p.c].o)} deu quando a associação abriu o pedido.</p>
    <form id="protForm" novalidate style="display:grid;gap:12px">
      <div class="field" id="fProtN"><label for="protN">Número do protocolo</label>
        <input class="input" id="protN" maxlength="30" autocomplete="off" inputmode="text" value="${esc(pr.n||'')}" placeholder="Ex.: 2026123456">
        <span class="ferr">${icon('alert','sm')}Digite o número do protocolo.</span></div>
      <div class="field"><label for="protD">Data do pedido</label>
        <input class="input" id="protD" type="date" max="${today}" value="${val}"></div>
      <div class="row"><button type="button" class="btn sec" data-close>Cancelar</button><button class="btn pri">Salvar protocolo</button></div>
    </form>`,
  m=>{
    const inp=m.querySelector('#protN');inp.focus();
    m.querySelector('#protForm').addEventListener('submit',e=>{
      e.preventDefault();
      const n=inp.value.trim(),dv=m.querySelector('#protD').value;
      m.querySelector('#fProtN').classList.toggle('err',!n);if(!n){inp.focus();return}
      let t=dv?new Date(dv+'T12:00:00').getTime():Date.now();if(!(t<=Date.now()))t=Date.now();
      const old=S.prot[p.id];S.prot[p.id]={n,t};
      if(save()===false){if(old)S.prot[p.id]=old;else delete S.prot[p.id];toast('Não deu para salvar neste aparelho. Tente de novo.','alert');return}
      closeModal();renderPanel();toast('Protocolo registrado.','check');
    });
  },null,'protocolo',{hint:'Protocolo'});
}
function paraOndeVai(p){
  const org=CATS[p.c].o;
  return `<div class="card" style="display:grid;gap:10px"><span class="eyebrow">Para onde vai</span>
      <ol class="go-steps">
        <li><b>O bairro vota.</b> Os 3 problemas mais apoiados de cada região entram na votação do mês.</li>
        <li><b>A associação cobra.</b> Abre o pedido na ${esc(CANAL[p.c])} e leva ao vereador da região.</li>
        <li><b>Vistoria.</b> ${esc(org)} vai ao local. Se vier só paliativo, o ponto continua no ranking e volta para a votação.</li>
        <li><b>Obra.</b> O ponto só fica resolvido quando os moradores confirmam.</li>
      </ol>
      <p class="sub2"><b>Órgão responsável:</b> ${esc(org)}</p>
      <button class="btn pri full" id="dPedido">${icon('note')}Gerar pedido</button>
      ${protBox(p)}</div>`;
}
/* Texto pronto para a associação mandar ao órgão e ao vereador */
function pedidoText(p){
  const org=CATS[p.c].o, d=daysOf(p), n=apoios(p);
  const lat=(+p.lat).toFixed(3), lng=(+p.lng).toFixed(3);
  const L=[
    `Pedido da associação de moradores para ${org}`,
    '',
    `Problema: ${p.t}`,
    `Tipo: ${CATS[p.c].n}`,
    `Bairro: ${p.b} (Região ${RPA[p.r]})`,
    `Marcado no Mutirão ${d<1?'hoje':'há '+tempo(d)}`,
    `${n} ${n===1?'morador confirma':'moradores confirmam'} o problema`,
    `Situação: ${STATUS[p.s].n}`,
  ];
  const pr=S.prot[p.id];
  if(pr)L.push(`Protocolo: nº ${pr.n}, aberto em ${fmt(pr.t)}`);
  L.push('',
    'O que já aconteceu:');
  timeline(p).forEach(e=>L.push(`- ${e.t>=NOW?'hoje':fmt(e.t)}: ${e.x}`));
  L.push('',
    `Local aproximado: https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`,
    `Fotos e apoios: ${location.origin}${location.pathname}#${p.id}`,
    '',
    'Pedimos vistoria e solução definitiva. Ninguém cobra sozinho.');
  return L.join('\n');
}
function openPedido(p){
  const txt=pedidoText(p);
  modal(`<h2 id="mt">Pedido pronto</h2>
    <p class="sub2">Mande este texto para: <b>${esc(CANAL[p.c])}</b>. Por telefone, leia o texto. No app, cole na solicitação. Depois leve a mesma cópia ao vereador da região.</p>
    <textarea class="textarea pedido-txt" id="pdTxt" readonly>${esc(txt)}</textarea>
    <div class="row"><button class="btn sec" id="pdCopy">${icon('note','sm')}Copiar texto</button><button class="btn-wa" id="pdWa">${icon('whatsapp','sm')}Mandar no WhatsApp</button></div>
    <button class="btn ghost" data-close>Fechar</button>`,
  m=>{
    const ta=m.querySelector('#pdTxt');
    m.querySelector('#pdCopy').addEventListener('click',()=>{
      const ok=()=>toast('Pedido copiado.','check');
      const manual=()=>{ta.focus();ta.select();toast('Selecionamos o texto. Copie e cole onde quiser.','note')};
      try{navigator.clipboard.writeText(txt).then(ok,manual)}catch(e){manual()}
    });
    m.querySelector('#pdWa').addEventListener('click',()=>window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank','noopener'));
  },null,'pedido',{hint:'Gerar pedido'});
}
/* Linha do tempo no caminho do pitch: votação, associação cobra, vistoria, paliativo ou obra.
   Com protocolo registrado, a data do pedido vira o marco da cobrança e o resto se ajusta a ela. */
function timeline(p){
  const d=daysOf(p), reg=NOW-d*DAY, org=CATS[p.c].o, pr=S.prot[p.id], st=p.s;
  const day=t=>reg+Math.round((t-reg)/DAY)*DAY;
  const c0=pr?Math.max(reg,Math.min(pr.t,NOW)):day(reg+(NOW-reg)*.25);
  const pre=f=>day(reg+(c0-reg)*f), pos=f=>day(c0+(NOW-c0)*f), dias=t=>tempo(Math.max(0,Math.round((NOW-t)/DAY)));
  const ev=[{t:reg,x:'Marcado no mapa por um morador'}];
  if(apoios(p)>=10&&d>2)ev.push({t:pre(.3),x:'10 vizinhos apoiaram'});
  const votou=()=>ev.push({t:pre(.6),x:'Entrou na votação do mês'});
  const cobrou=()=>ev.push({t:c0,x:pr?`A associação abriu o pedido na ${org} (protocolo nº ${pr.n}) e levou ao vereador`:`A associação levou à ${org} e ao vereador da região`});
  const semResp=()=>ev.push({t:NOW,x:`Protocolo sem resposta ${Math.round((NOW-c0)/DAY)<1?'desde hoje':'há '+dias(c0)}`,c:'bad'});
  if(st==='sem'){
    if(pr){cobrou();semResp()}else ev.push({t:NOW,x:`Sem resposta do poder público há ${tempo(d)}`,c:'bad'});
  }else if(st==='associacao'){
    votou();ev.push({t:pre(.8),x:'A associação de moradores recebeu'});
    if(pr){cobrou();semResp()}else ev.push({t:NOW,x:'A associação vai abrir o pedido e levar ao vereador',c:'now'});
  }else if(st==='vereador'){
    votou();cobrou();
    if(pr)semResp();else ev.push({t:NOW,x:`Esperando vistoria há ${dias(c0)}`,c:'now'});
  }else if(st==='vistoria'){
    votou();cobrou();ev.push({t:pos(.3),x:`Vistoria feita: ${org} esteve no local`});
    ev.push({t:NOW,x:`Esperando a obra há ${dias(pos(.3))}`,c:'now'});
  }else if(st==='paliativo'){
    if(p.seed){
      votou();cobrou();ev.push({t:pos(.25),x:`Vistoria feita: ${org} esteve no local`});
      ev.push({t:pos(.4),x:p.c==='barreira'?'Paliativo: colocaram só a lona':`Paliativo: ${org} fez só um reparo provisório`,c:'pal'});
      ev.push({t:pos(.65),x:'O problema voltou. O ponto continua no ranking e volta para a votação',c:'bad'});
      ev.push({t:NOW,x:`Esperando solução de verdade há ${dias(pos(.4))}`,c:'now'});
    }else{
      ev.push({t:reg,x:'Antes do Mutirão: fizeram um paliativo e o problema voltou',c:'pal'});
      if(pr)cobrou();
      ev.push({t:NOW,x:`Esperando solução de verdade há ${tempo(d)}`,c:'now'});
    }
  }else if(st==='resolvido'){
    votou();cobrou();ev.push({t:pos(.25),x:`Vistoria feita: ${org} esteve no local`});
    ev.push({t:pos(.8),x:p.c==='barreira'?'Obra de contenção concluída':`${org} fez a obra`});
    ev.push({t:pos(.95),x:'Moradores confirmaram que resolveu'});
  }
  return ev.sort((a,b)=>a.t-b.t);
}
const NOTES={
  barreira:['Quando chove forte a gente dorme com medo.','A lona que colocaram já rasgou.','Já desceu terra no quintal da vizinha.','A Defesa Civil veio, olhou e foi embora.'],
  alag:['A água entra na sala quando a maré enche.','Perdi geladeira e sofá na última chuva.','Limparam uma vez e entupiu de novo.','As crianças não vão pra escola quando alaga.'],
  buraco:['Moto já caiu aí duas vezes.','Taparam com barro e abriu de novo.','O ônibus não sobe mais por causa do buraco.','De noite não dá pra ver, é perigoso.'],
  esgoto:['O cheiro não deixa abrir a janela.','Vieram, mexeram e voltou a vazar.','Tem criança brincando perto dessa água.','Já liguei pro 0800 três vezes.'],
  lixo:['O carro do lixo não passa aqui.','Quando chove o lixo desce e entope tudo.','Tem rato saindo de noite.','A gente limpou no mutirão, mas voltou.'],
  obra:['Começaram a obra e sumiram.','Disseram que voltava em 30 dias. Já faz meses.','O material ficou largado na rua.','Ninguém sabe quem é o responsável.']
};
const WHO=['Morador(a) da rua','Vizinha da frente','Morador há 20 anos','Associação de moradores'];
function notesOf(p){
  const out=[];
  if(p.seed){const h=hash(p.id),pool=NOTES[p.c];for(let k=0;k<2;k++)out.push({who:WHO[(h+k)%WHO.length],x:pool[(h+k*3)%pool.length],t:NOW-Math.max(1,Math.round(p.d*(k?.2:.6)))*DAY})}
  else if(p.desc)out.push({who:'Você',x:p.desc,t:p.created});
  return out.concat((S.notes[p.id]||[]).map(n=>({who:'Você',x:n.x,t:n.t})));
}
function photosOf(p){
  const out=[];
  if(p.seed){const h=hash(p.id),n=1+h%3;for(let k=0;k<n;k++)out.push({svg:illus(p.c,(h>>3)+k),cap:'Foto de morador · exemplo'})}
  (p.photos||[]).forEach(u=>out.push({img:u,cap:'Sua foto'}));
  (S.photos[p.id]||[]).forEach(u=>out.push({img:u,cap:'Sua foto'}));
  return out;
}

/* ---------- ilustrações (fotos de exemplo) ---------- */
function illus(c,v){
  const skies=['#BFD8EC','#CBD2DB','#F3C9A5','#AFCFE8'], sky=skies[v%4];
  const hs=[['#F2C14E','#E07A5F','#81B29A','#F4F1DE','#9DB4C0'],['#E9D8A6','#94D2BD','#EE9B00','#CA6702','#F7F3E3'],['#F4A261','#2A9D8F','#E9C46A','#F1FAEE','#A8DADC']][v%3];
  const house=(x,y,w,h,col,r)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${col}"/><path d="M${x-3} ${y}L${x+w/2} ${y-r}L${x+w+3} ${y}z" fill="#8C4A36"/><rect x="${x+w*.18}" y="${y+h*.25}" width="${w*.22}" height="${h*.22}" fill="#3D5A80"/><rect x="${x+w*.58}" y="${y+h*.45}" width="${w*.22}" height="${h*.55}" fill="#5B4636"/>`;
  let g=`<rect width="320" height="200" fill="${sky}"/>`;
  if(c==='barreira'){
    g+=`<path d="M0 200V70c40-10 70-30 110-26 40 4 70 30 110 50s60 30 100 40v66z" fill="#A0673B"/>`;
    g+=house(20,40,34,26,hs[0],14)+house(64,30,30,24,hs[1],12)+house(104,36,32,24,hs[3],12);
    g+=`<path d="M130 70l60 30 20 60-70 10-30-40z" fill="#2B6CB0" opacity=".9"/><path d="M160 90l-8 22 10 14-6 20" stroke="#3A2414" stroke-width="3" fill="none"/>`;
    g+=`<circle cx="230" cy="178" r="10" fill="#7A5230"/><circle cx="252" cy="184" r="7" fill="#6B4528"/><rect y="186" width="320" height="14" fill="#8E8E8E"/>`;
  }else if(c==='alag'){
    g+=house(10,70,60,60,hs[0],18)+house(80,62,54,68,hs[1],18)+house(146,72,60,58,hs[2],18)+house(218,66,56,64,hs[4],18)+house(284,74,40,56,hs[3],14);
    g+=`<rect y="118" width="320" height="82" fill="#5B7FA6" opacity=".93"/>`;
    for(let k=0;k<5;k++)g+=`<path d="M${-10+k*15} ${132+k*13}q20-6 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0" stroke="#9FC0E0" stroke-width="2.5" fill="none" opacity=".8"/>`;
    g+=`<rect x="150" y="150" width="26" height="16" rx="3" fill="#E63946" opacity=".85"/>`;
  }else if(c==='buraco'){
    g+=house(0,40,70,70,hs[1],20)+house(250,44,70,66,hs[2],20);
    g+=`<path d="M70 110h180l70 90H0z" fill="#6E6E6E"/><path d="M158 112v10M160 132v14M162 158v20" stroke="#E9E9E9" stroke-width="4"/>`;
    g+=`<ellipse cx="190" cy="160" rx="62" ry="22" fill="#2E2A26"/><ellipse cx="192" cy="164" rx="44" ry="13" fill="#5E7E95" opacity=".8"/>`;
    g+=`<path d="M96 186l10-36h8l10 36z" fill="#F77F00"/><rect x="100" y="164" width="20" height="5" fill="#fff"/>`;
  }else if(c==='esgoto'){
    g+=`<rect y="30" width="320" height="110" fill="${hs[3]}"/><rect y="30" width="320" height="110" fill="#000" opacity=".06"/><rect x="40" y="60" width="50" height="40" fill="#3D5A80"/><rect x="200" y="50" width="60" height="90" fill="#5B4636"/>`;
    g+=`<rect y="140" width="320" height="60" fill="#7A7A7A"/><rect x="0" y="122" width="150" height="16" rx="5" fill="#9AA5AE"/><rect x="146" y="118" width="14" height="24" rx="3" fill="#7D8790"/>`;
    g+=`<path d="M160 126c20-10 40-6 54 8M160 130c24 0 40 10 50 28M160 132c14 10 20 24 22 40" stroke="#A7C5D9" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    g+=`<ellipse cx="200" cy="180" rx="90" ry="14" fill="#5D5A3C" opacity=".85"/>`;
  }else if(c==='lixo'){
    g+=`<rect y="40" width="320" height="110" fill="${hs[4]}"/><path d="M20 70h80M30 90h50" stroke="#fff" stroke-width="5" opacity=".5"/>`;
    g+=`<rect y="150" width="320" height="50" fill="#8A8A8A"/>`;
    const bags=[[90,150,26,'#222'],[124,146,30,'#333'],[160,152,24,'#2B2B2B'],[110,124,22,'#3A3A3A'],[146,122,20,'#1F1F1F'],[196,156,20,'#4A4A4A']];
    bags.forEach(b=>g+=`<circle cx="${b[0]}" cy="${b[1]}" r="${b[2]}" fill="${b[3]}"/>`);
    g+=`<circle cx="236" cy="168" r="18" fill="none" stroke="#111" stroke-width="9"/><rect x="60" y="160" width="30" height="20" fill="#C9A66B"/>`;
  }else{
    g+=house(220,60,80,70,hs[0],20);
    g+=`<rect y="130" width="320" height="70" fill="#B9A58B"/>`;
    for(let r=0;r<5;r++)for(let k=0;k<(5-r);k++)g+=`<rect x="${20+k*30+(r%2)*15}" y="${112-r*14}" width="28" height="12" fill="#B5543A" stroke="#7E3524" stroke-width="1"/>`;
    g+=`<path d="M0 150l320-20" stroke="#FFD400" stroke-width="10"/><path d="M0 150l320-20" stroke="#0B0B0F" stroke-width="10" stroke-dasharray="14 14"/>`;
    g+=`<path d="M190 200l40-50 40 50z" fill="#D8C08A"/>`;
  }
  return `<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Foto de exemplo: ${esc(CATS[c].n)}">${g}</svg>`;
}

/* ---------- mapa ---------- */
const map=L.map('map',{zoomControl:false,minZoom:11,maxZoom:18,zoomSnap:1,attributionControl:true});
L.control.zoom({position:'bottomright',zoomInTitle:'Aproximar',zoomOutTitle:'Afastar'}).addTo(map);
map.attributionControl.setPrefix(false);
map.attributionControl.addAttribution('Limites: ESIG/PCR · Riscos: Sedec/PCR');
setBaseTile(isDark());

/* ── máscara mundial: recorta o mapa nas cidades do GeoJSON ── */
map.createPane('maskPane');
map.getPane('maskPane').style.zIndex='450';
map.getPane('maskPane').style.pointerEvents='none';
function buildWorldMask(){
  /* bounding box generoso em volta da RMR */
  const outer=[[-9.1,-36.2],[-9.1,-34.1],[-7.2,-34.1],[-7.2,-36.2]];
  const holes=[];
  [...BAIRROS.features,...VIZINHOS.features].forEach(f=>{
    const g=f.geometry;
    if(g.type==='Polygon'){
      holes.push(g.coordinates[0].map(c=>[c[1],c[0]]));
    } else if(g.type==='MultiPolygon'){
      g.coordinates.forEach(poly=>holes.push(poly[0].map(c=>[c[1],c[0]])));
    }
  });
  L.polygon([outer,...holes],{interactive:false,pane:'maskPane',className:'world-mask'}).addTo(map);
}
buildWorldMask();

const vizLayer=L.geoJSON(VIZINHOS,{interactive:false,style:()=>({className:'v-poly'})}).addTo(map);
const bByName={};
const bLayer=L.geoJSON(BAIRROS,{
  style:f=>({className:'b-poly rpa-'+(f.properties.r||0)+(MORRO.has(f.properties.n)?' morro':'')}),
  onEachFeature:(f,l)=>{bByName[f.properties.n]=l;l.bindTooltip(f.properties.n+(MORRO.has(f.properties.n)?' · morros e encostas':''),{sticky:true,direction:'top',className:'btip'})}
}).addTo(map);
BAIRROS.features.forEach(f=>{const c=f.properties.c;L.marker([c[0],c[1]],{interactive:false,keyboard:false,icon:L.divIcon({className:'blabel',html:esc(f.properties.n),iconSize:[120,14],iconAnchor:[60,7]})}).addTo(map)});

/* ── camada de riscos oficiais (Defesa Civil / Prefeitura do Recife) ── */
let riskLayer=null,riskVisible=false;
function riskIcon(f){
  const t=f.properties.tipo,cl=f.properties.classificacao;
  const tc=t==='deslizamento'?'rk-desliz':t==='inundacao'?'rk-inund':'rk-risco';
  const cc=cl==='mAlto'?'rk-malto':cl==='medio'?'rk-medio':'rk-alto';
  return L.divIcon({className:'rk-mk '+tc+' '+cc,html:'<div class="rk-dot"></div>',iconSize:[16,16],iconAnchor:[8,8]});
}
function buildRiskLayer(){
  if(riskLayer)return;
  riskLayer=L.geoJSON(RISCOS,{
    pointToLayer:(f,ll)=>L.marker(ll,{icon:riskIcon(f),alt:f.properties.titulo,title:f.properties.titulo}),
    onEachFeature:(f,l)=>{
      const p=f.properties;
      const tL={deslizamento:'Deslizamento',inundacao:'Alagamento',risco:'Área de risco'}[p.tipo]||'Risco';
      const cL={mAlto:'Muito alto',alto:'Alto',medio:'Médio',nd:'N/D'}[p.classificacao]||p.classificacao;
      const aprox=p.posicao_aproximada?'<p class="rk-aprox">Posição aproximada</p>':'';
      l.bindPopup('<div class="rk-popup"><b>'+esc(p.titulo)+'</b><span class="rk-tag rk-t-'+p.tipo+'">'+tL+' · '+cL+'</span>'+aprox+'<p class="rk-desc">'+esc(p.descricao)+'</p><small>'+esc(p.local||'')+'</small></div>',
        {maxWidth:280,className:'rk-pop-wrap'});
    }
  });
}
function toggleRiskLayer(){
  buildRiskLayer();
  riskVisible=!riskVisible;
  if(riskVisible){riskLayer.addTo(map);toast('Riscos oficiais: '+RISCOS.features.length+' pontos','alert');}
  else{map.removeLayer(riskLayer);toast('Camada de riscos desativada','layers');}
  const btn=$('#riskToggle');
  if(btn){btn.setAttribute('aria-pressed',String(riskVisible));btn.classList.toggle('rk-on',riskVisible);}
}

const recB=bLayer.getBounds().extend(vizLayer.getBounds());
map.setMaxBounds(recB.pad(.08));
const fitRecife=()=>{const d=isDesk(),lg=document.getElementById('legend');map.fitBounds(recB,{paddingTopLeft:[d&&lg&&lg.open?320:20,20],paddingBottomRight:[d?190:20,d?20:150]})};
fitRecife();
const mapEl=$('#map');
const zcls=()=>mapEl.classList.toggle('z-hi',map.getZoom()>=13);
map.on('zoomend',zcls);zcls();
document.body.classList.toggle('nomorro',!S.morro);

const cg=L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:52,disableClusteringAtZoom:15,
  iconCreateFunction:c=>{
    const n=c.getChildCount(),xl=n>=50,lg=n>=10,sz=xl?64:lg?54:44;
    return L.divIcon({html:`<div class="cl-ring"><span>${n}</span></div>`,
      className:'cl'+(xl?' cl-xl':lg?' cl-lg':''),iconSize:[sz,sz],iconAnchor:[sz/2,sz/2]});
  }});
map.addLayer(cg);
const markers={};
function mkIcon(p,sel){
  const col=(CATS[p.c]||{}).color||'var(--primary)';
  const cls='mk'+(sel?' sel':'')+(p.s==='resolvido'?' res':'');
  return L.divIcon({className:cls,
    html:`<div class="pin" style="--pc:${col}">${icon(p.c)}<span class="st">${shape(p.s,18)}</span></div>`,
    iconSize:[44,54],iconAnchor:[22,54]});
}
function renderMarkers(){
  cg.clearLayers();for(const k in markers)delete markers[k];
  shown().forEach(p=>{
    const m=L.marker([p.lat,p.lng],{icon:mkIcon(p,p.id===S.sel),title:`${p.t} · ${p.b}`,alt:p.t,riseOnHover:true});
    m.on('click',()=>openDetail(p.id));
    if(p.id===S.lastAdded)m.on('add',()=>{const e=m.getElement();if(e){e.classList.add('new-pin');e.addEventListener('animationend',()=>e.classList.remove('new-pin'),{once:true});}});
    markers[p.id]=m;cg.addLayer(m);
  });
  const n=shown().length;$('#countSmall').textContent=n+' pontos';
}
function select(id){
  const prev=S.sel;S.sel=id;
  [prev,id].forEach(k=>{if(k&&markers[k]){const p=byId(k);markers[k].setIcon(mkIcon(p,k===id));if(k===id)markers[k].setZIndexOffset(1000);else markers[k].setZIndexOffset(0)}});
}
function focusPoint(p){
  const z=Math.max(map.getZoom(),15), ll=L.latLng(p.lat,p.lng);
  const mo=window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  const opts={animate:!mo,duration:0.5,easeLinearity:0.5};
  if(!isDesk()){const px=map.project(ll,z).add([0,map.getSize().y*.27]);map.flyTo(map.unproject(px,z),z,opts);}
  else map.flyTo(ll,z,opts);
}
function bairroAt(lat,lng){
  const inRing=(x,y,r)=>{let ins=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const xi=r[i][0],yi=r[i][1],xj=r[j][0],yj=r[j][1];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))ins=!ins}return ins};
  for(const f of BAIRROS.features){const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
    for(const c of polys){if(inRing(lng,lat,c[0])&&!c.slice(1).some(h=>inRing(lng,lat,h)))return f.properties}}
  return null;
}

/* ---------- roteamento ---------- */
const panel=$('#panel');
const NAVOF={mapa:'mapa',detalhe:'mapa',pick:'mapa',adicionar:'mapa',sucesso:'mapa',ranking:'ranking',votacao:'votacao',conta:'conta',alertas:'alertas',panico:'alertas',panicoAdd:'alertas',panicoDetalhe:'alertas',mensagens:'alertas',lider:'alertas',obras:'alertas',obraAdd:'alertas',obraDetalhe:'alertas'};
const hist=[];
const HASH_VIEWS=new Set(['ranking','votacao','conta','adicionar','sucesso','alertas','panico','panicoAdd','mensagens','lider','obras','obraAdd']);
function hashToken(v){
  if(v==='detalhe'&&S.sel)return String(S.sel);
  if(v==='panicoDetalhe'&&S.selP)return 'panico:'+S.selP;
  if(v==='obraDetalhe'&&S.selO)return 'obra:'+S.selO;
  if(HASH_VIEWS.has(v))return v;
  return 'mapa';
}
function goBack(){const prev=hist.pop();go(prev||'mapa',{back:true})}
function closeToMap(){hist.length=0;go('mapa',{replace:true})}
function go(v,opt){
  opt=opt||{};
  closeMenu();closeSugg();
  if(typeof closeHelp==='function')closeHelp();
  if(!opt.back&&!opt.replace&&S.view&&S.view!==v){hist.push(S.view);if(hist.length>20)hist.shift()}
  if(opt.replace)hist.length=0;
  if(v!=='detalhe'&&S.sel){select(null)}
  S.view=v;document.body.dataset.view=v;
  document.querySelectorAll('[data-go]').forEach(b=>{if(b.dataset.go===NAVOF[v])b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  const pick=v==='pick';
  $('#pickpin').hidden=!pick;$('#pickbar').hidden=!pick;$('#maptools').hidden=pick;$('#legend').hidden=pick;
  renderPanel();panel.scrollTop=0;
  const tok=hashToken(v);
  try{history.replaceState(null,'','#'+tok)}catch(e){}
  if(pick)updatePick();
  setTimeout(()=>map.invalidateSize(),0);
}
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>{
  /* feedback de toque apenas na tabbar */
  if(b.closest('.tabbar')){
    b.classList.add('tab-press');
    setTimeout(()=>b.classList.remove('tab-press'),120);
  }
  if(b.dataset.go==='conta'&&S.view==='conta')return;
  go(b.dataset.go);
}));
$('#brand').addEventListener('click',()=>{go('mapa');fitRecife()});
map.on('moveend',()=>{if(S.view==='mapa'&&isDesk())renderPanel();if(S.view==='pick')updatePick();});

map.on('move',()=>{if(S.view==='pick')updatePick()});


/* ---------- tema claro/escuro ---------- */
function isDark(){
  /* Padrão da app é claro. Escuro só com data-theme="dark" (escolha salva). */
  return document.documentElement.dataset.theme==='dark';
}
function toggleTheme(){
  const next=isDark()?'light':'dark';
  document.documentElement.dataset.theme=next;
  try{localStorage.setItem('mutirao.theme',next)}catch(e){}
  const btn=$('#themeBtn');
  if(btn){
    const dark=isDark();
    btn.setAttribute('aria-label',dark?'Mudar para tema claro':'Mudar para tema escuro');
    btn.setAttribute('title',dark?'Tema claro':'Tema escuro');
    btn.innerHTML=icon(dark?'sun':'moon');
  }
  setBaseTile(isDark());
}

function renderTop(){
  const dark=isDark();
  const themeBtn=`<button class="btn-theme" id="themeBtn" aria-label="${dark?'Mudar para tema claro':'Mudar para tema escuro'}" title="${dark?'Tema claro':'Tema escuro'}">${dark?icon('sun'):icon('moon')}</button>`;
  $('#topright').innerHTML=themeBtn+(S.user
    ?`<button class="avatar" id="avBtn" aria-label="Sua conta, ${esc(S.user.name)}">${esc(S.user.name[0].toUpperCase())}</button>`
    :`<button class="btn-login" id="loginBtn">${icon('user','sm')}Entrar</button>`);
  const b=$('#avBtn')||$('#loginBtn');b.addEventListener('click',()=>go('conta'));
  $('#themeBtn').addEventListener('click',toggleTheme);
}

/* ---------- tile base OpenStreetMap (sem API key) ---------- */
function setBaseTile(dark){
  const cc='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
  /* OSM usa subdomains a/b/c para distribuir carga */
  const url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
  if(tileBase){
    /* dark mode via CSS filter — não exige tile alternativa */
    _applyTileTheme(dark);
    return;
  }
  tileBase=L.tileLayer(url,{
    maxZoom:19,
    subdomains:['a','b','c'],
    attribution:cc,
    className:'osm-tiles'
  });
  tileBase.addTo(map);
  tileBase.bringToBack();
  _applyTileTheme(dark);
}
function _applyTileTheme(dark){
  const pane=map.getPane('tilePane');
  if(!pane)return;
  pane.style.filter=dark
    ?'invert(100%) hue-rotate(180deg) brightness(.9) contrast(.88) saturate(.85)'
    :'';
}

/* ---------- login obrigatório para agir ---------- */
function need(fn,why){
  if(S.user)return fn();
  S.pending=fn;
  modal(`<div class="mi">${icon('lock','lg')}</div>
    <h2 id="mt">Você precisa entrar para continuar</h2>
    <p class="sub2">Ver o mapa é livre. Para ${esc(why||'adicionar ponto, apoiar, enviar foto ou votar')}, entre com sua conta. Seu nome não aparece no mapa.</p>
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn pri" id="gEnter">Entrar</button></div>`,
    m=>{m.querySelector('#gEnter').focus();m.querySelector('#gEnter').addEventListener('click',()=>{closeModal();go('conta')})},
    ()=>{S.pending=null},
    'entrar');
}
let modalClose=null;
function modal(html,init,onCancel,helpKey,opts){
  opts=opts||{};
  const closeBtn=opts.hideClose?'':`<button type="button" class="iconbtn" data-close aria-label="Fechar">${icon('close')}</button>`;
  const L2=$('#layer');
  L2.innerHTML=`<div class="scrim" id="scrim"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt">
    <div class="sheet-bar">
      <span class="sheet-hint">${opts.hint||'Janela'}</span>
      <button type="button" class="iconbtn help-btn" id="modalHelp" aria-label="Ajuda desta janela">?</button>
      ${closeBtn}
    </div>
    <div class="modal-body" id="modalBody">${html}</div></div></div>`;
  const sc=$('#scrim');modalClose=onCancel||null;
  sc.addEventListener('click',e=>{
    if(opts.lockScrim&&e.target===sc)return;
    if(e.target===sc||e.target.closest('[data-close]')){closeModal(true)}
  });
  const hb=sc.querySelector('#modalHelp');
  if(hb)hb.addEventListener('click',e=>{e.stopPropagation();openHelp(helpKey||'janela')});
  init&&init(sc);
}
function closeModal(cancel){const sc=$('#scrim');if(sc)sc.remove();if(cancel&&modalClose)modalClose();modalClose=null}
function share(p){
  const txt=`${p.t} (${p.b}). ${apoios(p)} ${apoios(p)===1?'vizinho já apoia':'vizinhos já apoiam'} no Mutirão. Você também vê isso? Entre no Mutirão e apoie para a associação levar ao vereador.`;
  const fallback=()=>modal(`<h2 id="mt">Copie e mande no grupo</h2><textarea class="textarea" id="shTxt" readonly>${esc(txt)}</textarea><button class="btn pri" data-close>Pronto</button>`,m=>{const ta=m.querySelector('#shTxt');ta.focus();ta.select()});
  try{navigator.clipboard.writeText(txt).then(()=>toast('Texto copiado. Cole no grupo do WhatsApp.','check'),fallback)}catch(e){fallback()}
}

/* ---------- painel ---------- */
function listItem(p,extra){
  return `<button class="listbtn" data-open="${p.id}"><span class="cicon">${icon(p.c)}</span><span class="grow"><b>${esc(p.t)}</b>
    <span class="meta"><span>${icon('pin','sm')}${esc(p.b)}</span><span>${icon('users','sm')}${apoios(p)}</span><span>${icon('clock','sm')}${tempo(daysOf(p))}</span></span></span>${extra||shape(p.s,18)}</button>`;
}
function bindOpen(root){root.querySelectorAll('[data-open]').forEach(b=>b.addEventListener('click',()=>openDetail(b.dataset.open)))}
function rankPos(p){const l=all().filter(x=>x.s!=='resolvido').sort((a,b)=>apoios(b)-apoios(a));return l.findIndex(x=>x.id===p.id)+1}


/* ---------- street view overlay ---------- */
function openSVLayer(lat,lng,title){
  const existing=$('#svLayer');if(existing){existing.remove();}
  const url='https://maps.google.com/maps?q=&layer=c&cbll='+lat+','+lng+'&output=embed&hl=pt';
  const el=document.createElement('div');
  el.id='svLayer';el.className='sv-layer';
  el.setAttribute('role','dialog');el.setAttribute('aria-label','Street View — '+title);
  el.innerHTML=`<div class="sv-bar"><span class="sv-title">${icon('ext','sm')}<b>Street View</b> · ${esc(title)}</span><button class="iconbtn sv-close" id="svClose" aria-label="Fechar Street View">${icon('close')}</button></div><div class="sv-wrap"><iframe class="sv-frame" src="${url}" allowfullscreen loading="lazy" title="Street View de ${esc(title)}"></iframe></div>`;
  document.getElementById('layer').appendChild(el);
  el.querySelector('#svClose').addEventListener('click',()=>el.remove());
  el.addEventListener('keydown',e=>{if(e.key==='Escape')el.remove();});
  el.querySelector('#svClose').focus();
}

/* ── transição de painel ── */
let _pTimer=null;
function transPanel(html){
  clearTimeout(_pTimer);
  if(window.matchMedia('(prefers-reduced-motion:reduce)').matches){panel.innerHTML=html;bindPanel();return;}
  panel.classList.add('p-exit');
  _pTimer=setTimeout(()=>{
    panel.innerHTML=html;
    panel.classList.remove('p-exit');
    panel.classList.add('p-enter');
    panel.addEventListener('animationend',()=>panel.classList.remove('p-enter'),{once:true});
    bindPanel();
  },90);
}

/* ════════════════════════════════════════════════════════════
   MAPA DE CALOR POR BAIRRO (choropleth)
   ════════════════════════════════════════════════════════════ */
let choroOn=false;
const _choroOrig=new Map();

function renderChoropleth(){
  const counts={};
  all().filter(p=>p.s!=='resolvido').forEach(p=>{counts[p.b]=(counts[p.b]||0)+1;});
  const vals=Object.values(counts),mx=vals.length?Math.max(...vals):1;
  bLayer.eachLayer(l=>{
    const name=l.feature.properties.n,cnt=counts[name]||0;
    _choroOrig.set(l._leaflet_id,{fillColor:l.options.fillColor,fillOpacity:l.options.fillOpacity});
    const t=cnt/mx;
    // escala: azul(0) → amarelo(0.5) → vermelho(1)
    let r,g,b;
    if(t<0.5){const u=t*2;r=Math.round(30+u*(255-30));g=Math.round(58+u*(212-58));b=Math.round(138+u*(0-138));}
    else{const u=(t-0.5)*2;r=255;g=Math.round(212*(1-u));b=0;}
    l.setStyle({fillColor:`rgb(${r},${g},${b})`,fillOpacity:cnt?0.42+t*0.45:0.06});
    l.bindTooltip(`<b>${esc(name)}</b><br>${cnt} problema${cnt!==1?'s':''}`,{sticky:true,className:'choro-tip'});
  });
  _renderChoroLegend(mx);
}

function _renderChoroLegend(mx){
  const ex=$('#choroLegend');if(ex)ex.remove();
  const div=document.createElement('div');div.id='choroLegend';div.className='choro-legend';
  div.innerHTML=`<div class="cl-title">${icon('rank','sm')}Problemas por bairro</div>
    <div class="cl-scale"></div>
    <div class="cl-labels"><span>0</span><span>${Math.round(mx/2)}</span><span>${mx}</span></div>
    <button class="cl-close iconbtn" id="choroLegendClose" aria-label="Fechar">${icon('close')}</button>`;
  document.getElementById('map').appendChild(div);
  $('#choroLegendClose').addEventListener('click',()=>{choroOn=false;clearChoropleth();updateChoroBtn();});
}

function clearChoropleth(){
  bLayer.eachLayer(l=>{
    if(_choroOrig.has(l._leaflet_id)){l.setStyle(_choroOrig.get(l._leaflet_id));_choroOrig.delete(l._leaflet_id);}
    if(l.unbindTooltip)l.unbindTooltip();
  });
  const leg=$('#choroLegend');if(leg)leg.remove();
}

function updateChoroBtn(){
  const btn=$('#choroToggle');
  if(btn){btn.setAttribute('aria-pressed',String(choroOn));btn.classList.toggle('active',choroOn);}
}

function toggleChoropleth(){
  choroOn=!choroOn;
  if(choroOn)renderChoropleth();else clearChoropleth();
  updateChoroBtn();
  toast(choroOn?'Mapa de calor ativado':'Mapa de calor desativado','rank');
}

/* ══════════════════════════════════════════════════════════
   COMPARTILHAR VIA WHATSAPP (recurso exclusivo)
   ══════════════════════════════════════════════════════════ */
function shareWhatsApp(p){
  const n=apoios(p),d=daysOf(p),catName=(CATS[p.c]||{}).n||p.c;
  const link=`https://maps.google.com/?q=${p.lat},${p.lng}`;
  const lines=[
    '🚨 *Mutirão · Recife*',
    `Problema em *${p.b}*`,
    '',
    `📍 *${p.t}*`,
    `📂 ${catName}`,
    `⏱ ${d} ${d===1?'dia':'dias'} sem resolução`,
    n?`👥 ${n} ${n===1?'vizinho apoia':'vizinhos apoiam'}`:'',
    '',
    `🗺 ${link}`,
    '',
    '_Reporte feito pelo app Mutirão — ninguém cobra sozinho._'
  ].filter(l=>l!==null);
  window.open('https://wa.me/?text='+encodeURIComponent(lines.join('\n')),'_blank','noopener');
}

function renderPanel(){
  const v=S.view;
  const body=v==='mapa'?vMapa():v==='detalhe'?vDetalhe():v==='ranking'?vRanking():v==='votacao'?vVotacao():v==='conta'?(S.user?vConta():vLogin()):v==='adicionar'?vAdicionar():v==='sucesso'?vSucesso():v==='alertas'?vAlertas():v==='panico'?vPanico():v==='panicoAdd'?vPanicoAdd():v==='panicoDetalhe'?vPanicoDetalhe():v==='obras'?vObras():v==='obraAdd'?vObraAdd():v==='obraDetalhe'?vObraDetalhe():v==='mensagens'?vMensagens():v==='lider'?vLider():vMapa();
  const bar=(typeof sheetBar==='function')?sheetBar(v):'';
  transPanel(bar+body);
}

function vMapa(){
  const pts=shown(), b=map.getBounds(), here=pts.filter(p=>b.contains([p.lat,p.lng])).sort((a,c)=>apoios(c)-apoios(a));
  const tot=all().reduce((s,p)=>s+apoios(p),0), sem=all().filter(p=>p.s==='sem'||p.s==='paliativo').length;
  const filtered=S.filt.cats.size<Object.keys(CATS).length||S.filt.st.size<Object.keys(STATUS).length;
  return `<div class="pin-inner">
    <div class="ph"><span class="eyebrow">Recife · mapa dos moradores</span><h2>O que o bairro está vendo</h2>
      <p>Veja o que os vizinhos marcaram: obra que não veio, obra que não resolveu e paliativo. Ver é livre; para marcar, apoiar ou votar, entre na sua conta.</p></div>
    <div class="stats"><div><b>${all().length}</b><span>pontos</span></div><div><b>${tot}</b><span>apoios</span></div><div><b>${sem}</b><span>esperando solução</span></div></div>
    <div class="nav-hint-card">
      <b>Menu principal (sempre à mão)</b>
      <p class="sub2">No celular: barra de baixo com Mapa, Ranking, Votação, Alertas e Conta. No computador: menu no topo. No mapa: botões amarelo e vermelho no canto.</p>
      <div class="row">
        <button type="button" class="btn sec" data-go="ranking">${icon('rank','sm')}Ranking</button>
        <button type="button" class="btn sec" data-go="votacao">${icon('vote','sm')}Votação</button>
        <button type="button" class="btn sec" data-go="conta">${icon('user','sm')}Conta</button>
      </div>
    </div>
    <button class="btn acc full" id="pAdd">${icon('plus')}Adicionar ponto</button>
    <div class="kv" style="justify-content:space-between"><h3 class="sec">Neste trecho do mapa (${here.length})</h3>
      <button class="btn ghost" id="pFilt">${icon('filter','sm')}${filtered?'Filtros ativos':'Filtrar'}</button></div>
    <div class="list">${here.slice(0,12).map(p=>listItem(p)).join('')||'<p class="note">Nenhum ponto neste trecho. Afaste o mapa ou limpe os filtros.</p>'}</div>
    ${here.length>12?`<p class="sub2">Mais ${here.length-12} pontos neste trecho. Aproxime o mapa para ver.</p>`:''}
    <p class="example">Pontos de exemplo para o protótipo</p>
    <p class="foot-note">Feito pela comunidade. Não é um site da prefeitura.</p></div>`;
}

function vDetalhe(){
  const p=byId(S.sel);if(!p)return vMapa();
  const n=apoios(p), sup=p.seed&&S.supported.has(p.id), mine=!p.seed, pos=rankPos(p), d=daysOf(p);
  const ph=photosOf(p), nt=notesOf(p), tl=timeline(p);
  return `<div class="pin-inner">
    <div class="dhead"><div style="flex:1;min-width:0;display:grid;gap:8px">
      <div class="kv">${catChip(p.c)}${stChip(p.s)}</div>
      <h2>${esc(p.t)}</h2>
      <p class="sub2">${esc(p.b)} · Região ${RPA[p.r]} · marcado ${d<1?'hoje':'há '+tempo(d)}</p></div></div>
    <div>
      <div class="gallery-hd"><h3 class="sec" style="margin:0">${icon('camera','sm')}Fotos${ph.filter(x=>x.img).length?` <span class="badge-cnt">${ph.filter(x=>x.img).length}</span>`:''}</h3></div>
      <div class="gallery" aria-label="Fotos dos moradores">${ph.map(x=>`<figure class="ph-item" style="margin:0">${x.svg?`<div class="ph-ex">${x.svg}</div>`:`<img src="${x.img}" alt="Foto de morador" loading="lazy">`}<figcaption>${esc(x.cap)}</figcaption></figure>`).join('')}<button class="ph-add" id="dPhoto2">${icon('camera','lg')}Enviar foto</button></div></div>
    <div class="support"><span class="num">${n}</span><b>${n===1?'vizinho apoia':'vizinhos apoiam'}</b>
      <span class="sub2">${p.s==='resolvido'?'Resolvido':pos?`${pos}º no ranking do Recife`:''}${mine?' · você marcou este ponto':''}</span></div>
    ${p.s==='resolvido'?'':(mine?`<button class="btn done full" disabled>${icon('check')}Você marcou este ponto</button>`:
      sup?`<button class="btn done full" id="dSup">${icon('check')}Você apoia · tocar para retirar</button>`:
      `<button class="btn acc full" id="dSup">${icon('users')}Eu também vejo isso · Apoiar</button>`)}
    <div class="row">
      <button class="btn sec" id="dPhoto">${icon('camera')}Enviar foto</button>
      <button class="btn sec" id="dNote">${icon('note')}Adicionar nota</button>
      <button class="btn sec" id="dShare">${icon('share')}Compartilhar</button>
      <button class="btn sec" id="dStreetView">${icon('ext')}Street View</button>
      <button class="btn-wa" id="dWhatsApp">${icon('whatsapp','sm')}WhatsApp</button></div>
    <form id="noteForm" class="field" hidden novalidate>
      <label for="noteTxt">Sua nota</label>
      <textarea class="textarea" id="noteTxt" maxlength="280" placeholder="Ex.: Hoje choveu e a água entrou de novo."></textarea>
      <span class="ferr">${icon('alert','sm')}Escreva alguma coisa antes de publicar.</span>
      <div class="row"><button type="button" class="btn ghost" id="noteCancel">Cancelar</button><button class="btn pri">Publicar nota</button></div></form>
    ${p.ref?`<p class="sub2">${icon('pin','sm')} Referência: ${esc(p.ref)} (visível só para a associação)</p>`:''}
    <section style="display:grid;gap:12px"><h3 class="sec">O que já aconteceu</h3>
      <ol class="tl">${tl.map(e=>`<li class="${e.c||''}"><time>${e.c==='now'||e.c==='bad'&&e.t===NOW?'agora':fmt(e.t)}</time>${esc(e.x)}</li>`).join('')}</ol></section>
    ${paraOndeVai(p)}
    <section style="display:grid;gap:10px"><h3 class="sec">Notas dos moradores (${nt.length})</h3>
      <div class="notes">${nt.map(x=>`<div class="nt"><small>${esc(x.who)} · ${x.t>=NOW-DAY?'hoje':'há '+tempo(Math.round((NOW-x.t)/DAY))}</small>${esc(x.x)}</div>`).join('')||'<p class="sub2">Ninguém escreveu ainda.</p>'}</div></section>
    ${p.seed?'<p class="example">Ponto de exemplo</p>':''}
  </div>`;
}

function areaSel(id){
  return `<div class="field"><label for="${id}">Região</label><select class="select" id="${id}">
    <option value="all"${S.area==='all'?' selected':''}>Todo o Recife</option>
    ${Object.keys(RPA).map(k=>`<option value="${k}"${S.area===k?' selected':''}>Região ${RPA[k]}</option>`).join('')}</select></div>`;
}
const inArea=p=>S.area==='all'||String(p.r)===S.area;
function vRanking(){
  const l=all().filter(p=>p.s!=='resolvido'&&inArea(p)).sort((a,b)=>S.rankMode==='apoios'?apoios(b)-apoios(a):daysOf(b)-daysOf(a)).slice(0,10);
  return `<div class="pin-inner">
    <div class="ph"><span class="eyebrow">Ranking</span><h2>O que mais pesa no bairro</h2>
      <p>Os 3 primeiros de cada região entram na votação do mês da associação.</p></div>
    ${areaSel('areaR')}
    <div class="seg" role="group" aria-label="Ordenar"><button aria-pressed="${S.rankMode==='apoios'}" data-rm="apoios">Mais apoiados</button><button aria-pressed="${S.rankMode==='tempo'}" data-rm="tempo">Mais tempo esperando</button></div>
    <ol class="list" style="list-style:none;margin:0;padding:0">${l.map((p,i)=>`<li class="rank${i<3&&S.rankMode==='apoios'?' top':''}"><span class="pos">${i+1}º</span>
      <div class="rank-vote-row">${listItem(p)}
        ${voteOptsIn(String(p.r)).some(o=>o.id===p.id)
          ?`<button type="button" class="btn sec btn-vote-quick" data-go-vote="${p.id}" data-area-r="${p.r}">${icon('vote','sm')} Votar neste problema</button>`
          :`<p class="sub2 vote-off">${p.s==='vereador'?'Já foi levado ao vereador.':p.s==='vistoria'?'Já teve vistoria. Agora a cobrança é pela obra.':'Ainda fora da votação: entram os 3 mais apoiados da região.'}</p>`}
      </div></li>`).join('')||'<li class="note">Nenhum problema aberto nesta região.</li>'}</ol>
    <div class="sticky-cta"><button class="btn acc full" id="toVote">${icon('vote')}Ir para a votação do mês</button></div>
  </div>`;
}
/* Os 3 problemas abertos mais apoiados de uma região entram na votação do mês */
function voteOptsIn(area){return all().filter(p=>(area==='all'||String(p.r)===area)&&(p.s==='sem'||p.s==='paliativo'||p.s==='associacao')).sort((a,b)=>apoios(b)-apoios(a)).slice(0,3)}
function voteOpts(){return voteOptsIn(S.area)}
function vVotacao(){
  const opts=voteOpts(), mes=new Date().toLocaleDateString('pt-BR',{month:'long'}), voted=S.votes[S.area];
  let body;
  if(!opts.length)body='<p class="note">Ainda não há problemas suficientes nesta região para votar.</p>';
  else if(voted&&opts.some(o=>o.id===voted)){
    const vs=opts.map(o=>Math.round(apoios(o)*.55)+hash(o.id)%17+(o.id===voted?1:0)), tot=vs.reduce((a,b)=>a+b,0);
    body=`<div class="alert" style="border-color:var(--ok);background:var(--ok-bg)">${icon('check')}<div><b style="color:var(--ok)">Seu voto foi registrado.</b> Resultado parcial da região. A associação recebe o resultado no dia 1º.</div></div>
      <div class="card" style="display:grid;gap:14px">${opts.map((o,i)=>{const pc=Math.round(vs[i]*100/tot);return `<div class="res"><div class="top"><span>${esc(o.t)}${o.id===voted?' · seu voto':''}</span><span>${pc}%</span></div><span class="sub2">${esc(o.b)} · ${vs[i]} votos</span><div class="bar${o.id===voted?' me':''}"><i style="width:${pc}%"></i></div></div>`}).join('')}</div>
      <button class="btn ghost" id="reVote">Mudar meu voto</button>`;
  }else body=`<form id="voteForm" novalidate style="display:grid;gap:12px"><fieldset style="border:0;padding:0;margin:0;display:grid;gap:10px" class="field" id="voteField"><legend class="flabel" style="margin-bottom:8px">Escolher</legend>
      ${opts.map((o,i)=>`<label class="opt"><input type="radio" name="vote" value="${o.id}"${S.votePre===o.id?' checked':''}><span class="box"><span class="radio"></span><span><b>Opção ${i+1}: ${esc(o.t)}</b><br><small>${esc(o.b)} · ${apoios(o)} apoios · esperando há ${tempo(daysOf(o))}</small></span></span></label>`).join('')}
      <span class="ferr">${icon('alert','sm')}Escolha uma opção para votar.</span></fieldset>
      <button class="btn acc full">${icon('check')}Confirmar meu voto</button></form>`;
  return `<div class="pin-inner">
    <div class="ph"><span class="eyebrow">Votação de ${mes}</span><h2>Qual problema a associação leva ao vereador primeiro?</h2>
      <p>Um voto por pessoa em cada região. Entram os 3 mais apoiados do ranking.</p></div>
    ${areaSel('areaV')}${body}
    <p class="foot-note">Feito pela comunidade. Não é um site da prefeitura.</p></div>`;
}

function vLogin(){
  const c=S.create;
  return `<div class="pin-inner"><form class="loginbox" id="loginForm" novalidate>
    <div class="logo-big"><span class="mark">${icon('users','lg')}</span><b>Mutirão</b></div>
    <p class="sub2" style="text-align:center">${c?'Crie sua conta para marcar pontos, apoiar e votar.':'Entre para marcar pontos, apoiar e votar. Para ver o mapa não precisa de conta.'}</p>
    ${S.pending?`<div class="note">${icon('arrow')}Depois de entrar, você volta para o que estava fazendo.</div>`:''}
    ${c?`<div class="field" id="fName"><label for="lgName">Como quer ser chamado(a)</label><input class="input" id="lgName" autocomplete="nickname" placeholder="Ex.: Marluce"><span class="hint">Aparece só para você. No mapa ninguém vê seu nome.</span><span class="ferr">${icon('alert','sm')}Digite um nome.</span></div>`:''}
    <div class="field" id="fUser"><label for="lgUser">Login</label><input class="input" id="lgUser" autocomplete="username" placeholder="E-mail ou celular"><span class="ferr">${icon('alert','sm')}Digite seu e-mail ou celular.</span></div>
    <div class="field" id="fPass"><label for="lgPass">Senha</label><input class="input" id="lgPass" type="password" autocomplete="${c?'new-password':'current-password'}"><span class="ferr">${icon('alert','sm')}A senha precisa ter pelo menos 4 caracteres.</span></div>
    <div class="field" id="fBairro"><label for="lgBairro">Seu bairro</label><select class="select" id="lgBairro"><option value="">Escolha o bairro</option>${(BAIRROS.features||[]).map(f=>f.properties.n).sort((a,b)=>a.localeCompare(b,'pt')).map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select><span class="hint">As mensagens e o painel do líder usam este bairro.</span><span class="ferr">${icon('alert','sm')}Escolha o bairro onde você mora.</span></div>
    <button class="btn pri full">${c?'Criar conta':'Entrar'}</button>
    <button type="button" class="btn ghost" id="lgToggle">${c?'Já tenho conta. Entrar':'Ainda não tem conta? Criar conta'}</button>
    <div class="note">${icon('lock')}<span>Protótipo: qualquer e-mail ou celular com senha de 4 ou mais caracteres funciona. Nada sai do seu navegador.</span></div>
    <p class="foot-note">Feito pela comunidade. Não é um site da prefeitura.</p></form></div>`;
}
function vConta(){
  const mine=S.mine, sup=S.supported.size, votes=Object.keys(S.votes).length;
  const ms=[{x:'Apoiar 3 problemas do seu bairro',v:Math.min(sup,3),of:3},{x:'Marcar 1 ponto com foto',v:mine.some(p=>(p.photos||[]).length)?1:0,of:1},{x:'Votar na votação do mês',v:votes?1:0,of:1}];
  const done=ms.every(m=>m.v>=m.of);
  return `<div class="pin-inner">
    <div class="conta-head">
      <div class="conta-id">
        <span class="avatar conta-av">${esc(S.user.name[0].toUpperCase())}</span>
        <div class="conta-meta">
          <h2>Olá, ${esc(S.user.name)}</h2>
          <p class="sub2">${esc(S.user.login)}${S.user.bairro?' · '+esc(S.user.bairro):''}</p>
        </div>
        <button class="btn ghost" id="logout">Sair</button>
      </div>
      <div class="conta-actions">
        <button class="btn sec" id="goMsgs">${icon('note','sm')}Mensagens</button>
        <button class="btn sec" id="goLider">${icon('users','sm')}Painel do líder</button>
      </div>
    </div>
    <div class="stats"><div><b>${mine.length}</b><span>pontos marcados</span></div><div><b>${sup}</b><span>apoios dados</span></div><div><b>${votes}</b><span>votos</span></div></div>
    <section style="display:grid;gap:10px"><h3 class="sec">Seus pontos</h3>
      ${mine.length?`<div class="list">${mine.slice().reverse().map(p=>listItem(p)).join('')}</div>`:`<p class="note">${icon('pin')}Você ainda não marcou nenhum ponto.</p>`}
      <button class="btn acc" id="cAdd">${icon('plus')}Adicionar ponto</button></section>
    <section class="card" style="display:grid;gap:8px"><span class="eyebrow">Apoiadores do bairro · ideia em teste</span>
      <h3 class="sec">Ajude o bairro e ganhe desconto no comércio local</h3>
      <div>${ms.map(m=>`<div class="mission">${m.v>=m.of?`<span class="ok">${icon('check')}</span>`:icon('clock')}<span>${m.x}</span><em>${m.v}/${m.of}</em></div>`).join('')}</div>
      <div class="coupon${done?'':' locked'}">${done?`<b>5% na Padaria do Alto</b><span style="font-size:20px;font-weight:900;letter-spacing:.08em">MUT-${(hash(S.user.login)%9000+1000)}</span><small>Vale 1 vez por semana. Mostre no caixa.</small>`:`<b>${icon('gift','sm')} Desconto bloqueado</b><small>Complete as 3 missões para liberar 5% numa loja apoiadora do bairro.</small>`}</div>
      <p class="sub2">A loja não vê seu nome nem o que você marcou. Lojas de exemplo.</p></section>
    <p class="foot-note">Feito pela comunidade. Não é um site da prefeitura.</p></div>`;
}
function vAdicionar(){
  const d=S.draft||{};
  return `<form class="pin-inner" id="addForm" novalidate>
    <div class="dhead"><div style="flex:1"><span class="eyebrow">Novo ponto</span><h2>Contar o problema</h2>
      <p class="sub2">Pode corrigir qualquer campo antes de enviar. Use Voltar se quiser parar.</p></div></div>
    <p class="form-reassure">${icon('check','sm')} Nada é enviado até você tocar em <b>Publicar no mapa</b>. Dá para limpar os textos e trocar o local.</p>
    <div class="card kv"><span class="cicon" style="width:44px;height:44px;border-radius:50%;background:var(--accent);color:#0B0B0F;display:grid;place-items:center;border:2px solid #0B0B0F">${icon('pin')}</span>
      <div style="flex:1;min-width:0"><b>${esc(d.b)}</b><div class="sub2">Local aproximado · Região ${RPA[d.r]||''}</div></div>
      <button type="button" class="btn ghost" id="chgLoc">Trocar local</button></div>
    <fieldset class="field" id="fCat" style="border:0;padding:0;margin:0"><legend class="flabel" style="margin-bottom:8px">Que tipo de problema?</legend>
      <div class="cats">${Object.keys(CATS).map(k=>`<label class="choice"><input type="radio" name="cat" value="${k}"${d.c===k?' checked':''}><span>${icon(k,'lg')}${CATS[k].n}</span></label>`).join('')}</div>
      <span class="ferr">${icon('alert','sm')}Escolha o tipo de problema.</span></fieldset>
    <div class="field" id="fTitle"><label for="aTitle">Em uma frase, o que está acontecendo?</label>
      <input class="input" id="aTitle" maxlength="80" value="${esc(d.t||'')}" placeholder="Ex.: Barreira cedendo atrás da escadaria">
      <span class="ferr">${icon('alert','sm')}Escreva em poucas palavras o que está acontecendo.</span></div>
    <div class="field"><label for="aRef">Rua ou ponto de referência</label>
      <input class="input" id="aRef" maxlength="100" value="${esc(d.ref||'')}" placeholder="Ex.: perto da escola municipal, ao lado do ponto de ônibus">
      <span class="hint">Opcional. Só a associação vê.</span></div>
    <div class="field"><label for="aDesc">Detalhes que ajudam (tamanho, tempo, risco)</label>
      <textarea class="textarea" id="aDesc" maxlength="400" placeholder="Ex.: Começou há 2 meses. Atinge 3 casas. Quando chove forte a terra desce. Já ligaram para a Defesa Civil.">${esc(d.desc||'')}</textarea>
      <span class="hint">Opcional, mas ajuda muito. Diga desde quando, quem é afetado e se já tentaram resolver.</span></div>
    <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="flabel" style="margin-bottom:8px">A prefeitura já mexeu aqui?</legend>
      <div class="choices">${[['nunca','Nunca mexeu'],['paliativo','Fez, mas voltou'],['naosei','Não sei']].map(o=>`<label class="choice"><input type="radio" name="pal" value="${o[0]}"${(d.pal||'naosei')===o[0]?' checked':''}><span>${o[1]}</span></label>`).join('')}</div></fieldset>
    <div class="field"><span class="flabel">Fotos</span>
      <div class="gallery">${(d.photos||[]).map((u,i)=>`<figure class="ph-item" style="margin:0;flex-basis:150px"><img src="${u}" alt="Foto anexada ${i+1}"><figcaption>Foto ${i+1}</figcaption></figure>`).join('')}
        <button type="button" class="ph-add" id="aPhoto">${icon('camera','lg')}Anexar foto</button></div>
      <span class="hint">Opcional, mas ajuda muito. Evite mostrar rosto ou número da casa.</span></div>
    <div class="note">${icon('eye')}<span>No mapa aparece só o tipo, a foto e um ponto aproximado. Seu nome não aparece.</span></div>
    <div class="row">
      <button type="button" class="btn ghost" id="aClear">${icon('close','sm')}Limpar textos</button>
      <button type="submit" class="btn acc full">${icon('plus')}Publicar no mapa</button>
    </div>
  </form>`;
}
function vSucesso(){
  const p=byId(S.lastAdded);if(!p)return vMapa();
  return `<div class="pin-inner" style="text-align:center;justify-items:center">
    <div class="success-banner" role="status" aria-live="polite">
      <div class="ok-ico">${icon('check','lg')}</div>
      <h2 style="font-size:26px;font-weight:900;margin:0">Problema registrado com sucesso!</h2>
      <p class="sub2" style="max-width:36ch;margin:0">Seu ponto já aparece no mapa. Os vizinhos podem ver e apoiar. Quanto mais apoio, mais chance de entrar na votação do mês.</p>
    </div>
    <div class="card" style="width:100%;text-align:left">${listItem(p)}</div>
    <button class="btn acc full" id="sShare">${icon('share')}Chamar vizinhos no WhatsApp</button>
    <button class="btn sec full" id="sSee">${icon('map')}Ver no mapa</button>
    <p class="note" style="text-align:left">${icon('users')}Próximo passo: os 3 problemas mais apoiados de cada região entram na votação da associação.</p></div>`;
}

/* ---------- eventos do painel ---------- */
function bindPanel(){
  bindOpen(panel);
  const on=(id,ev,fn)=>{const el=panel.querySelector('#'+id);if(el)el.addEventListener(ev,fn)};
  on('navBack','click',goBack);
  on('navHelp','click',()=>openHelp(S.view));
  on('navClose','click',()=>{if(S.view==='adicionar'||S.view==='pick'){S.draft=null}closeToMap();});
  on('pAdd','click',startAdd);on('cAdd','click',startAdd);
  on('pFilt','click',openFilters);
  on('dClose','click',()=>go('mapa'));
  const p=S.sel&&byId(S.sel);
  on('dSup','click',()=>need(()=>{openDetail(p.id);toggleSupport(p)},'apoiar'));
  const photo=()=>need(()=>{if(S.view!=='detalhe'||S.sel!==p.id){openDetail(p.id);toast('Pronto. Toque em Enviar foto de novo.','camera')}else pickFile(p.id)},'enviar foto');
  on('dPhoto','click',photo);on('dPhoto2','click',photo);
  on('dNote','click',()=>need(()=>{openDetail(p.id);const f=$('#noteForm');f.hidden=false;$('#noteTxt').focus()},'adicionar nota'));
  on('dShare','click',()=>share(p));
  on('dStreetView','click',()=>{if(p)openSVLayer(p.lat,p.lng,p.t);});
  on('dWhatsApp','click',()=>{if(p)shareWhatsApp(p);});
  on('dPedido','click',()=>{if(p)openPedido(p);});
  on('dProt','click',()=>need(()=>{openDetail(p.id);openProt(p)},'registrar o protocolo'));
  on('noteCancel','click',()=>{$('#noteForm').hidden=true});
  on('noteForm','submit',e=>{e.preventDefault();const t=$('#noteTxt').value.trim(),f=$('#noteForm');if(!t){f.classList.add('err');$('#noteTxt').focus();return}
    (S.notes[p.id]=S.notes[p.id]||[]).push({x:t,t:Date.now()});save();renderPanel();toast('Nota publicada.','check')});
  ['areaR','areaV'].forEach(id=>on(id,'change',e=>{S.area=e.target.value;S.votePre=null;renderPanel()}));
  panel.querySelectorAll('[data-rm]').forEach(b=>b.addEventListener('click',()=>{S.rankMode=b.dataset.rm;renderPanel()}));
  on('toVote','click',()=>go('votacao'));
  on('reVote','click',()=>{delete S.votes[S.area];save();renderPanel()});
  on('voteForm','submit',e=>{e.preventDefault();const c=panel.querySelector('input[name=vote]:checked'),fs=$('#voteField');
    if(!c){fs.classList.add('err');return}fs.classList.remove('err');
    const area=S.area,id=c.value;need(()=>{S.area=area;S.votes[area]=id;S.votePre=null;
      if(save()===false){delete S.votes[area];toast('Não deu para salvar o voto neste aparelho. Tente de novo.','alert');return}
      go('votacao');toast('Voto registrado.','check')},'votar')});
  on('loginForm','submit',doLogin);
  on('lgToggle','click',()=>{S.create=!S.create;renderPanel()});
  on('goMsgs','click',()=>go('mensagens'));
  on('goLider','click',()=>{if(S.user){if(S.user.role!=='lider'){S.user.role='lider';save();toast('Modo líder ativado','users');}go('lider');}});
  on('logout','click',()=>{S.user=null;save();renderTop();go('mapa');toast('Você saiu da conta.');});
  on('aClear','click',()=>{if(!S.draft)return;S.draft.t='';S.draft.ref='';S.draft.desc='';const t=$('#aTitle'),rf=$('#aRef'),d=$('#aDesc');if(t)t.value='';if(rf)rf.value='';if(d)d.value='';toast('Textos limpos. O local e o tipo continuam.','check');});
  on('chgLoc','click',()=>{keepDraft();go('pick')});
  on('aPhoto','click',()=>{keepDraft();pickFile('draft')});
  on('addForm','input',keepDraft);on('addForm','change',keepDraft);
  on('addForm','submit',submitAdd);
  on('sShare','click',()=>share(byId(S.lastAdded)));
  on('sSee','click',()=>openDetail(S.lastAdded));
  panel.querySelectorAll('[data-go-vote]').forEach(b=>b.addEventListener('click',e=>{
    e.stopPropagation();
    const rr=b.getAttribute('data-area-r');
    if(rr!=null && rr!=='') S.area=String(rr);
    S.votePre=b.dataset.goVote;
    go('votacao');
    toast('O problema já vem marcado. Confirme o voto.','check');
  }));
  panel.querySelectorAll('[data-go]').forEach(b=>{
    if(b.closest('.tabbar')||b.closest('.topnav'))return;
    b.addEventListener('click',()=>go(b.dataset.go));
  });
  // Fase 1: bind after each panel render (on is in this closure)
  bindNewFeatures(S.view, on);
}
function openDetail(id){const p=byId(id);if(!p)return;
  if(!shown().includes(p)){S.filt.cats.add(p.c);S.filt.st.add(p.s);renderMarkers()}
  select(id);go('detalhe');focusPoint(p)}
function toggleSupport(p){
  if(S.supported.has(p.id)){S.supported.delete(p.id);toast('Apoio retirado.')}
  else{S.supported.add(p.id);toast(`Apoio registrado. Agora são ${apoios(p)} vizinhos.`,'check')}
  save();renderPanel();
}
function doLogin(e){
  e.preventDefault();
  const u=$('#lgUser').value.trim(),pw=$('#lgPass').value,nm=$('#lgName')?$('#lgName').value.trim():'',bairro=$('#lgBairro')?$('#lgBairro').value:'';
  let ok=true;
  const flag=(id,bad)=>{$('#'+id).classList.toggle('err',bad);if(bad)ok=false};
  if(S.create)flag('fName',!nm);flag('fUser',!u);flag('fPass',pw.length<4);flag('fBairro',!bairro);
  if(!ok){const f=panel.querySelector('.field.err input,.field.err select');f&&f.focus();return}
  const name=nm||(u.includes('@')?u.split('@')[0]:'Vizinho(a)');
  S.user={name:name.charAt(0).toUpperCase()+name.slice(1),login:u,bairro,role:'morador'};S.create=false;save();renderTop();
  toast(`Você entrou como ${S.user.name}.`,'check');
  const fn=S.pending;S.pending=null;if(fn)fn();else go('conta');
}
function startAdd(){need(()=>{S.draft={photos:[]};if(map.getZoom()<15)map.setZoom(15);go('pick')},'adicionar um ponto')}

/* ════════════════════════════════════════════════════════════
   GPS · GEOCODIFICAÇÃO · PESQUISA (Nominatim / OSM — sem API)
   ════════════════════════════════════════════════════════════ */

function getGPS(cb){
  if(!navigator.geolocation)return cb(null,'GPS não suportado neste dispositivo.');
  const btn=$('#pickGpsBtn');
  if(btn){btn.classList.add('gps-spin');btn.disabled=true;}
  navigator.geolocation.getCurrentPosition(
    p=>{
      if(btn){btn.classList.remove('gps-spin');btn.disabled=false;}
      cb({lat:p.coords.latitude,lng:p.coords.longitude,acc:Math.round(p.coords.accuracy)});
    },
    e=>{
      if(btn){btn.classList.remove('gps-spin');btn.disabled=false;}
      const m={1:'Permissão negada. Habilite o GPS.',2:'Localização indisponível.',3:'Tempo esgotado.'};
      cb(null,m[e.code]||'Erro de GPS.');
    },
    {enableHighAccuracy:true,timeout:12000,maximumAge:60000}
  );
}

let _rgTimer=null;
async function reverseGeocode(lat,lng){
  try{
    const r=await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=pt-BR&zoom=17`,
      {headers:{'User-Agent':'Mutirao-Recife/1.0'}}
    );
    if(!r.ok)return null;
    const d=await r.json();
    if(!d.address)return null;
    const a=d.address;
    const road=[a.road||a.pedestrian||a.path,a.house_number].filter(Boolean).join(', ');
    return road||a.suburb||a.neighbourhood||a.city_district||'';
  }catch(e){return null;}
}

let _srTimer=null;
async function geocodeSearch(q){
  try{
    const r=await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q+', Recife')}&format=json&limit=5&accept-language=pt-BR&countrycodes=br`,
      {headers:{'User-Agent':'Mutirao-Recife/1.0'}}
    );
    if(!r.ok)return[];
    return await r.json();
  }catch(e){return[];}
}

function updatePick(){
  const c=map.getCenter(),b=bairroAt(c.lat,c.lng);
  const wh=$('#pickWhere');
  if(wh)wh.innerHTML=b?`${icon('pin','sm')} ${esc(b.n)} · Região ${RPA[b.r]}`:`<span style="color:var(--err)">${icon('alert','sm')} Fora do Recife</span>`;
  const ok=$('#pickOk');if(ok)ok.disabled=!b;
  const co=$('#pickCoords');
  if(co)co.textContent=`${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`;
  clearTimeout(_rgTimer);
  _rgTimer=setTimeout(async()=>{
    const addr=await reverseGeocode(c.lat,c.lng);
    const adEl=$('#pickAddr');if(adEl)adEl.textContent=addr||'';
  },900);
}
$('#pickCancel').addEventListener('click',()=>{const ret=S.draft&&S.draft._returnTo;if(ret){S.draft._returnTo=undefined;go(ret);return;}if(S.draft&&S.draft.b)go('adicionar');else{S.draft=null;go('mapa')}});
$('#pickOk').addEventListener('click',()=>{const c=map.getCenter(),b=bairroAt(c.lat,c.lng);if(!b)return;
  S.draft=Object.assign(S.draft||{photos:[]},{lat:+c.lat.toFixed(5),lng:+c.lng.toFixed(5),b:b.n,r:b.r});const ret=S.draft&&S.draft._returnTo;if(ret){S.draft._returnTo=undefined;go(ret);}else go('adicionar');});

/* GPS button */
document.addEventListener('click',e=>{
  if(!e.target.closest('#pickGpsBtn'))return;
  e.stopPropagation();
  getGPS((pos,err)=>{
    if(err){toast(err,'alert');return;}
    const ll=L.latLng(pos.lat,pos.lng);
    if(recB&&!recB.pad(.3).contains(ll)){toast('Localização fora da área do Recife.','alert');return;}
    map.flyTo(ll,16,{animate:true,duration:0.6});
    toast(`GPS · precisão ±${pos.acc}m`,'check');
  });
});

/* Busca de endereço no modo pick */
/* Busca no modo "marcar local":
   - enquanto digita: só bairros da lista local (sem internet, instantâneo);
   - ruas: só quando a pessoa pede (Enter ou "Buscar rua"), porque o Nominatim
     não permite autocompletar a cada letra. */
function localBairros(q){
  const n=norm(q);
  return BAIRROS.features.map(f=>f.properties).filter(p=>norm(p.n).includes(n))
    .sort((a,b)=>norm(a.n).indexOf(n)-norm(b.n).indexOf(n)).slice(0,5)
    .map(p=>({lat:p.c[0],lng:p.c[1],label:p.n,sub:'bairro'}));
}
function showPickSuggest(items,q){
  const ul=$('#pickSuggest');if(!ul)return;
  const rua=q&&q.length>=3?`<li data-rua="${esc(q)}">${icon('search','sm')} Buscar rua: “${esc(q)}”</li>`:'';
  if(!items.length&&!rua){ul.hidden=true;return;}
  ul.innerHTML=items.map(r=>`<li data-lat="${r.lat}" data-lng="${r.lng}">${esc(r.label)}${r.sub?` <small>${esc(r.sub)}</small>`:''}</li>`).join('')+rua;
  ul.hidden=false;
}
async function buscarRua(q){
  const ul=$('#pickSuggest');if(!ul)return;
  ul.innerHTML='<li class="pb-msg">Buscando…</li>';ul.hidden=false;
  const res=(await geocodeSearch(q)).map(r=>({lat:+r.lat,lng:+r.lon,label:r.display_name.split(',').slice(0,3).join(', ')}))
    .filter(r=>recB.pad(.1).contains([r.lat,r.lng]));
  if(!res.length){ul.innerHTML='<li class="pb-msg">Não achamos essa rua. Tente o nome do bairro ou arraste o mapa.</li>';return;}
  showPickSuggest(res);
}
document.addEventListener('click',e=>{
  const li=e.target.closest('#pickSuggest li');if(!li)return;
  if(li.dataset.rua!==undefined){buscarRua(li.dataset.rua);return;}
  if(!li.dataset.lat)return;
  const lat=+li.dataset.lat,lng=+li.dataset.lng;
  map.flyTo([lat,lng],16,{animate:true,duration:0.6});
  $('#pickSuggest').hidden=true;
  const inp=$('#pickSearch');if(inp)inp.value='';
});
document.addEventListener('input',e=>{
  if(e.target.id!=='pickSearch')return;
  const q=e.target.value.trim();
  const cl=$('#pickSearchClear');if(cl)cl.hidden=!q;
  if(q.length<2){$('#pickSuggest').hidden=true;return;}
  showPickSuggest(localBairros(q),q);
});
document.addEventListener('keydown',e=>{
  if(e.target.id!=='pickSearch'||e.key!=='Enter')return;
  e.preventDefault();
  const q=e.target.value.trim();if(q.length>=3)buscarRua(q);
});
document.addEventListener('click',e=>{
  if(e.target.id==='pickSearchClear'){
    const inp=$('#pickSearch');if(inp)inp.value='';
    $('#pickSuggest').hidden=true;
    e.target.hidden=true;
  }
});
function keepDraft(){
  const f=$('#addForm');if(!f||!S.draft)return;
  const c=f.querySelector('input[name=cat]:checked'),pl=f.querySelector('input[name=pal]:checked');
  Object.assign(S.draft,{c:c?c.value:S.draft.c,pal:pl?pl.value:S.draft.pal,t:$('#aTitle').value,ref:$('#aRef').value,desc:$('#aDesc').value});
}
function submitAdd(e){
  e.preventDefault();keepDraft();const d=S.draft;let ok=true;
  $('#fCat').classList.toggle('err',!d.c);if(!d.c)ok=false;
  $('#fTitle').classList.toggle('err',!(d.t||'').trim());if(!(d.t||'').trim())ok=false;
  if(!ok){(panel.querySelector('.field.err input')||panel.querySelector('.field.err')).focus?.();panel.querySelector('.field.err').scrollIntoView({block:'center',behavior:'smooth'});return}
  /* Privacidade: o ponto publicado fica em local aproximado (3 casas decimais, cerca de 100 m) */
  const lat=+(+d.lat).toFixed(3),lng=+(+d.lng).toFixed(3);
  const p={id:'u'+Date.now(),t:d.t.trim(),c:d.c,s:d.pal==='paliativo'?'paliativo':'sem',b:d.b,r:d.r,a:1,lat,lng,created:Date.now(),ref:(d.ref||'').trim(),desc:(d.desc||'').trim(),photos:d.photos||[]};
  S.mine.push(p);
  const salvo=save();
  if(salvo===false){
    /* nada foi gravado: não mostrar "sucesso" */
    S.mine.pop();
    toast('Não deu para salvar neste aparelho: o espaço do navegador acabou. Tente sem fotos.','alert');
    return;
  }
  S.draft=null;S.lastAdded=p.id;renderMarkers();
  renderPanicoMarkers();
  renderObraMarkers();
  if(salvo==='ok')toast('Problema registrado com sucesso!','check');
  else toast('Problema registrado, mas sem as fotos: o espaço do navegador acabou.','alert');
  go('sucesso');
  map.setView([p.lat,p.lng],Math.max(map.getZoom(),15));
}
let fileFor=null;
function pickFile(target){fileFor=target;const fi=$('#fileIn');fi.value='';fi.click()}
$('#fileIn').addEventListener('change',e=>{
  const f=e.target.files&&e.target.files[0];if(!f)return;
  if(!/^image\//.test(f.type)){toast('Esse arquivo não é uma foto. Escolha uma imagem.','alert');return}
  const rd=new FileReader();
  rd.onerror=()=>toast('Não deu para abrir a foto. Tente outra.','alert');
  rd.onload=()=>{const img=new Image();img.onload=()=>{
      const k=Math.min(1,900/Math.max(img.width,img.height)),cv=document.createElement('canvas');cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);
      cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);const url=cv.toDataURL('image/jpeg',.72);
      if(fileFor==='draft'){S.draft.photos=(S.draft.photos||[]).concat(url);renderPanel()}
      else{const arr=(S.photos[fileFor]=S.photos[fileFor]||[]);arr.push(url);
        if(save()!=='ok'){arr.pop();save();renderPanel();toast('Não deu para guardar a foto: o espaço do navegador acabou.','alert');return}
        renderPanel();toast('Foto enviada.','check')}};
    img.onerror=()=>toast('Não deu para abrir a foto. Tente outra.','alert');img.src=rd.result};
  rd.readAsDataURL(f);
});

/* ---------- busca ---------- */
let suggBox=null,suggIdx=-1,suggItems=[];
function closeSugg(){if(suggBox){suggBox.remove();suggBox=null}suggIdx=-1}
function runSearch(inp){
  const q=norm(inp.value);closeSugg();if(q.length<2)return;
  const bs=BAIRROS.features.map(f=>f.properties).filter(p=>norm(p.n).includes(q)).sort((a,b)=>norm(a.n).indexOf(q)-norm(b.n).indexOf(q)).slice(0,6).map(p=>({k:'b',p}));
  const ps=all().filter(p=>norm(p.t).includes(q)||norm(CATS[p.c].n).includes(q)).slice(0,5).map(p=>({k:'p',p}));
  suggItems=bs.concat(ps);
  suggBox=document.createElement('ul');suggBox.className='sugg';suggBox.setAttribute('role','listbox');
  suggBox.innerHTML=suggItems.length?suggItems.map((s,i)=>`<li><button type="button" data-i="${i}">${s.k==='b'?icon('pin','sm')+esc(s.p.n)+`<small>bairro · Região ${RPA[s.p.r]||''}</small>`:icon(s.p.c,'sm')+esc(s.p.t)+`<small>${esc(s.p.b)}</small>`}</button></li>`).join('')
    :`<li class="note" style="margin:4px">Nada encontrado para “${esc(inp.value)}”. Tente o nome do bairro.</li>`;
  inp.closest('.search').appendChild(suggBox);
  suggBox.querySelectorAll('button').forEach(b=>b.addEventListener('mousedown',e=>{e.preventDefault();choose(+b.dataset.i,inp)}));
}
function choose(i,inp){
  const s=suggItems[i];if(!s)return;closeSugg();inp.value='';inp.blur();
  if(s.k==='p'){openDetail(s.p.id);return}
  if(!['mapa','detalhe'].includes(S.view)||!isDesk())go('mapa');
  const l=bByName[s.p.n];map.fitBounds(l.getBounds(),{maxZoom:16,padding:[30,30]});
  const el=l.getElement&&l.getElement();if(el){el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),2200)}
  toast(`${s.p.n}: ${all().filter(p=>p.b===s.p.n).length} pontos marcados`,'pin');
}
['#q1','#q2'].forEach(sel=>{const inp=$(sel);
  let _sRaf=null;inp.addEventListener('input',()=>{cancelAnimationFrame(_sRaf);_sRaf=requestAnimationFrame(()=>runSearch(inp));});
  inp.addEventListener('blur',()=>setTimeout(closeSugg,120));
  inp.addEventListener('keydown',e=>{
    if(!suggBox){if(e.key==='Enter')runSearch(inp);return}
    const bs=suggBox.querySelectorAll('button');
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();suggIdx=(suggIdx+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length;bs.forEach((b,i)=>b.classList.toggle('on',i===suggIdx))}
    else if(e.key==='Enter'){e.preventDefault();choose(suggIdx<0?0:suggIdx,inp)}
    else if(e.key==='Escape')closeSugg();
  });
});

/* ---------- menu, filtros, legenda ---------- */
const menu=$('#menu'),btnMore=$('#btnMore');
function closeMenu(){menu.hidden=true;btnMore.setAttribute('aria-expanded','false')}
$('#btnPanico').addEventListener('click',()=>need(()=>{S.draft={};go('panicoAdd')},'registrar um perigo'));
btnMore.addEventListener('click',e=>{
  e.stopPropagation();if(!menu.hidden){closeMenu();return}
  menu.innerHTML=`<div class="sheet-bar menu-bar">
      <span class="sheet-hint">Mais ações</span>
      <button type="button" class="iconbtn help-btn" id="menuHelp" aria-label="Ajuda do menu">?</button>
      <button type="button" class="iconbtn" id="menuClose" aria-label="Fechar menu">${icon('close')}</button>
    </div>
    <button data-m="fit">${icon('expand')}Ver Recife inteiro</button>
    <button data-m="panico">${icon('siren')}Alertas de pânico</button>
    <button data-m="obras">${icon('obra')}Obras públicas</button>
    <button data-m="choro" id="choroToggle" class="${choroOn?'active':''}" aria-pressed="${choroOn}">${icon('rank')}${choroOn?'Ocultar':'Ver'} mapa de calor</button>
    <button data-m="risk" id="riskToggle" class="${riskVisible?'rk-on':''}" aria-pressed="${riskVisible}">${icon('alert')}${riskVisible?'Ocultar':'Ver'} riscos oficiais</button>
    <button data-m="filt">${icon('filter')}Filtrar pontos</button>
    <button data-m="morro" aria-pressed="${S.morro}">${icon('layers')}Destacar bairros de morro<span class="switch"></span></button>
    <button data-m="leg">${icon('eye')}Mostrar legenda</button>
    <div class="sep"></div>
    <a href="https://solucinona.vercel.app/" target="_blank" rel="noopener">${icon('ext')}Mapa de Riscos do Recife (soluCINona)</a>
    <p class="note" style="background:none">Feito pela comunidade. Não é um site da prefeitura.</p>`;
  const mh=menu.querySelector('#menuHelp');if(mh)mh.addEventListener('click',e=>{e.stopPropagation();openHelp('menu')});
  const mc=menu.querySelector('#menuClose');if(mc)mc.addEventListener('click',e=>{e.stopPropagation();closeMenu()});
  const r=btnMore.getBoundingClientRect(),w=$('.mapwrap').getBoundingClientRect();
  menu.style.top=(r.bottom-w.top+8)+'px';
  menu.style.right=(isDesk()?(w.right-r.right):12)+'px';menu.style.left='auto';
  menu.hidden=false;btnMore.setAttribute('aria-expanded','true');
  const first=menu.querySelector('[data-m]');if(first)first.focus();
  menu.querySelectorAll('[data-m]').forEach(b=>b.addEventListener('click',()=>{
    const m=b.dataset.m;
    if(m==='morro'){S.morro=!S.morro;document.body.classList.toggle('nomorro',!S.morro);b.setAttribute('aria-pressed',S.morro);save();return}
    closeMenu();
    if(m==='fit')fitRecife();else if(m==='panico'){closeMenu();go('panico');}else if(m==='obras'){closeMenu();go('obras');}else if(m==='choro'){closeMenu();toggleChoropleth();}else if(m==='risk'){closeMenu();toggleRiskLayer();}else if(m==='filt')openFilters();else if(m==='leg'){$('#legend').open=true}
  }));
});
document.addEventListener('click',e=>{if(!menu.hidden&&!menu.contains(e.target)&&e.target!==btnMore)closeMenu()});
$('#btnAdd').addEventListener('click',startAdd);

function openFilters(){
  modal(`<h2 id="mt">Filtrar pontos</h2>
    <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="flabel" style="margin-bottom:8px">Tipo</legend><div class="choices">
      ${Object.keys(CATS).map(k=>`<label class="choice"><input type="checkbox" name="fc" value="${k}"${S.filt.cats.has(k)?' checked':''}><span>${icon(k,'sm')}${CATS[k].n}</span></label>`).join('')}</div></fieldset>
    <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="flabel" style="margin-bottom:8px">Situação</legend><div class="choices">
      ${Object.keys(STATUS).map(k=>`<label class="choice"><input type="checkbox" name="fs" value="${k}"${S.filt.st.has(k)?' checked':''}><span>${shape(k,16)}${STATUS[k].n}</span></label>`).join('')}</div></fieldset>
    <div class="row"><button class="btn sec" id="fClear">Mostrar tudo</button><button class="btn pri" id="fApply">Aplicar</button></div>`,
  m=>{
    m.querySelector('#fClear').addEventListener('click',()=>{m.querySelectorAll('input').forEach(i=>i.checked=true)});
    m.querySelector('#fApply').addEventListener('click',()=>{
      S.filt.cats=new Set([...m.querySelectorAll('input[name=fc]:checked')].map(i=>i.value));
      S.filt.st=new Set([...m.querySelectorAll('input[name=fs]:checked')].map(i=>i.value));
      closeModal();renderMarkers();if(S.view==='mapa')renderPanel();toast(`${shown().length} pontos no mapa`,'filter')});
    m.querySelector('input').focus();
  },null,'filtros');
}
$('#legendBody').innerHTML=`<h4>Tipo</h4><div class="lg-grid">${Object.keys(CATS).map(k=>`<span class="lg-item"><span class="lg-cat">${icon(k)}</span>${CATS[k].n}</span>`).join('')}</div>
  <h4>Situação</h4><div style="display:grid;gap:6px">${Object.keys(STATUS).map(k=>`<span class="lg-item">${shape(k,18)}${STATUS[k].n}</span>`).join('')}</div>
  <h4>Fundo</h4><div style="display:grid;gap:6px"><span class="lg-item"><i class="lg-sw" style="background:var(--morro)"></i>Bairros com morros e encostas</span>
  <span class="lg-item"><i class="lg-sw" style="background:var(--land)"></i>Outros bairros do Recife</span>
  <span class="lg-item"><i class="lg-sw" style="background:var(--land-other)"></i>Cidades vizinhas</span></div>
  <span class="lg-item"><span class="cl" style="display:inline-block"><div style="width:30px;height:30px;font-size:13px;border-width:2px">5</div></span>Vários pontos juntos: toque para aproximar</span>`;


document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(document.querySelector('.help-scrim')){closeHelp();return}
  if($('#scrim')){closeModal(true);return}
  if(!menu.hidden){closeMenu();btnMore.focus();return}
  if(S.view==='pick'){const c=$('#pickCancel');if(c)c.click();return}
  if(S.view!=='mapa')goBack();
});
window.addEventListener('resize',()=>map.invalidateSize());



/* ══════════════════════════════════════════════════════════
   F1 · PÂNICO  F2-F3 · OBRAS  F4 · MENSAGENS  F5 · INTEGRAÇÃO
   ══════════════════════════════════════════════════════════ */

const PANICO_TIPO={
  deslizamento:{n:'Deslizamento de terra',color:'#92400E'},
  alagamento:  {n:'Alagamento / transbordamento',color:'#1D4ED8'},
  desabamento: {n:'Desabamento estrutural',color:'#7C2D12'},
  arvore:      {n:'Árvore ou poste caído',color:'#065F46'},
  via:         {n:'Via interditada',color:'#1E3A8A'},
  ponte:       {n:'Dano em ponte',color:'#9D174D'},
  outro:       {n:'Outra emergência',color:'#4B5563'},
};
const PANICO_SEV={
  critico:{n:'Crítico — risco de vida imediato',color:'#DC2626'},
  alto:   {n:'Alto — risco imediato',color:'#EA580C'},
  medio:  {n:'Médio — atenção necessária',color:'#D97706'},
};
const OBRA_ST={
  em_andamento:   {n:'Em andamento',   color:'#2563EB',ic:'clock'},
  atrasada:       {n:'Atrasada',       color:'#DC2626',ic:'alert'},
  em_conclusao:   {n:'Em conclusão',   color:'#D97706',ic:'check'},
  em_inauguracao: {n:'Em inauguração', color:'#059669',ic:'check'},
  nunca_concluida:{n:'Nunca concluída',color:'#9D174D',ic:'lock'},
};

const KEY_P='mutirao.panics',KEY_O='mutirao.obras',KEY_M='mutirao.msgs';
/* Lê uma lista salva; se o dado estiver corrompido, começa vazio em vez de quebrar o site */
const loadList=k=>{try{const v=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(v)?v:[]}catch(e){return []}};
S.panics  =loadList(KEY_P);
S.obras   =loadList(KEY_O);
S.messages=loadList(KEY_M);
S.selP=null;S.selO=null;
if(S.user&&!S.user.role)S.user.role='morador';
function saveP(){try{localStorage.setItem(KEY_P,JSON.stringify(S.panics))}catch(e){}}
function saveO(){try{localStorage.setItem(KEY_O,JSON.stringify(S.obras))}catch(e){}}
function saveM(){try{localStorage.setItem(KEY_M,JSON.stringify(S.messages))}catch(e){}}

function timeAgo(ts){
  const m=Math.floor((Date.now()-ts)/60000);
  if(m<2)return 'agora mesmo';if(m<60)return m+' min atrás';
  const h=Math.floor(m/60);if(h<24)return h+' h atrás';
  return tempo(Math.floor(m/1440))+' atrás';
}
function computeObraStatus(o){
  const n=Date.now(),Y2=2*365*86400000;
  if(o.conclusao_verificada)return 'em_inauguracao';
  if(o.conclusao_admin)return 'em_conclusao';
  if(o.previsao&&o.previsao<n){if(o.inicio&&(n-o.inicio)>Y2)return 'nunca_concluida';return 'atrasada';}
  return 'em_andamento';
}
function obraBadge(o){
  const st=computeObraStatus(o),c=OBRA_ST[st];
  return `<span class="obra-badge" style="background:${c.color}1A;color:${c.color};border:1px solid ${c.color}44">${icon(c.ic,'sm')} ${c.n}</span>`;
}
function panicoBadge(sev){
  const c=PANICO_SEV[sev]||PANICO_SEV.critico;
  return `<span class="obra-badge" style="background:${c.color}1A;color:${c.color};border:1px solid ${c.color}44">${c.n}</span>`;
}

const pgLayer=L.layerGroup().addTo(map);
const ogLayer=L.layerGroup().addTo(map);
function renderPanicoMarkers(){
  pgLayer.clearLayers();
  S.panics.filter(p=>p.pSt!=='resolvido').forEach(p=>{
    const col=(PANICO_SEV[p.sev]||PANICO_SEV.critico).color;
    const m=L.marker([p.lat,p.lng],{icon:L.divIcon({className:'',
      html:`<div class="pin-panico" style="--pc:${col}">${icon('alert')}</div>`,
      iconSize:[44,54],iconAnchor:[22,54]}),title:p.t,zIndexOffset:900});
    m.on('click',()=>{S.selP=p.id;go('panicoDetalhe');});
    pgLayer.addLayer(m);
  });
}
function renderObraMarkers(){
  ogLayer.clearLayers();
  S.obras.forEach(o=>{
    const st=computeObraStatus(o),col=OBRA_ST[st].color;
    const m=L.marker([o.lat,o.lng],{icon:L.divIcon({className:'',
      html:`<div class="pin-obra-map" style="--pc:${col}">${icon('obra')}</div>`,
      iconSize:[44,54],iconAnchor:[22,54]}),title:o.t});
    m.on('click',()=>{S.selO=o.id;go('obraDetalhe');});
    ogLayer.addLayer(m);
  });
}

function vPanico(){
  const ativos=S.panics.filter(p=>p.pSt!=='resolvido');
  return `<div class="pin-inner">
    <div class="dhead">
      <div style="flex:1"><span class="eyebrow">Alertas de emergência</span>
        <h2>${icon('siren','sm')} Pânico · ${ativos.length} ${ativos.length===1?'ativo':'ativos'}</h2></div>
      ${S.user?`<button class="btn acc" id="btnNovoPanico" style="background:#DC2626;border-color:#DC2626">${icon('alert','sm')}Registrar</button>`:''}
    </div>
    <div class="card" style="background:#FEF2F2;border:1.5px solid #FECACA;margin-bottom:12px">
      ${icon('alert','sm')}<p style="margin:0;font-size:.82rem;color:#991B1B;display:inline"><b>Em risco de vida?</b> Ligue agora: <b>Bombeiros 193</b> · <b>SAMU 192</b> · <b>Defesa Civil 199</b></p>
    </div>
    ${ativos.length===0?`<p class="empty-state">Nenhuma ocorrência ativa.${S.user?' Use o botão acima para registrar uma emergência.':' Faça login para registrar.'}</p>`:''}
    ${ativos.map(p=>{const col=(PANICO_SEV[p.sev]||PANICO_SEV.critico).color;return `<div class="card panic-card" data-pid="${p.id}" style="border-left:4px solid ${col};cursor:pointer;margin-bottom:8px">
      <div style="display:flex;gap:10px;align-items:flex-start">
        <div style="flex:none;width:36px;height:36px;border-radius:50%;background:${col}22;display:grid;place-items:center;color:${col}">${icon('alert')}</div>
        <div style="flex:1;min-width:0"><b>${esc(p.t)}</b>
          <div class="sub2">${esc((PANICO_TIPO[p.tipo]||{n:p.tipo}).n)} · ${esc(p.b)} · ${timeAgo(p.created)}</div>
          ${panicoBadge(p.sev)}
        </div>
      </div></div>`;}).join('')}
    ${S.panics.filter(p=>p.pSt==='resolvido').length>0?`<details style="margin-top:12px"><summary style="cursor:pointer;color:var(--ink-2);font-size:.85rem">Ver resolvidos (${S.panics.filter(p=>p.pSt==='resolvido').length})</summary>
      ${S.panics.filter(p=>p.pSt==='resolvido').slice(0,5).map(p=>`<div class="card" style="opacity:.6;margin-top:6px"><b>${esc(p.t)}</b></div>`).join('')}</details>`:''}
  </div>`;
}

function vPanicoAdd(){
  const d=S.draft||{};
  return `<form class="pin-inner" id="panicForm" novalidate>
    <div class="dhead"><div style="flex:1"><span class="eyebrow" style="color:#DC2626">🚨 Alerta de emergência</span><h2>Registrar ocorrência</h2></div></div>
    <div class="card" style="background:#FEF2F2;border:1.5px solid #FECACA;margin-bottom:12px">
      ${icon('alert','sm')}<p style="margin:0;font-size:.8rem;color:#991B1B;display:inline"><b>Em risco de vida?</b> Ligue agora: Bombeiros 193 · SAMU 192 · Defesa Civil 199</p>
    </div>
    <div class="card kv" style="margin-bottom:12px">
      <div style="flex:1"><b>${esc(d.b||'Localização não selecionada')}</b><div class="sub2">Local da ocorrência${d.r?' · Região '+RPA[d.r]:''}</div></div>
      <button type="button" class="btn ghost" id="pChgLoc">Alterar</button>
    </div>
    <div class="field"><label class="flabel">Título / descrição rápida <span style="color:var(--err)">*</span></label>
      <input type="text" id="pTitle" class="input" placeholder="Ex: Deslizamento na Rua das Flores" value="${esc(d.pTitle||'')}" maxlength="80" autocomplete="off">
      <span class="ferr" id="pTitleErr">${icon('alert','sm')}Informe uma descrição.</span></div>
    <fieldset style="border:0;padding:0;margin:0 0 12px"><legend class="flabel">Tipo de ocorrência</legend>
      <div class="cats">${Object.keys(PANICO_TIPO).map(k=>`<label class="choice"><input type="radio" name="ptipo" value="${k}"${d.ptipo===k?' checked':''}><span>${esc(PANICO_TIPO[k].n)}</span></label>`).join('')}</div>
      <span class="ferr" id="pTipoErr">${icon('alert','sm')}Escolha o tipo.</span></fieldset>
    <fieldset style="border:0;padding:0;margin:0 0 12px"><legend class="flabel">Nível de gravidade</legend>
      <div class="cats">${Object.keys(PANICO_SEV).map(k=>`<label class="choice"><input type="radio" name="psev" value="${k}"${d.psev===k?' checked':''}><span style="border-left:3px solid ${PANICO_SEV[k].color};padding-left:8px">${esc(PANICO_SEV[k].n)}</span></label>`).join('')}</div>
      <span class="ferr" id="pSevErr">${icon('alert','sm')}Escolha a gravidade.</span></fieldset>
    <div class="field"><label class="flabel">Descrição detalhada</label>
      <textarea id="pDesc" class="textarea" rows="3" placeholder="Descreva o que está acontecendo, riscos, acessos bloqueados...">${esc(d.pDesc||'')}</textarea></div>
    <div class="row">
      <button type="button" class="btn sec" id="pCancel">Cancelar</button>
      <button type="submit" class="btn acc" style="background:#DC2626;border-color:#DC2626">${icon('alert','sm')} Registrar ocorrência</button>
    </div></form>`;
}

function vPanicoDetalhe(){
  const p=S.panics.find(x=>x.id===S.selP);if(!p)return vPanico();
  const col=(PANICO_SEV[p.sev]||PANICO_SEV.critico).color;
  const isMine=p.criadoPor===(S.user&&S.user.name);
  const isLider=S.user&&S.user.role==='lider';
  const stLabel={acontecendo:'⚡ Acontecendo',nao_verificado:'⚠ Não verificado',resolvido:'✓ Resolvido'};
  return `<div class="pin-inner">
    <div class="dhead">
      <div style="flex:1;display:grid;gap:6px">
        <div style="display:flex;gap:8px;flex-wrap:wrap">${panicoBadge(p.sev)}<span class="obra-badge">${stLabel[p.pSt]||p.pSt}</span></div>
        <h2>${esc(p.t)}</h2>
        <p class="sub2">${esc((PANICO_TIPO[p.tipo]||{n:p.tipo}).n)} · ${esc(p.b)} · ${timeAgo(p.created)}</p>
      </div>
      <button class="iconbtn" id="pdBack">${icon('close')}</button>
    </div>
    ${p.desc?`<div class="card"><p style="margin:0">${esc(p.desc)}</p></div>`:''}
    <div class="card kv" style="cursor:pointer" id="pdMap">
      ${icon('pin','sm')}<div style="flex:1"><b>Ver no mapa</b><div class="sub2">${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</div></div>${icon('arrow','sm')}
    </div>
    <div class="card" style="background:#FEF2F2;border:1.5px solid #FECACA;margin-top:8px">
      ${icon('alert','sm')}<p style="margin:0;font-size:.8rem;color:#991B1B;display:inline">Em risco: <b>Bombeiros 193</b> · <b>SAMU 192</b> · <b>Defesa Civil 199</b></p>
    </div>
    ${(isMine||isLider)&&p.pSt!=='resolvido'?`<div class="row" style="margin-top:12px">
      <button class="btn acc" id="pdResolve" style="background:#059669;border-color:#059669;width:100%">${icon('check','sm')} Marcar como resolvido</button>
    </div>`:''}
  </div>`;
}

function vObras(){
  const grupos=Object.keys(OBRA_ST).map(st=>({st,obras:S.obras.filter(o=>computeObraStatus(o)===st)})).filter(g=>g.obras.length>0);
  return `<div class="pin-inner">
    <div class="dhead">
      <div style="flex:1"><span class="eyebrow">Fiscalização comunitária</span><h2>Obras Públicas</h2></div>
      ${S.user?`<button class="btn acc" id="btnNovaObra">${icon('obra','sm')}Registrar</button>`:''}
    </div>
    ${grupos.length===0?`<p class="empty-state">Nenhuma obra registrada ainda.${S.user?' Use o botão acima.':' Faça login para registrar.'}</p>`:''}
    ${grupos.map(({st,obras})=>{const cfg=OBRA_ST[st];return `<div style="margin-bottom:16px">
      <h3 class="sec" style="display:flex;gap:8px;align-items:center;margin-bottom:8px">
        <span style="width:10px;height:10px;border-radius:50%;background:${cfg.color};flex:none"></span>${cfg.n}<span class="badge-cnt">${obras.length}</span>
      </h3>
      ${obras.map(o=>`<div class="card obra-card" data-oid="${o.id}" style="cursor:pointer;margin-bottom:6px">
        <div style="display:flex;gap:10px;align-items:flex-start">
          <div style="flex:none;width:36px;height:36px;border-radius:10px;background:${cfg.color}1A;display:grid;place-items:center;color:${cfg.color}">${icon('obra')}</div>
          <div style="flex:1;min-width:0"><b>${esc(o.t)}</b>
            <div class="sub2">${esc(o.b)}${o.orgao?' · '+esc(o.orgao):''}${o.previsao?' · '+new Date(o.previsao).toLocaleDateString('pt-BR'):''}</div>
            ${obraBadge(o)}
          </div>
        </div></div>`).join('')}
    </div>`;}).join('')}
  </div>`;
}

function vObraAdd(){
  const d=S.draft||{};const today=new Date().toISOString().split('T')[0];
  return `<form class="pin-inner" id="obraForm" novalidate>
    <div class="dhead"><div style="flex:1"><span class="eyebrow">Nova obra</span><h2>Registrar Obra Pública</h2></div></div>
    <div class="card kv" style="margin-bottom:12px">
      <div style="flex:1"><b>${esc(d.b||'Localização não selecionada')}</b><div class="sub2">Local da obra</div></div>
      <button type="button" class="btn ghost" id="oChgLoc">Alterar</button>
    </div>
    <div class="field"><label class="flabel">Nome da obra <span style="color:var(--err)">*</span></label>
      <input type="text" id="oTitle" class="input" placeholder="Ex: Pavimentação da Rua X" maxlength="100">
      <span class="ferr" id="oTitleErr">${icon('alert','sm')}Informe o nome da obra.</span></div>
    <div class="field"><label class="flabel">Órgão responsável</label>
      <input type="text" id="oOrgao" class="input" placeholder="Ex: Secretaria de Infraestrutura" maxlength="80"></div>
    <div class="field"><label class="flabel">Data de início</label>
      <input type="date" id="oInicio" class="input" max="${today}"></div>
    <div class="field"><label class="flabel">Data prevista de conclusão</label>
      <input type="date" id="oPrevisao" class="input"></div>
    <div class="field"><label class="flabel">Descrição / observações</label>
      <textarea id="oDesc" class="textarea" rows="3" placeholder="O que foi prometido, situação atual, irregularidades observadas..."></textarea></div>
    <div class="row">
      <button type="button" class="btn sec" id="oCancel">Cancelar</button>
      <button type="submit" class="btn acc">${icon('check','sm')}Registrar obra</button>
    </div></form>`;
}

function vObraDetalhe(){
  const o=S.obras.find(x=>x.id===S.selO);if(!o)return vObras();
  const isMine=o.criadoPor===(S.user&&S.user.name);
  const isLider=S.user&&S.user.role==='lider';
  return `<div class="pin-inner">
    <div class="dhead">
      <div style="flex:1;display:grid;gap:6px">
        ${obraBadge(o)}<h2>${esc(o.t)}</h2>
        <p class="sub2">${esc(o.b)}${o.orgao?' · '+esc(o.orgao):''}${o.previsao?' · Previsão: '+new Date(o.previsao).toLocaleDateString('pt-BR'):''}</p>
      </div>
      <button class="iconbtn" id="odBack">${icon('close')}</button>
    </div>
    ${o.desc?`<div class="card"><p style="margin:0">${esc(o.desc)}</p></div>`:''}
    <div class="card kv" style="cursor:pointer;margin-top:8px" id="odMap">
      ${icon('pin','sm')}<div style="flex:1"><b>Ver no mapa</b><div class="sub2">${o.lat.toFixed(5)}, ${o.lng.toFixed(5)}</div></div>${icon('arrow','sm')}
    </div>
    <h3 class="sec" style="margin-top:16px">Histórico (${(o.historico||[]).length} atualizações)</h3>
    ${(o.historico||[]).length===0?`<p class="sub2">Nenhuma atualização registrada.</p>`:''}
    ${(o.historico||[]).slice().reverse().map(h=>`<div class="card" style="margin-bottom:6px">
      <div class="sub2">${new Date(h.ts).toLocaleDateString('pt-BR')} · ${esc(h.por)}</div>
      <p style="margin:4px 0 0">${esc(h.texto)}</p>
    </div>`).join('')}
    ${(isMine||isLider)?`<div class="field" style="margin-top:12px">
      <label class="flabel">Adicionar atualização</label>
      <textarea id="oUpdTxt" class="textarea" rows="2" placeholder="O que está acontecendo com esta obra?"></textarea>
      <div class="row" style="margin-top:8px">
        ${!o.conclusao_admin?`<button class="btn sec" id="odConcAdmin">Declarar concluída</button>`:''}
        ${!o.conclusao_verificada?`<button class="btn sec" id="odVerify" style="color:#059669;border-color:#059669">${icon('eye','sm')}Verificar conclusão</button>`:''}
        <button class="btn acc" id="odAddUpd">${icon('check','sm')}Atualizar</button>
      </div>
    </div>`:''}
  </div>`;
}

function vMensagens(){
  if(!S.user) return `<div class="pin-inner"><p class="empty-state">Faça login para acessar mensagens.</p><button class="btn acc" id="msgLogin" style="width:100%">${icon('user','sm')}Fazer login</button></div>`;
  const minhas=S.messages.filter(m=>m.de===S.user.name);
  const novasRespostas=minhas.filter(m=>m.resposta&&!m.respLida).length;
  return `<div class="pin-inner">
    <div class="dhead"><div style="flex:1"><span class="eyebrow">Comunicação comunitária</span><h2>Mensagem ao Líder</h2></div></div>
    ${novasRespostas>0?`<div class="card" style="background:var(--primary-soft);border:1px solid var(--primary);margin-bottom:12px">
      ${icon('note','sm')}<b style="display:inline"> ${novasRespostas} resposta${novasRespostas>1?'s':''} do líder comunitário</b>
    </div>`:''}
    <div class="field">
      <label class="flabel">Mensagem para o líder de ${esc(S.user.bairro||'seu bairro')}</label>
      <textarea id="msgTxt" class="textarea" rows="3" placeholder="Descreva sua solicitação, dúvida ou relato..."></textarea>
      <span class="ferr" id="msgErr">${icon('alert','sm')}Escreva uma mensagem antes de enviar.</span>
      <button class="btn acc" id="enviarMsg" style="margin-top:8px;width:100%">${icon('share','sm')}Enviar mensagem</button>
    </div>
    <h3 class="sec" style="margin-top:16px">Histórico</h3>
    ${minhas.length===0?`<p class="empty-state">Você ainda não enviou mensagens.</p>`:''}
    ${minhas.slice().reverse().map(m=>`<div class="card" style="margin-bottom:8px">
      <div class="sub2">${new Date(m.ts).toLocaleDateString('pt-BR')} · Para o líder de ${esc(m.bairro)}</div>
      <p style="margin:4px 0">${esc(m.texto)}</p>
      ${m.resposta?`<div class="card" style="background:var(--primary-soft);margin-top:8px">
        <b>Resposta do líder:</b><p style="margin:4px 0 0">${esc(m.resposta.texto)}</p>
        <div class="sub2">${new Date(m.resposta.ts).toLocaleDateString('pt-BR')}</div>
      </div>`:``}
    </div>`).join('')}
  </div>`;
}

function vLider(){
  if(!S.user||S.user.role!=='lider') return vAlertas();
  const bairro=S.user.bairro;
  const msgs=S.messages.filter(m=>m.bairro===bairro);
  const panicosLocal=S.panics.filter(p=>p.b===bairro&&p.pSt!=='resolvido');
  const obrasLocal=S.obras.filter(o=>o.b===bairro);
  return `<div class="pin-inner">
    <div class="dhead"><div style="flex:1"><span class="eyebrow">Painel do Líder</span><h2>${icon('users','sm')} ${esc(bairro)}</h2></div></div>
    ${panicosLocal.length>0?`<div class="card" style="background:#FEF2F2;border:1.5px solid #FECACA;margin-bottom:12px">
      ${icon('alert','sm')}<b style="display:inline;color:#991B1B"> ${panicosLocal.length} alerta${panicosLocal.length>1?'s':''} ativo${panicosLocal.length>1?'s':''} em ${esc(bairro)}</b>
      <div style="margin-top:8px">${panicosLocal.map(p=>`<div class="sub2" style="margin-top:4px">${icon('alert','sm')} ${esc(p.t)} — ${timeAgo(p.created)}</div>`).join('')}</div>
    </div>`:``}
    <h3 class="sec" style="margin-top:4px">Mensagens dos moradores (${msgs.length})</h3>
    ${msgs.length===0?`<p class="empty-state">Nenhuma mensagem recebida.</p>`:''}
    ${msgs.slice().reverse().map(m=>`<div class="card" style="margin-bottom:8px">
      <div class="sub2">${esc(m.de)} · ${new Date(m.ts).toLocaleDateString('pt-BR')}</div>
      <p style="margin:4px 0">${esc(m.texto)}</p>
      ${m.resposta?`<div class="card" style="background:var(--primary-soft);margin-top:6px"><b>Sua resposta:</b> ${esc(m.resposta.texto)}</div>`:
      `<div class="field" style="margin-top:8px">
        <input type="text" class="input msg-reply" data-mid="${m.id}" placeholder="Responder..." style="font-size:.85rem">
        <button class="btn acc reply-btn" data-mid="${m.id}" style="margin-top:6px;width:100%">${icon('share','sm')}Responder</button>
      </div>`}
    </div>`).join('')}
    <h3 class="sec" style="margin-top:12px">Obras em ${esc(bairro)} (${obrasLocal.length})</h3>
    ${obrasLocal.map(o=>`<div class="card obra-card" data-oid="${o.id}" style="cursor:pointer;margin-bottom:6px"><b>${esc(o.t)}</b> ${obraBadge(o)}</div>`).join('')}
    ${obrasLocal.length===0?`<p class="empty-state">Nenhuma obra em ${esc(bairro)}.</p>`:''}
  </div>`;
}

function vAlertas(){
  const nPanico=S.panics.filter(p=>p.pSt!=='resolvido').length;
  if(S.user&&S.user.role==='lider') return vLider();
  if(!S.user) return `<div class="pin-inner">
    <div class="dhead"><div style="flex:1"><span class="eyebrow">Alertas</span><h2>Pânico & Mensagens</h2></div></div>
    <p class="empty-state">Faça login para acessar alertas e mensagens ao líder comunitário.</p>
    <button class="btn acc" id="alertLogin" style="width:100%">${icon('user','sm')}Fazer login</button>
  </div>`;
  return `<div class="pin-inner">
    <div class="dhead"><div style="flex:1"><span class="eyebrow">Central</span><h2>Alertas & Comunicação</h2></div></div>
    <div class="card kv" id="goToPanico" style="cursor:pointer;margin-bottom:8px">
      <div style="width:40px;height:40px;border-radius:10px;background:#FEF2F2;display:grid;place-items:center;color:#DC2626;flex:none">${icon('alert')}</div>
      <div style="flex:1"><b>Ocorrências Pânico</b><div class="sub2">${nPanico} ${nPanico===1?'alerta ativo':'alertas ativos'}</div></div>${icon('arrow','sm')}
    </div>
    <div class="card kv" id="goToMsgs" style="cursor:pointer;margin-bottom:8px">
      <div style="width:40px;height:40px;border-radius:10px;background:var(--primary-soft);display:grid;place-items:center;color:var(--primary);flex:none">${icon('note')}</div>
      <div style="flex:1"><b>Mensagem ao líder</b><div class="sub2">${esc(S.user.bairro)}</div></div>${icon('arrow','sm')}
    </div>
    <div class="card kv" id="goToObras" style="cursor:pointer">
      <div style="width:40px;height:40px;border-radius:10px;background:var(--surface-2);display:grid;place-items:center;flex:none">${icon('obra')}</div>
      <div style="flex:1"><b>Obras Públicas</b><div class="sub2">${S.obras.filter(o=>o.b===S.user.bairro).length} em ${esc(S.user.bairro)}</div></div>${icon('arrow','sm')}
    </div>
  </div>`;
}

function bindNewFeatures(v,on){
  if(typeof on!=='function'){on=(id,ev,fn)=>{const el=panel.querySelector('#'+id);if(el)el.addEventListener(ev,fn)};}
  if(v==='alertas'){on('goToPanico','click',()=>go('panico'));on('goToMsgs','click',()=>go('mensagens'));on('goToObras','click',()=>go('obras'));on('alertLogin','click',()=>go('conta'));}
  if(v==='panico'){
    on('btnNovoPanico','click',()=>{if(!S.user){toast('Faça login para registrar','user');return;}S.draft={};go('panicoAdd');});
    document.querySelectorAll('.panic-card').forEach(c=>c.addEventListener('click',()=>{S.selP=c.dataset.pid;go('panicoDetalhe');}));
  }
  if(v==='panicoAdd'){
    on('pClose','click',()=>go('panico'));on('pCancel','click',()=>go('panico'));
    on('pChgLoc','click',()=>{S.draft=Object.assign(S.draft||{},{_returnTo:'panicoAdd'});go('pick');});
    on('panicForm','submit',e=>{
      e.preventDefault();
      const t=$('#pTitle').value.trim(),tipo=document.querySelector('[name="ptipo"]:checked'),sev=document.querySelector('[name="psev"]:checked');
      let ok=true;
      if(!t){$('#pTitleErr').style.display='flex';ok=false;}else $('#pTitleErr').style.display='none';
      if(!tipo){$('#pTipoErr').style.display='flex';ok=false;}else $('#pTipoErr').style.display='none';
      if(!sev){$('#pSevErr').style.display='flex';ok=false;}else $('#pSevErr').style.display='none';
      if(!ok)return;if(!S.draft||!S.draft.lat){toast('Selecione um local no mapa','pin');return;}
      const p={id:'p'+Date.now(),t,tipo:tipo.value,sev:sev.value,desc:$('#pDesc').value.trim(),
        b:S.draft.b,r:S.draft.r,lat:S.draft.lat,lng:S.draft.lng,
        pSt:'acontecendo',criadoPor:S.user.name,created:Date.now()};
      S.panics.push(p);saveP();S.draft=null;renderPanicoMarkers();toast('Ocorrência registrada','check');go('panico');
    });
  }
  if(v==='panicoDetalhe'){
    on('pdBack','click',()=>go('panico'));
    on('pdMap','click',()=>{const p=S.panics.find(x=>x.id===S.selP);if(p){map.flyTo([p.lat,p.lng],16,{animate:true,duration:.5});go('mapa');}});
    on('pdResolve','click',()=>{const p=S.panics.find(x=>x.id===S.selP);if(p){p.pSt='resolvido';saveP();renderPanicoMarkers();toast('Resolvido','check');go('panico');}});
  }
  if(v==='obras'){
    on('btnNovaObra','click',()=>{if(!S.user){toast('Faça login para registrar','user');return;}S.draft={};go('obraAdd');});
    document.querySelectorAll('.obra-card').forEach(c=>c.addEventListener('click',()=>{S.selO=c.dataset.oid;go('obraDetalhe');}));
  }
  if(v==='obraAdd'){
    on('oClose','click',()=>go('obras'));on('oCancel','click',()=>go('obras'));
    on('oChgLoc','click',()=>{S.draft=Object.assign(S.draft||{},{_returnTo:'obraAdd'});go('pick');});
    on('obraForm','submit',e=>{
      e.preventDefault();const t=$('#oTitle').value.trim();
      if(!t){$('#oTitleErr').style.display='flex';return;}$('#oTitleErr').style.display='none';
      if(!S.draft||!S.draft.lat){toast('Selecione um local no mapa','pin');return;}
      const inicio=$('#oInicio').value?new Date($('#oInicio').value).getTime():null;
      const previsao=$('#oPrevisao').value?new Date($('#oPrevisao').value).getTime():null;
      const o={id:'o'+Date.now(),t,orgao:$('#oOrgao').value.trim(),desc:$('#oDesc').value.trim(),
        b:S.draft.b,r:S.draft.r,lat:S.draft.lat,lng:S.draft.lng,
        inicio,previsao,historico:[],conclusao_admin:null,conclusao_verificada:false,
        criadoPor:S.user.name,created:Date.now()};
      S.obras.push(o);saveO();S.draft=null;renderObraMarkers();toast('Obra registrada','check');go('obras');
    });
  }
  if(v==='obraDetalhe'){
    on('odBack','click',()=>go('obras'));
    on('odMap','click',()=>{const o=S.obras.find(x=>x.id===S.selO);if(o){map.flyTo([o.lat,o.lng],16,{animate:true,duration:.5});go('mapa');}});
    on('odAddUpd','click',()=>{const o=S.obras.find(x=>x.id===S.selO),txt=$('#oUpdTxt').value.trim();
      if(!o||!txt){toast('Descreva a atualização','note');return;}
      (o.historico=o.historico||[]).push({ts:Date.now(),por:S.user.name,texto:txt,st:computeObraStatus(o)});
      saveO();renderObraMarkers();toast('Atualização registrada','check');go('obraDetalhe');});
    on('odConcAdmin','click',()=>{const o=S.obras.find(x=>x.id===S.selO);if(!o)return;
      o.conclusao_admin=Date.now();(o.historico=o.historico||[]).push({ts:Date.now(),por:S.user.name,texto:'Obra declarada concluída administrativamente.',st:'em_conclusao'});
      saveO();renderObraMarkers();go('obraDetalhe');toast('Conclusão registrada','check');});
    on('odVerify','click',()=>{const o=S.obras.find(x=>x.id===S.selO);if(!o)return;
      o.conclusao_verificada=true;(o.historico=o.historico||[]).push({ts:Date.now(),por:S.user.name,texto:'Conclusão verificada pela comunidade.',st:'em_inauguracao'});
      saveO();renderObraMarkers();go('obraDetalhe');toast('Verificação registrada','check');});
  }
  if(v==='mensagens'){
    if(S.user){let dirty=false;S.messages.forEach(m=>{if(m.de===S.user.name&&m.resposta&&!m.respLida){m.respLida=true;dirty=true}});if(dirty)saveM()}
    on('msgLogin','click',()=>go('conta'));
    on('enviarMsg','click',()=>{if(!S.user)return;
      const txt=$('#msgTxt').value.trim();if(!txt){$('#msgErr').style.display='flex';return;}$('#msgErr').style.display='none';
      const m={id:'m'+Date.now(),de:S.user.name,bairro:S.user.bairro||'',texto:txt,ts:Date.now(),resposta:null,respLida:false};
      S.messages.push(m);saveM();$('#msgTxt').value='';toast('Mensagem enviada ao líder','check');go('mensagens');});
  }
  if(v==='lider'){
    document.querySelectorAll('.reply-btn').forEach(btn=>btn.addEventListener('click',()=>{
      const mid=btn.dataset.mid,m=S.messages.find(x=>x.id===mid);
      const inp=document.querySelector(`.msg-reply[data-mid="${mid}"]`);
      if(!m||!inp||!inp.value.trim()){toast('Escreva uma resposta','note');return;}
      m.resposta={texto:inp.value.trim(),ts:Date.now()};m.respLida=false;saveM();toast('Resposta enviada','check');go('lider');
    }));
    document.querySelectorAll('.obra-card').forEach(c=>c.addEventListener('click',()=>{S.selO=c.dataset.oid;go('obraDetalhe');}));
  }
}






function maybeOnboard(){
  try{if(localStorage.getItem('mutirao.onboarded')==='1')return}catch(e){return}
  let busy=false;
  const step1=`<h2 id="mt">Bem-vindo ao Mutirão</h2>
    <p class="sub2">Este mapa é feito pelos moradores. Não é site da prefeitura.</p>
    <ol class="onboard-steps">
      <li><span class="n">1</span><span><b>Ver o mapa</b> — toque nos pinos coloridos para abrir cada problema.</span></li>
      <li><span class="n">2</span><span><b>Contar um problema</b> — use o botão amarelo “Adicionar ponto” e marque o local.</span></li>
      <li><span class="n">3</span><span><b>Apoiar e votar</b> — no Ranking e na Votação do mês você ajuda a priorizar.</span></li>
    </ol>
    <p class="note">${icon('users')}<span>No celular, o menu fica na barra de baixo: Mapa, Ranking, Votação, Alertas e Conta.</span></p>
    <button type="button" class="btn acc full" id="onboardOk">Entendi, vamos lá</button>`;
  const step2=`<h2 id="mt">Antes de continuar</h2>
    <p class="sub2" style="margin-bottom:8px">Deseja que esta mensagem de boas-vindas <b>não apareça novamente</b>?</p>
    <div class="onboard-choice" style="display:grid;gap:10px;margin-top:8px">
      <button type="button" class="btn acc full" id="onboardNever">Sim, não mostrar novamente</button>
      <button type="button" class="btn sec full" id="onboardAgain">Não, continuar mostrando</button>
    </div>
    <p class="note" style="margin-top:12px">${icon('note','sm')}<span>Você pode reler as instruções a qualquer momento pelo botão <b>?</b>.</span></p>`;
  modal(step1, sc=>{
    const body=sc.querySelector('#modalBody');
    const goStep2=()=>{
      if(busy)return;
      busy=true;
      const ok=sc.querySelector('#onboardOk');
      if(ok)ok.disabled=true;
      if(body){
        body.style.opacity='0';
        body.style.transition='opacity .18s ease';
        setTimeout(()=>{
          body.innerHTML=step2;
          body.style.opacity='1';
          busy=false;
          const never=sc.querySelector('#onboardNever');
          const again=sc.querySelector('#onboardAgain');
          const finish=(hideForever)=>{
            if(busy)return;
            busy=true;
            if(never)never.disabled=true;
            if(again)again.disabled=true;
            if(hideForever){
              try{localStorage.setItem('mutirao.onboarded','1')}catch(e){}
            }
            closeModal(false);
          };
          never&&never.addEventListener('click',()=>finish(true));
          again&&again.addEventListener('click',()=>finish(false));
          never&&never.focus();
        },180);
      }
    };
    sc.querySelector('#onboardOk')?.addEventListener('click',goStep2);
  }, null, 'mapa', {hideClose:true, lockScrim:true, hint:'Boas-vindas'});
}

function boot() {

  $('#legend').open=isDesk();fitRecife();
  renderTop();renderMarkers();
  renderPanicoMarkers();renderObraMarkers();
  const h=decodeURIComponent((location.hash||'').slice(1));
  if(h&&byId(h))openDetail(h);
  else if(h.startsWith('panico:')){const id=h.slice(7);if(S.panics.some(p=>p.id===id)){S.selP=id;go('panicoDetalhe')}else go('panico')}
  else if(h.startsWith('obra:')){const id=h.slice(5);if(S.obras.some(o=>o.id===id)){S.selO=id;go('obraDetalhe')}else go('obras')}
  else if(HASH_VIEWS.has(h))go(h);
  else go('mapa');
  setTimeout(maybeOnboard, 400);

  }

  Object.assign(app, {
    boot, go, goBack, closeToMap, renderPanel, bindPanel, S, save, map, renderMarkers,
    renderPanicoMarkers, renderObraMarkers, openDetail, select, fitRecife,
    renderTop, toggleTheme, isDark, all, byId, shown, apoios,
  });
}
