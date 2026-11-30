'use strict';
/* 29N: official provisional Congress tally versus stored pre-election national polls. */
(function(){function init(){(function electionResultsApp(){
'use strict';
const E=window.ELECTION_RESULTS,P=window.PULSO_DATA;
const el=id=>document.getElementById(id);
if(!E||!P||!Array.isArray(P.polls)||!el('electionResults'))return;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtN=n=>Number(n).toLocaleString('es-ES');
const fmtPct=n=>Number(n).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' %';
const fmtPoint=n=>Number(n).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2});
const signed=n=>Number.isFinite(n)?(n>0?'+':'')+fmtPoint(n)+' pp':'N/C';
const safeUrl=url=>{try{const u=new URL(url);return /^https?:$/.test(u.protocol)?u.href:null;}catch(_){return null;}};
const real=Object.fromEntries(E.parties.map(p=>[p.key,p]));
const fmtDate=s=>new Date(s+'T12:00:00Z').toLocaleDateString('es-ES',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).replace(/\./g,'');
const parties=[{key:'PP',label:'PP'},{key:'PSOE',label:'PSOE'},{key:'VOX',label:'Vox'},{key:'FRENTE_AMPLIO',label:'Frente Amplio'}];
const winners=[...E.parties].filter(p=>p.seats>0).sort((a,b)=>b.seats-a.seats||b.votes-a.votes),out=[...E.parties].filter(p=>p.seats===0).sort((a,b)=>b.votes-a.votes);
let showAll=false;
function renderKpis(){
  const stats=[
    ['VOTOS DEPOSITADOS',fmtN(E.ballotsCast),'Votos contabilizados, incluidos blancos y nulos'],
    ['PARTICIPACIÓN',E.turnoutPercent.toLocaleString('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1})+' %','Abstenciones: '+fmtN(E.abstentions)],
    ['ESCRUTINIO',E.countedPercent.toLocaleString('es-ES',{maximumFractionDigits:1})+' %','Datos provisionales · 30 nov 2026'],
    ['ESCAÑOS',fmtN(E.seatsTotal),'Mayoría absoluta: '+fmtN(E.majoritySeats)]
  ];
  el('electionKpis').innerHTML=stats.map(([label,value,detail])=>`<article class="result-stat"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(detail)}</small></article>`).join('');
}
function drawSeats(){
  el('electionSeats').innerHTML=winners.map(p=>`<div class="result-seat-segment" style="--seat-color:${p.color};width:${p.seats/E.seatsTotal*100}%" title="${esc(p.label)}: ${p.seats} diputados"></div>`).join('');
  el('electionSeatLegend').innerHTML=winners.map(p=>`<span><i style="background:${p.color}"></i>${esc(p.label)} <b>${p.seats}</b></span>`).join('');
}
function renderTable(){
  const rows=showAll?[...winners,...out]:winners;
  el('electionParties').innerHTML=rows.map(p=>{
    const historical=p.seats2023===null?'—':(p.seats-p.seats2023>0?'+':'')+(p.seats-p.seats2023);
    return `<tr><th scope="row"><i class="result-party-dot" style="background:${p.color}"></i>${esc(p.label)}</th><td class="numeric">${fmtN(p.votes)}</td><td class="numeric">${fmtPct(p.percent)}</td><td class="numeric"><strong>${p.seats}</strong></td><td class="numeric">${esc(historical)}</td></tr>`;
  }).join('');
  el('electionPartyCount').textContent=`${rows.length} de ${E.parties.length} candidaturas · ${winners.length} con representación`;
  el('electionAllParties').textContent=showAll?'Mostrar solo candidaturas con escaños':`Mostrar las ${E.parties.length} candidaturas`;
  el('electionAllParties').setAttribute('aria-expanded',String(showAll));
}
function initResults(){
  renderKpis();drawSeats();renderTable();
  el('electionAllParties').addEventListener('click',()=>{showAll=!showAll;renderTable();});
  el('electionResultsSources').innerHTML=E.sources.map(s=>{const url=safeUrl(s.url);return url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ↗</a>`:''}).join('');
}
const sorted=[...P.polls].sort((a,b)=>b.published.localeCompare(a.published)||(b.fieldworkEnd||'').localeCompare(a.fieldworkEnd||'')||a.id.localeCompare(b.id));
function selectPolls(){
  const cohort=el('pollVsCohort').value;
  const search=el('pollVsSearch').value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  return sorted.filter(p=>(cohort==='all'||(cohort==='fa'&&Number.isFinite(p.vote.FRENTE_AMPLIO))||(cohort==='sumar'&&Number.isFinite(p.vote.SUMAR)))&&(!search||[p.pollster,p.publisher,p.published,p.id].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(search)));
}
function averageSet(rows){
  if(el('pollVsMode').value==='all')return rows;
  const latest=new Map();for(const p of rows)if(!latest.has(p.pollster))latest.set(p.pollster,p);
  return [...latest.values()];
}
function summary(rows){
  const pool=averageSet(rows);
  el('pollVsCount').textContent=`${rows.length} de ${P.polls.length} encuestas en el listado · ${pool.length} en la media seleccionada`;
  el('pollVsSummary').innerHTML=parties.map(({key,label})=>{
    const p=real[key],measure=pool.filter(x=>Number.isFinite(x.vote[key]));
    const average=measure.length?measure.reduce((sum,x)=>sum+x.vote[key],0)/measure.length:null;
    const sampledSeats=measure.filter(x=>Number.isFinite(x.seats?.[key]));
    const avgSeats=sampledSeats.length?sampledSeats.reduce((sum,x)=>sum+x.seats[key],0)/sampledSeats.length:null;
    const range=42;
    return `<article class="poll-vs-party">
      <header><span class="poll-vs-dot" style="background:${p.color}"></span><h3>${esc(label)}</h3><span>${measure.length} mediciones comparables</span></header>
      <div class="poll-vs-line"><span>Encuestas · media</span><strong>${average===null?'N/C':fmtPct(average)}</strong></div>
      <div class="poll-vs-track"><span style="background:${p.color};width:${average===null?0:average/range*100}%"></span></div>
      <div class="poll-vs-line"><span>29N · resultado</span><strong>${fmtPct(p.percent)}</strong></div>
      <div class="poll-vs-track"><span class="is-real" style="background:${p.color};width:${p.percent/range*100}%"></span></div>
      <div class="poll-vs-difference"><span>Diferencia media − urna</span><b>${average===null?'N/C':signed(average-p.percent)}</b></div>
      <p class="poll-vs-seat-foot">${avgSeats===null?'Sin proyección de escaños comparable':`Proyección media de ${sampledSeats.length} sondeos: ${fmtPoint(avgSeats)} escaños`}. Reparto real: <strong>${p.seats}</strong>.</p>
    </article>`;
  }).join('');
}
function cell(p,key){
  const v=p.vote?.[key],actual=real[key]?.percent;
  if(!Number.isFinite(v))return `<span class="poll-vs-missing" title="${key==='FRENTE_AMPLIO'&&Number.isFinite(p.vote.SUMAR)?'Mide Sumar 2023; no equivale a Frente Amplio':'No medido'}">N/C</span>`;
  return `<span class="poll-vs-number">${fmtPct(v)}</span><small class="poll-vs-gap" title="Sondeo menos resultado real">${signed(v-actual)}</small>`;
}
function drawRows(rows){
  el('pollVsRows').innerHTML=rows.map(p=>{
    const href=safeUrl(p.sourceUrl),historic=Number.isFinite(p.vote.SUMAR),cls=historic?' poll-historic':'';
    return `<tr class="${cls}"><td class="poll-vs-poll"><strong>${esc(p.pollster)}</strong><small>${esc(p.publisher||'')} · ${fmtDate(p.published)}</small>${historic?'<small class="poll-vs-historical-label">Sumar histórico · no comparable con Frente Amplio</small>':''}</td>
      <td class="numeric">${p.sample?fmtN(p.sample):'—'}</td>
      ${parties.map(x=>`<td class="numeric">${cell(p,x.key)}</td>`).join('')}
      <td>${href?`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" aria-label="Fuente de ${esc(p.pollster)} del ${esc(p.published)}">Fuente ↗</a>`:'—'}</td>
    </tr>`;
  }).join('')||'<tr><td colspan="7" class="poll-vs-empty">No hay encuestas para los filtros seleccionados.</td></tr>';
}
function renderPollComparison(){const rows=selectPolls();summary(rows);drawRows(rows);}
for(const id of ['pollVsMode','pollVsCohort'])el(id).addEventListener('change',renderPollComparison);
el('pollVsSearch').addEventListener('input',renderPollComparison);
initResults();renderPollComparison();
})();}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();})();
