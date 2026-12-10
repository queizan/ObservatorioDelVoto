'use strict';
(() => {
  const dataset = window.PULSO_DATA;
  if (!dataset || !Array.isArray(dataset.polls)) {
    document.getElementById('main').innerHTML = '<p class="no-js">No se pudo cargar el archivo de encuestas. Comprueba que existe <code>data/polls.js</code>.</p>';
    return;
  }
  const allPolls = [...dataset.polls].sort((a,b) => b.published.localeCompare(a.published) || b.fieldworkEnd.localeCompare(a.fieldworkEnd) || a.id.localeCompare(b.id));
  const parties = [
    {key:'PP',label:'PP',color:'#1767b2'},
    {key:'PSOE',label:'PSOE',color:'#e0454d'},
    {key:'VOX',label:'Vox',color:'#5c9739'},
    {key:'SUMAR',label:'Sumar · histórico',color:'#d64d9b'},
    {key:'FRENTE_AMPLIO',label:'Frente Amplio',color:'#9b4bca'}
  ];
  const OTHER = {key:'OTROS',label:'Resto',color:'#d8ddd9'};
  const CANDIDACIES=['SUMAR','FRENTE_AMPLIO'];
  const candidacyOf=p=>CANDIDACIES.find(k=>Number.isFinite(p.vote?.[k]))||null;
  const $ = id => document.getElementById(id);
  const fmt = n => Number(n).toLocaleString('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1});
  const pct = n => fmt(n) + ' %';
  const fmtDate = iso => iso ? new Date(iso+'T12:00:00Z').toLocaleDateString('es-ES',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).replace(/\./g,'') : 'No indicado';
  const escapeHTML = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const attr = escapeHTML;
  const mean = nums => nums.length ? nums.reduce((a,b)=>a+b,0)/nums.length : 0;
  const categories = {organismo:'Organismo público',prensa:'Prensa',tv_radio:'Radio / TV',digital:'Medio digital',informe:'Informe'};
  const state={mode:'latest',scope:'all',candidacy:allPolls.some(p=>candidacyOf(p)==='FRENTE_AMPLIO')?'FRENTE_AMPLIO':'SUMAR',lines:new Set(parties.map(p=>p.key))};
  const visibleParties=()=>parties.filter(p=>!CANDIDACIES.includes(p.key)||p.key===state.candidacy);
  const coalitionSelectedKeys = new Set();
  let currentCoalitionSeats = null;

  function latestPerHouse(polls) {
    const map = new Map();
    for (const p of [...polls].sort((a,b)=> b.published.localeCompare(a.published) || b.fieldworkEnd.localeCompare(a.fieldworkEnd))) {
      if (!map.has(p.pollster)) map.set(p.pollster,p);
    }
    return [...map.values()];
  }
  const scoped = arr => state.scope==='private' ? arr.filter(p=>p.category!=='organismo') : arr;
  // A snapshot uses a single electoral candidature; historical Sumar and Frente Amplio never add up.
  const inAverage=()=>{const arr=scoped(allPolls).filter(p=>candidacyOf(p)===state.candidacy);return state.mode==='latest'?latestPerHouse(arr):arr;};
  const avgVotes=polls=>{
    const out={};for(const p of visibleParties())out[p.key]=mean(polls.map(row=>row.vote[p.key]).filter(Number.isFinite));
    out.OTROS=Math.max(0,100-visibleParties().reduce((n,p)=>n+out[p.key],0));return out;
  };
  const seatPubs=polls=>polls.filter(row=>visibleParties().every(p=>Number.isFinite(row.seats?.[p.key])));
  function avgSeats(polls){
    const seatPolls=seatPubs(polls);if(!seatPolls.length)return null;
    const result={};for(const p of visibleParties())result[p.key]=mean(seatPolls.map(row=>row.seats[p.key]));
    result.OTROS=Math.max(0,350-visibleParties().reduce((n,p)=>n+result[p.key],0));
    return {result,seatPolls};
  }
  function renderStats(active){
    $('navCount').textContent=allPolls.length;
    $('statPolls').textContent=allPolls.length;
    $('statHouses').textContent=new Set(allPolls.map(p=>p.pollster)).size;
    $('statInAverage').textContent=active.length;
    $('statMode').textContent=(state.mode==='latest'?'Última por instituto':'Todas con peso igual')+' · '+(state.candidacy==='FRENTE_AMPLIO'?'Frente Amplio':'Sumar');
    $('averageSubtitle').textContent=active.length+' mediciones comparables · '+(state.candidacy==='FRENTE_AMPLIO'?'Frente Amplio 2026':'Sumar histórico')+(state.scope==='private'?' · sin CIS':'');
    $('candidacyContext').textContent=state.candidacy==='FRENTE_AMPLIO'?'Solo encuestas que identifican Frente Amplio; no se mezclan con sondeos históricos de Sumar. La muestra de institutos es todavía reducida.':'Solo encuestas que identifican Sumar antes del registro de Frente Amplio; sin mezclar ambas coaliciones.';
  }
  function polar(cx,cy,r,a){let theta=a*Math.PI/180;return [cx+r*Math.cos(theta),cy+r*Math.sin(theta)];}
  function arc(cx,cy,r,start,end){let [x1,y1]=polar(cx,cy,r,start),[x2,y2]=polar(cx,cy,r,end); return `M${x1.toFixed(3)} ${y1.toFixed(3)} A${r} ${r} 0 ${end-start>180?1:0} 1 ${x2.toFixed(3)} ${y2.toFixed(3)}`;}
  function drawGauge(votes,active){
    if(!active.length){$('gauge').innerHTML='<p class="coalition-empty">No hay mediciones de esta candidatura con los filtros actuales.</p>';$('gaugeLegend').innerHTML='';$('voteBars').innerHTML='';return;}
    const shown=visibleParties(),groups=[...shown,OTHER].map(p=>({...p,value:votes[p.key]})),sorted=[...shown].sort((a,b)=>votes[b.key]-votes[a.key]);
    let a=180;
    const arcs=groups.map(p=>{const length=Math.max(0,180*(p.value/100)),start=a,end=a+length;a=end;return length<.1?'':`<path d="${arc(285,289,206,start+.22,end-.22)}" fill="none" stroke="${p.color}" stroke-width="50" stroke-linecap="butt"><title>${p.label}: ${pct(p.value)}</title></path>`;}).join('');
    const top=sorted[0];
    $('gauge').innerHTML=`<svg viewBox="0 0 570 315" role="img" aria-label="Media de intención de voto: ${groups.map(g=>`${g.label} ${pct(g.value)}`).join(', ')}"><path d="${arc(285,289,206,180,360)}" stroke="#ecf0ed" stroke-width="50" fill="none"/>${arcs}<text x="285" y="225" class="gauge-caption" text-anchor="middle">MAYOR PORCENTAJE MEDIO</text><text x="285" y="275" class="big-number" text-anchor="middle">${pct(votes[top.key])}</text><text x="285" y="297" fill="${top.color}" font-size="13" font-weight="780" text-anchor="middle">${top.label.toUpperCase()}</text></svg>`;
    $('gaugeLegend').innerHTML=groups.map(p=>`<div class="legend-item"><i class="legend-swatch" style="background:${p.color}"></i>${p.label} <b>${pct(p.value)}</b></div>`).join('');
    $('voteBars').innerHTML=sorted.map(p=>`<div class="vote-bar"><div class="vote-bar-head"><span class="party-name"><i class="party-dot" style="background:${p.color}"></i>${p.label}</span><span class="party-value">${fmt(votes[p.key])}<small> %</small></span></div><div class="bar-track"><div class="bar-fill" style="background:${p.color};width:${votes[p.key]}%"></div></div></div>`).join('');
  }
  function rangeFor(polls,key){
    const min=Math.min(...polls.map(p=>p.seatIntervals?.[key]?.[0] ?? p.seats[key]));
    const max=Math.max(...polls.map(p=>p.seatIntervals?.[key]?.[1] ?? p.seats[key]));
    return {min,max};
  }
  function drawSeats(polls){
    const results=avgSeats(polls);
    if(!results){$('seatComposition').innerHTML='<p>Sin proyecciones de escaños comparables.</p>'; $('seatSummary').innerHTML='';$('seatRanges').innerHTML='';renderCoalition(null);return;}
    const {result:r,seatPolls}=results;
    // Largest remainder assignment avoids accidentally allocating more than 350 after rounding.
    const labels=[...visibleParties(),OTHER];const raw=labels.map(p=>({...p,value:r[p.key],whole:Math.floor(r[p.key]),fraction:r[p.key]-Math.floor(r[p.key])}));
    let diff=350-raw.reduce((s,p)=>s+p.whole,0);
    [...raw].sort((a,b)=>b.fraction-a.fraction).slice(0,diff).forEach(p=>p.whole++);
    $('seatComposition').innerHTML=raw.map(p=>`<div class="seat-slice ${p.key==='OTROS'?'s-other':''}" title="${p.label}: ${p.whole} escaños ilustrativos" style="background:${p.color};width:${(p.whole/350*100).toFixed(3)}%">${p.whole>=24?p.whole:''}</div>`).join('');
    $('seatSummary').innerHTML=raw.map(p=>`<div class="seat-mini"><span><i class="party-dot" style="width:7px;height:7px;background:${p.color}"></i>${p.label}</span><strong>${p.whole}</strong></div>`).join('');
    renderCoalition(raw);
    const a=visibleParties().map(p=>({...p,...rangeFor(seatPolls,p.key),avg:r[p.key]}));
    // All four active candidacies share a common 0..180 seat axis.
    $('seatRanges').innerHTML=a.map(p=>`<div class="range-row"><div class="range-label" style="color:${p.color}">${p.label}</div><div class="range-track"><div class="range-band" style="background:${p.color};left:${p.min/180*100}%;width:${(p.max-p.min)/180*100}%"></div><div class="range-dot" style="color:${p.color};background:${p.color};left:${p.avg/180*100}%" title="Media ${fmt(p.avg)} escaños"></div></div><div class="range-value"><strong>${Math.round(p.avg)}</strong> <span>(${Math.floor(p.min)}–${Math.ceil(p.max)})</span></div></div>`).join('')+`<p class="chart-footnote">${seatPolls.length} sondeos con proyección parlamentaria disponible en la selección actual. Rangos publicados; la cifra destacada es su promedio redondeado.</p>`;
  }
  function renderCoalition(seats){
    currentCoalitionSeats = seats;
    const choices=$('coalitionChoices'), tags=$('coalitionSelected'), meter=$('coalitionMeterSegments'), output=$('coalitionResult');
    if(!seats){
      choices.innerHTML='<p class="coalition-empty">Sin proyecciones de escaños disponibles.</p>';
      tags.innerHTML='<p class="coalition-placeholder">No hay escaños comparables para esta selección.</p>';
      meter.innerHTML='';output.textContent='';$('coalitionClear').disabled=true;return;
    }
    const seatByKey=Object.fromEntries(seats.map(p=>[p.key,p.whole]));
    choices.innerHTML=visibleParties().map(p=>`<button type="button" class="coalition-choice ${coalitionSelectedKeys.has(p.key)?'is-selected':''}" draggable="true" data-coalition-add="${p.key}" aria-pressed="${coalitionSelectedKeys.has(p.key)}" title="Arrastrar o pulsar para ${coalitionSelectedKeys.has(p.key)?'quitar':'añadir'} ${p.label}"><span class="coalition-party"><i class="party-dot" style="background:${p.color}"></i>${p.label}</span><strong>${seatByKey[p.key]} <small>esc.</small></strong><span class="choice-symbol">${coalitionSelectedKeys.has(p.key)?'✓':'+'}</span></button>`).join('');
    const selected=visibleParties().filter(p=>coalitionSelectedKeys.has(p.key));
    const total=selected.reduce((n,p)=>n+seatByKey[p.key],0);
    tags.innerHTML=selected.length?selected.map(p=>`<button type="button" class="coalition-tag" data-coalition-remove="${p.key}" title="Quitar ${p.label}" aria-label="Quitar ${p.label} de la combinación"><i class="party-dot" style="background:${p.color}"></i>${p.label} · ${seatByKey[p.key]} <span aria-hidden="true">×</span></button>`).join(''):'<p class="coalition-placeholder">Arrastra aquí los partidos o selecciónalos a la izquierda.</p>';
    meter.innerHTML=selected.map(p=>`<div class="coalition-meter-piece" style="background:${p.color};width:${(seatByKey[p.key]/350*100).toFixed(4)}%" title="${p.label}: ${seatByKey[p.key]} escaños"></div>`).join('');
    const diff=176-total;
    const status=total>=176?(total===176?'Alcanza exactamente la mayoría absoluta':`Supera la mayoría absoluta por ${-diff} escaños`):`Faltan ${diff} escaños para la mayoría absoluta`;
    output.innerHTML=`<div><strong>${total}<span> / 350</span></strong><small>${selected.length} ${selected.length===1?'partido seleccionado':'partidos seleccionados'}</small></div><p class="${total>=176?'coalition-success':''}">${escapeHTML(status)}</p>`;
    $('coalitionClear').disabled=!selected.length;
    $('coalitionDrop').classList.toggle('is-filled',selected.length>0);
  }
  function initCoalition(){
    $('coalitionChoices').addEventListener('click',e=>{
      const btn=e.target.closest('[data-coalition-add]');if(!btn||!currentCoalitionSeats)return;
      const key=btn.dataset.coalitionAdd;
      if(coalitionSelectedKeys.has(key))coalitionSelectedKeys.delete(key);else coalitionSelectedKeys.add(key);
      renderCoalition(currentCoalitionSeats);
    });
    $('coalitionSelected').addEventListener('click',e=>{
      const btn=e.target.closest('[data-coalition-remove]');if(!btn)return;
      coalitionSelectedKeys.delete(btn.dataset.coalitionRemove);renderCoalition(currentCoalitionSeats);
    });
    $('coalitionChoices').addEventListener('dragstart',e=>{
      const btn=e.target.closest('[data-coalition-add]');if(!btn||!currentCoalitionSeats){e.preventDefault();return;}
      e.dataTransfer.setData('text/plain',btn.dataset.coalitionAdd);
      e.dataTransfer.effectAllowed='copy';
    });
    const drop=$('coalitionDrop');
    drop.addEventListener('dragover',e=>{if(!currentCoalitionSeats)return;e.preventDefault();e.dataTransfer.dropEffect='copy';drop.classList.add('drag-over');});
    drop.addEventListener('dragleave',e=>{if(!drop.contains(e.relatedTarget))drop.classList.remove('drag-over');});
    drop.addEventListener('drop',e=>{
      e.preventDefault();drop.classList.remove('drag-over');
      const key=e.dataTransfer.getData('text/plain');
      if(currentCoalitionSeats&&visibleParties().some(p=>p.key===key)){coalitionSelectedKeys.add(key);renderCoalition(currentCoalitionSeats);}
    });
    $('coalitionClear').addEventListener('click',()=>{coalitionSelectedKeys.clear();renderCoalition(currentCoalitionSeats);});
  }

  const campaignStart='2026-11-13';
  const timelineRange={mode:'global',from:'',to:''};
  const timelineEvents=[
    {
      date:'2026-10-05',
      title:'Convocatoria de las elecciones del 29N',
      description:'El presidente del Gobierno anunció el adelanto electoral y la convocatoria de elecciones generales para el 29 de noviembre de 2026.',
      source:'RTVE',
      sourceUrl:'https://www.rtve.es/noticias/20261005/actualidad-politica-acampada-sol-ultima-hora-directo-cronica/17252760.shtml'
    },
    {
      date:'2026-10-28',
      title:'Accidente ferroviario de Urda (Toledo)',
      description:'La colisión de dos trenes de alta velocidad en Urda alteró la precampaña: la mayoría de partidos suspendieron sus actos previstos ese día.',
      source:'RTVE',
      sourceUrl:'https://www.rtve.es/noticias/20261028/todos-partidos-salvo-vox-suspenden-actos-campana-accidente-tren-toledo/17286743.shtml'
    },
    {
      date:'2026-11-13',
      title:'Inicio de campaña y primer debate televisivo',
      description:'Comenzó oficialmente la campaña del 29N. Esa noche laSexta celebró un debate sobre economía, vivienda, pensiones e infraestructuras con representantes de PP, PSOE, Vox y Frente Amplio.',
      source:'laSexta',
      sourceUrl:'https://amp.lasexta.com/elecciones/generales/vea-integro-debate-electoral-lasexta-cuerpo-psoe-bravo-bustinduy-frente-amplio-figaredo-vox_202611136af78ff9d3bddc0868b0f3c3.html'
    },
    {
      date:'2026-11-14',
      title:'Nueva actuación relacionada con el caso Koldo',
      description:'El PSOE comunicó que había denunciado ante la Agencia Tributaria los pagos de Okdiario para la defensa de Koldo García. Se muestra como actuación denunciada, no como acreditación de delito.',
      source:'EL PAÍS',
      sourceUrl:'https://elpais.com/espana/elecciones-generales/2026-11-14/campana-elecciones-29n-y-actualidad-politica-en-directo.html'
    },
    {
      date:'2026-11-19',
      title:'Cara a cara Sánchez–Feijóo',
      description:'Pedro Sánchez y Alberto Núñez Feijóo celebraron el cara a cara de la campaña. El debate abordó vivienda, economía, servicios públicos, corrupción, migración y política exterior.',
      source:'RTVE',
      sourceUrl:'https://www.rtve.es/noticias/20261120/debate-electoral-pedro-sanchez-feijoo-elecciones-2026-cronica/17318763.shtml'
    }
  ];
  const dayNumber=iso=>Date.parse(iso+'T12:00:00Z')/86400000;
  const madridToday=()=>{
    const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const get=type=>parts.find(p=>p.type===type)?.value||'';
    return get('year')+'-'+get('month')+'-'+get('day');
  };
  const signedPP=value=>{
    const rounded=Math.round(value*10)/10;
    if(Math.abs(rounded)<0.05)return '0,0 pp';
    return (rounded>0?'+':'−')+fmt(Math.abs(rounded))+' pp';
  };
  const exactPct=value=>Number(value).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' %';
  function drawTimeline(){
    const allowed=scoped(allPolls),dates=[...new Set(allowed.map(p=>p.published))].sort();
    if(!dates.length){$('timeline').innerHTML='';return;}
    const first=dates[0],last=dates[dates.length-1],today=madridToday();
    let from=first,to=last;
    if(timelineRange.mode==='campaign'){from=campaignStart;to=today;}
    if(timelineRange.mode==='custom'){from=timelineRange.from||first;to=timelineRange.to||last;}
    const global=$('timelineGlobal'),campaign=$('timelineCampaign'),custom=$('timelineCustom');
    for(const [button,mode] of [[global,'global'],[campaign,'campaign'],[custom,'custom']]){
      const active=timelineRange.mode===mode;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
    }
    $('timelineDateFields').hidden=timelineRange.mode!=='custom';
    const visibleDates=dates.filter(day=>day>=from&&day<=to);
    if(timelineRange.mode==='campaign'){
      $('timelineRangeStatus').textContent='Campaña · '+fmtDate(from)+' — '+fmtDate(to)+' · '+visibleDates.length+' fechas con encuestas · escala Y ajustada';
    }else if(timelineRange.mode==='custom'){
      $('timelineRangeStatus').textContent='Intervalo: '+fmtDate(from)+' — '+fmtDate(to)+' · '+visibleDates.length+' fechas con encuestas · escala Y ajustada';
    }else{
      $('timelineRangeStatus').textContent='Vista global · '+fmtDate(first)+' — '+fmtDate(last);
    }
    if(from>to){$('timeline').innerHTML='<p class="chart-footnote">La fecha inicial debe ser anterior o igual a la final.</p>';return;}
    if(!visibleDates.length){$('timeline').innerHTML='<p class="chart-footnote">No hay encuestas publicadas en este intervalo. Selecciona otras fechas.</p>';return;}

    const seriesData=parties.filter(p=>state.lines.has(p.key)).map(p=>{
      const isCandidacy=CANDIDACIES.includes(p.key),cohort=isCandidacy?allowed.filter(row=>candidacyOf(row)===p.key):allowed;
      const seriesDates=(isCandidacy?[...new Set(cohort.map(row=>row.published))].sort():dates).filter(day=>day>=from&&day<=to);
      const points=seriesDates.map(day=>{
        const recent=latestPerHouse(cohort.filter(row=>row.published<=day)),values=recent.map(row=>row.vote[p.key]).filter(Number.isFinite);
        if(!values.length)return null;
        return {date:day,size:values.length,value:mean(values)};
      }).filter(Boolean);
      return {party:p,points};
    }).filter(row=>row.points.length);

    const variation=$('campaignVariation');
    if(timelineRange.mode==='campaign'){
      const rows=seriesData.map(({party:p,points})=>{
        const firstPoint=points[0],lastPoint=points[points.length-1],delta=lastPoint.value-firstPoint.value;
        const arrow=delta>0.049?'↑':delta<-0.049?'↓':'→';
        return '<div class="variation-chip" title="Cambio entre '+fmtDate(firstPoint.date)+' y '+fmtDate(lastPoint.date)+'"><span class="variation-dot" style="--variation-color:'+p.color+'"></span><strong>'+escapeHTML(p.label)+'</strong><b>'+arrow+' '+signedPP(delta)+'</b></div>';
      }).join('');
      variation.hidden=false;
      variation.innerHTML='<span class="variation-heading">VARIACIÓN CAMPAÑA</span><div class="variation-list">'+rows+'</div>';
    }else{
      variation.hidden=true;variation.innerHTML='';
    }

    const allValues=seriesData.flatMap(row=>row.points.map(point=>point.value));
    let yMin=0,yMax=40;
    const zoomed=timelineRange.mode!=='global'&&allValues.length;
    if(zoomed){
      const rawMin=Math.min(...allValues),rawMax=Math.max(...allValues);
      const spread=Math.max(1,rawMax-rawMin),pad=Math.max(0.8,spread*0.08);
      yMin=Math.max(0,Math.floor((rawMin-pad)/2)*2);
      yMax=Math.ceil((rawMax+pad)/2)*2;
      if(yMax-yMin<6){
        const centre=(yMax+yMin)/2;yMin=Math.max(0,Math.floor(centre-3));yMax=Math.ceil(centre+3);
      }
    }
    const W=1050,H=320,l=48,r=18,t=29,b=39,span=Math.max(1,dayNumber(to)-dayNumber(from));
    const x=day=>l+((dayNumber(day)-dayNumber(from))/span)*(W-l-r);
    const y=v=>t+((yMax-v)/(yMax-yMin))*(H-t-b);
    const tickFormat=day=>new Date(day+'T12:00:00Z').toLocaleDateString('es-ES',{day:'2-digit',month:'short',timeZone:'UTC'}).replace(/\./g,'').toUpperCase();
    const yTicks=Array.from({length:5},(_,i)=>yMin+(yMax-yMin)*(i/4));
    let lines='';
    for(const v of yTicks)lines+=`<line class="grid-line" x1="${l}" x2="${W-r}" y1="${y(v)}" y2="${y(v)}"/><text x="${l-11}" y="${y(v)+4}" text-anchor="end">${Number.isInteger(v)?v:v.toFixed(1)}%</text>`;
    const tickCount=span<=14?Math.min(Math.max(2,Math.round(span)),7):span<=45?6:4;
    const ticks=[...new Set(Array.from({length:tickCount+1},(_,i)=>{const n=dayNumber(from)+Math.round(span*i/tickCount);return new Date(n*86400000).toISOString().slice(0,10)}))];
    for(let i=0;i<ticks.length;i++)lines+=`<text x="${x(ticks[i])}" y="${H-9}" text-anchor="${i===0?'start':i===ticks.length-1?'end':'middle'}">${tickFormat(ticks[i])}</text>`;

    const transition=dataset.metadata.candidacyTransition;
    if(transition&&transition.date>=from&&transition.date<=to){
      const xx=x(transition.date);
      lines+=`<line class="transition-line" x1="${xx}" x2="${xx}" y1="${t}" y2="${H-b}"/><title>Registro Frente Amplio · 16 octubre</title>`;
    }

    const activeEvents=timelineEvents.filter(event=>event.date>=from&&event.date<=to);
    const eventMarks=activeEvents.map((event,i)=>{
      const xx=x(event.date);
      const label=event.date===campaignStart?`<text class="campaign-label" x="${Math.min(W-r-8,xx+5)}" y="14" text-anchor="${xx>W-210?'end':'start'}">13 NOV · INICIO CAMPAÑA</text>`:'';
      return `<line class="timeline-event-line" x1="${xx}" x2="${xx}" y1="${t}" y2="${H-b}"/><circle class="timeline-event-dot" cx="${xx}" cy="${t+3}" r="4.5"/><line class="timeline-event-hit" data-event-index="${i}" x1="${xx}" x2="${xx}" y1="${t}" y2="${H-b}"/>${label}`;
    }).join('');

    const renderedSeries=seriesData.map(({party:p,points},seriesIndex)=>{
      const mapped=points.map(row=>({...row,coords:[x(row.date),y(row.value)]}));
      const path=mapped.map((row,i)=>`${i===0?'M':'L'}${row.coords[0].toFixed(2)} ${row.coords[1].toFixed(2)}`).join(' ');
      const circles=mapped.map(row=>`<circle class="timeline-point" cx="${row.coords[0]}" cy="${row.coords[1]}" r="3.4" fill="${p.color}" stroke="#fff" stroke-width="1"/>`).join('');
      return {party:p,points:mapped,svg:`<path class="series-line" stroke="${p.color}" d="${path}"/><path class="series-hover-hit" data-series-index="${seriesIndex}" d="${path}"/>${circles}`};
    });
    const rendered=renderedSeries.map(row=>row.svg).join('');

    $('timeline').innerHTML=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Evolución de encuestas desde ${fmtDate(from)} hasta ${fmtDate(to)}; eje Y de ${yMin}% a ${yMax}%">${lines}${eventMarks}${rendered}</svg><div id="timelineTooltip" class="timeline-tooltip" hidden></div>`;

    const chart=$('timeline'),svg=chart.querySelector('svg'),tooltip=$('timelineTooltip');
    let hideTimer=null;
    const hideTooltip=()=>{clearTimeout(hideTimer);hideTimer=setTimeout(()=>{tooltip.hidden=true;},90);};
    const cancelHide=()=>clearTimeout(hideTimer);
    const placeTooltip=(clientX,clientY,content)=>{
      cancelHide();
      tooltip.innerHTML=content;tooltip.hidden=false;
      const rect=chart.getBoundingClientRect();
      const width=tooltip.offsetWidth||250,height=tooltip.offsetHeight||90;
      let left=clientX-rect.left+14,top=clientY-rect.top-height-12;
      if(left+width>rect.width-6)left=Math.max(6,clientX-rect.left-width-14);
      if(top<4)top=Math.min(rect.height-height-4,clientY-rect.top+14);
      tooltip.style.left=Math.max(4,left)+'px';tooltip.style.top=Math.max(4,top)+'px';
    };
    tooltip.addEventListener('pointerenter',cancelHide);tooltip.addEventListener('pointerleave',hideTooltip);

    chart.querySelectorAll('[data-series-index]').forEach(hit=>{
      hit.addEventListener('pointermove',event=>{
        const row=renderedSeries[Number(hit.dataset.seriesIndex)];
        if(!row?.points?.length)return;
        const rect=svg.getBoundingClientRect(),svgX=(event.clientX-rect.left)/rect.width*W;
        const nearest=row.points.reduce((best,point)=>Math.abs(point.coords[0]-svgX)<Math.abs(best.coords[0]-svgX)?point:best,row.points[0]);
        placeTooltip(event.clientX,event.clientY,
          '<div class="timeline-tooltip-party"><span style="--tooltip-color:'+row.party.color+'"></span><strong>'+escapeHTML(row.party.label)+'</strong></div>'+
          '<b class="timeline-tooltip-value">'+exactPct(nearest.value)+'</b>'+
          '<small>'+fmtDate(nearest.date)+' · media de '+nearest.size+' instituto'+(nearest.size===1?'':'s')+'</small>'
        );
      });
      hit.addEventListener('pointerleave',hideTooltip);
    });

    chart.querySelectorAll('[data-event-index]').forEach(hit=>{
      hit.addEventListener('pointerenter',event=>{
        const item=activeEvents[Number(hit.dataset.eventIndex)];if(!item)return;
        placeTooltip(event.clientX,event.clientY,
          '<div class="timeline-tooltip-event"><span></span><strong>'+escapeHTML(item.title)+'</strong></div>'+
          '<small class="timeline-tooltip-date">'+fmtDate(item.date)+'</small>'+
          '<p>'+escapeHTML(item.description)+'</p>'+
          '<a href="'+attr(item.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Fuente · '+escapeHTML(item.source)+' ↗</a>'
        );
      });
      hit.addEventListener('pointermove',event=>{
        const item=activeEvents[Number(hit.dataset.eventIndex)];if(!item)return;
        placeTooltip(event.clientX,event.clientY,
          '<div class="timeline-tooltip-event"><span></span><strong>'+escapeHTML(item.title)+'</strong></div>'+
          '<small class="timeline-tooltip-date">'+fmtDate(item.date)+'</small>'+
          '<p>'+escapeHTML(item.description)+'</p>'+
          '<a href="'+attr(item.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Fuente · '+escapeHTML(item.source)+' ↗</a>'
        );
      });
      hit.addEventListener('pointerleave',hideTooltip);
    });
  }
  function renderUpdates(){
    const byInsertion=[...allPolls].sort((a,b)=>(b.addedAt||b.published).localeCompare(a.addedAt||a.published) || b.published.localeCompare(a.published) || a.id.localeCompare(b.id));
    const recent=byInsertion.slice(0,6);
    $('latestCut').textContent=`CORTE · ${fmtDate(dataset.metadata.lastUpdated).toUpperCase()}`;
    $('latestUpdates').innerHTML=recent.length?recent.map(p=>`<article class="update-entry">
      <div class="update-entry-date"><time datetime="${attr(p.published)}">${fmtDate(p.published)}</time><span>PUBLICACIÓN</span></div>
      <div class="update-entry-main"><strong>${escapeHTML(p.publisher)}</strong><small>${escapeHTML(p.pollster)}${p.addedAt?' · Incorporada '+fmtDate(p.addedAt):''}</small></div>
      <button class="update-detail" type="button" data-latest-detail="${attr(p.id)}" aria-label="Ver ficha de ${attr(p.pollster)} publicada el ${fmtDate(p.published)}">Ver sondeo ↗</button>
    </article>`).join(''):'<p class="coalition-empty">Aún no hay sondeos registrados.</p>';
    $('latestUpdates').querySelectorAll('[data-latest-detail]').forEach(el=>el.addEventListener('click',()=>{const p=allPolls.find(row=>row.id===el.dataset.latestDetail);if(p)modal(p);}));
  }
  function renderMeta(){
    const cut=dataset.metadata.lastUpdated||allPolls[0]?.published;
    if(!cut)return;
    $('dataCutDate').textContent=fmtDate(cut).toUpperCase();
    $('footerDataCut').textContent=cut.split('-').reverse().join('.');
    $('methodDataCut').textContent=fmtDate(cut);
    // Build month filters from data so new months appear automatically.
    const archiveMonth=$('archiveMonth');
    const label=new Intl.DateTimeFormat('es-ES',{month:'long',year:'numeric',timeZone:'UTC'});
    [...new Set(allPolls.map(p=>p.published.slice(0,7)))].sort().reverse().forEach(month=>{
      const option=document.createElement('option');option.value=month;option.textContent=label.format(new Date(month+'-01T12:00:00Z')).replace(/^./,c=>c.toUpperCase());archiveMonth.appendChild(option);
    });
  }

  function renderOverview(){const active=inAverage();renderStats(active);drawGauge(avgVotes(active),active);drawSeats(active);drawTimeline();}

  function modal(p){
    $('dialogContent').innerHTML=`<h2 id="modalTitle">${escapeHTML(p.pollster)}</h2><p class="modal-lead">Publicado por ${escapeHTML(p.publisher)} · ${escapeHTML(categories[p.category]||'Medio')}</p>
    <div class="modal-meta"><div><span>FECHA DE PUBLICACIÓN</span><strong>${fmtDate(p.published)}</strong></div><div><span>TRABAJO DE CAMPO</span><strong>${fmtDate(p.fieldworkStart)} — ${fmtDate(p.fieldworkEnd)}</strong></div><div><span>TAMAÑO DE MUESTRA</span><strong>${p.sample?Number(p.sample).toLocaleString('es-ES'):'No disponible'}</strong></div><div><span>ÁMBITO</span><strong>España · nacional</strong></div></div>
    <div class="modal-rows">${parties.filter(k=>Number.isFinite(p.vote?.[k.key])).map(k=>`<div class="modal-vote"><span class="party-name"><i class="party-dot" style="background:${k.color}"></i>${k.label}</span><strong>${pct(p.vote[k.key])}${p.seats?.[k.key]!=null?` <small style="color:#85918d;font-size:10px;font-weight:500">· ${fmt(p.seats[k.key])} esc.</small>`:''}</strong></div>`).join('')}</div>
    ${p.note?`<p class="chart-footnote">${escapeHTML(p.note)}</p>`:''}
    <div class="modal-footer"><small>${p.sourceType==='recopilacion'?'Enlace a catálogo o recopilación cuando no hay URL de noticia directa.':p.sourceType==='cobertura'?'Cobertura informativa de la encuesta; no es una ficha primaria.':'Enlace a la publicación de referencia.'}</small><a class="button button-dark" target="_blank" rel="noopener noreferrer" href="${attr(p.sourceUrl)}">Abrir fuente ↗</a></div>`;
    const dialog=$('pollDialog');if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  }
  function archiveLeaders(poll) {
    const available = parties.filter(p=>Number.isFinite(poll.vote?.[p.key]));
    if (!available.length) return [];
    const maximum = Math.max(...available.map(p=>poll.vote[p.key]));
    return available.filter(p=>Math.abs(poll.vote[p.key]-maximum)<0.000001).map(p=>p.key);
  }
  function renderArchiveLeaders(results) {
    const counts=Object.fromEntries(parties.map(p=>[p.key,0]));
    let tiedOrUnknown=0;
    for (const poll of results) {
      const leaders=archiveLeaders(poll);
      if (leaders.length===1) counts[leaders[0]]++;
      else tiedOrUnknown++;
    }
    $('archiveLeaderContext').textContent = results.length+' '+(results.length===1?'sondeo visible':'sondeos visibles');
    const cards=parties.map(p=>{
      const ratio=results.length ? counts[p.key]/results.length*100 : 0;
      return `<div class="archive-leader-card" style="--leader-color:${p.color}"><div class="archive-leader-main"><span class="archive-leader-party"><i class="party-dot" style="background:${p.color}"></i>${p.label}</span><strong class="archive-leader-count">${counts[p.key]}</strong></div><div class="archive-leader-track" aria-hidden="true"><span style="width:${ratio.toFixed(2)}%"></span></div><small>${counts[p.key]} de ${results.length} encuestas</small></div>`;
    });
    if (tiedOrUnknown) cards.push(`<div class="archive-leader-card archive-leader-tie"><div class="archive-leader-main"><span class="archive-leader-party">Empate / sin datos</span><strong class="archive-leader-count">${tiedOrUnknown}</strong></div><small>Sin liderazgo único</small></div>`);
    $('archiveLeaderSummary').innerHTML=cards.join('');
  }
  function renderArchive(){
    const q=($('archiveSearch').value||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const month=$('archiveMonth').value,cat=$('archiveType').value;
    const results=allPolls.filter(p=>(month==='all'||p.published.startsWith(month))&&(cat==='all'||p.category===cat)&&(!q||`${p.pollster} ${p.publisher}`.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(q)));
    renderArchiveLeaders(results);
    $('archiveCount').textContent=results.length+' '+(results.length===1?'encuesta':'encuestas');
    $('archiveBody').innerHTML=results.length ? results.map(p=>`<tr>
      <td>${fmtDate(p.published)}</td><td><div class="medium-name">${escapeHTML(p.publisher)} ${p.category==='organismo'?'<span class="org-chip">PÚBLICO</span>':''}</div><div class="pollster-name">${escapeHTML(p.pollster)}</div></td>
      ${parties.map(k=>{const isTop=archiveLeaders(p).includes(k.key),has=Number.isFinite(p.vote?.[k.key]);return `<td class="${isTop?'archive-vote-top':''}"${isTop?` style="--leader-color:${k.color}"`:''}><div class="archive-vote-reading"><span>${has?pct(p.vote[k.key]):'—'}</span>${isTop?'<span class="archive-lead-chip" title="Mayor porcentaje entre las candidaturas desglosadas">Mayor %</span>':''}</div></td>`;}).join('')}
      <td><button class="small-details" data-detail="${attr(p.id)}">Ficha ↗</button></td></tr>`).join('') : '<tr><td colspan="8" class="empty-message">No hay sondeos que coincidan con esos filtros.</td></tr>';
    $('archiveBody').querySelectorAll('[data-detail]').forEach(el=>el.addEventListener('click',()=>{const poll=allPolls.find(p=>p.id===el.dataset.detail);if(poll)modal(poll);}));
  }
  function initCompare(){
    const options=allPolls.map(p=>`<option value="${attr(p.id)}">${fmtDate(p.published)} · ${escapeHTML(p.publisher)} (${escapeHTML(p.pollster)})</option>`).join('');
    $('compareA').innerHTML=options;$('compareB').innerHTML=options;
    $('compareA').value='cis-1014'; $('compareB').value='40db-1009';
  }
  function renderCompare(){
    const a=allPolls.find(p=>p.id===$('compareA').value)||allPolls[0];
    const b=allPolls.find(p=>p.id===$('compareB').value)||allPolls[1];
    if(!a||!b)return;
    $('compareMetaA').textContent=`${a.pollster} · campo ${fmtDate(a.fieldworkStart)} al ${fmtDate(a.fieldworkEnd)}`;
    $('compareMetaB').textContent=`${b.pollster} · campo ${fmtDate(b.fieldworkStart)} al ${fmtDate(b.fieldworkEnd)}`;
    $('compareRows').innerHTML=parties.map(p=>{
      const av=a.vote?.[p.key],bv=b.vote?.[p.key],hasA=Number.isFinite(av),hasB=Number.isFinite(bv),comparable=hasA&&hasB,delta=comparable?av-bv:null;
      const percent=v=>Number.isFinite(v)?pct(v):'No medido';
      return `<div class="compare-row"><div class="party-name"><i class="party-dot" style="background:${p.color}"></i>${p.label}</div><div class="compare-bars"><div class="compare-track"><div class="compare-fill" style="width:${hasA?av:0}%;background:${p.color}"></div></div><div class="compare-track"><div class="compare-fill b" style="width:${hasB?bv:0}%;background:${p.color}"></div></div><div style="font-size:10px;color:#85918d;display:flex;justify-content:space-between"><span>A · ${percent(av)}</span><span>B · ${percent(bv)}</span></div></div><div class="compare-diff" style="color:${comparable&&Math.abs(delta)>=.05?p.color:'#687878'}">${comparable?(delta>0?'+':'')+fmt(delta):'—'}<small>${comparable?'puntos':'No comparable'}</small></div></div>`;
    }).join('');
    $('comparisonSources').innerHTML=[a,b].map((p,i)=>`<div class="comparison-source"><span>SONDEO ${i?'B':'A'}</span><h3>${escapeHTML(p.publisher)}</h3><p>${escapeHTML(p.pollster)} · ${fmtDate(p.published)} · ${p.sample?Number(p.sample).toLocaleString('es-ES')+' entrevistas':'muestra no disponible'}</p><a href="${attr(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">Consultar publicación ↗</a></div>`).join('');
  }
  function csvDownload(){
    const headers=['ID','Fecha publicación','Instituto','Medio','Tipo','Inicio trabajo campo','Fin trabajo campo','Muestra',...parties.map(p=>p.label+' %'),...parties.map(p=>p.label+' esc.'),'URL de referencia'];
    const records=allPolls.map(p=>[p.id,p.published,p.pollster,p.publisher,categories[p.category],p.fieldworkStart,p.fieldworkEnd,p.sample??'',...parties.map(k=>p.vote[k.key]??''),...parties.map(k=>p.seats?.[k.key]??''),p.sourceUrl]);
    // CSV is Excel-friendly for Spanish locale (semicolon delimiter and decimal commas).
    const cell=val=>'"'+String(val??'').replace(/"/g,'""')+'"';
    const str='\ufeff'+[headers,...records].map(row=>row.map(v=>cell(typeof v==='number'?String(v).replace('.',','):v)).join(';')).join('\r\n');
    const url=URL.createObjectURL(new Blob([str],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='29N_encuestas_'+dataset.metadata.lastUpdated+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),500);
  }
  function navigate(){
    let view=(location.hash||'#panorama').slice(1); if(!['panorama','documentos','comparador','archivo','gobiernos','gobierno-actual','metodologia'].includes(view))view='panorama';
    document.querySelectorAll('.page').forEach(el=>{el.classList.toggle('page-active',el.id===view);el.hidden=el.id!==view;});
    document.querySelectorAll('[data-nav]').forEach(a=>{const yes=a.dataset.nav===view;a.classList.toggle('active',yes);if(yes)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    document.querySelector('.topnav').classList.remove('menu-open');$('menuButton').setAttribute('aria-expanded','false');
    window.scrollTo({top:0,behavior:'instant'});
  }
  function boot(){
    document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
      state.mode=button.dataset.mode;
      document.querySelectorAll('[data-mode]').forEach(b=>{const yes=b.dataset.mode===state.mode;b.classList.toggle('active',yes);b.setAttribute('aria-pressed',String(yes));});renderOverview();
    }));
    $('institutionFilter').addEventListener('change',ev=>{state.scope=ev.target.value;renderOverview();});
    $('candidacyFilter').value=state.candidacy;
    $('candidacyFilter').addEventListener('change',ev=>{state.candidacy=ev.target.value;coalitionSelectedKeys.clear();renderOverview();});
    document.querySelectorAll('[data-party]').forEach(b=>b.addEventListener('click',()=>{if(state.lines.has(b.dataset.party)){state.lines.delete(b.dataset.party);b.classList.remove('active');b.setAttribute('aria-pressed','false');}else{state.lines.add(b.dataset.party);b.classList.add('active');b.setAttribute('aria-pressed','true');}drawTimeline();}));
    const timelineDates=allPolls.map(p=>p.published).sort();
    const minDate=timelineDates[0],maxDate=timelineDates[timelineDates.length-1];
    for(const id of ['timelineFrom','timelineTo']){$(id).min=minDate;$(id).max=maxDate;}
    $('timelineFrom').value=minDate;$('timelineTo').value=maxDate;
    $('timelineGlobal').addEventListener('click',()=>{timelineRange.mode='global';drawTimeline();});
    $('timelineCampaign').addEventListener('click',()=>{timelineRange.mode='campaign';drawTimeline();});
    $('timelineCustom').addEventListener('click',()=>{timelineRange.mode='custom';timelineRange.from=$('timelineFrom').value;timelineRange.to=$('timelineTo').value;drawTimeline();});
    $('timelineReset').addEventListener('click',()=>{$('timelineFrom').value=minDate;$('timelineTo').value=maxDate;timelineRange.mode='custom';timelineRange.from=minDate;timelineRange.to=maxDate;drawTimeline();});
    for(const [id,key] of [['timelineFrom','from'],['timelineTo','to']])$(id).addEventListener('change',()=>{timelineRange.mode='custom';timelineRange[key]=$(id).value;drawTimeline();});
    $('archiveSearch').addEventListener('input',renderArchive);$('archiveMonth').addEventListener('change',renderArchive);$('archiveType').addEventListener('change',renderArchive);$('exportCSV').addEventListener('click',csvDownload);
    initCoalition();renderMeta();renderUpdates();
    initCompare();$('compareA').addEventListener('change',renderCompare);$('compareB').addEventListener('change',renderCompare);
    $('swapCompare').addEventListener('click',()=>{const first=$('compareA').value;$('compareA').value=$('compareB').value;$('compareB').value=first;renderCompare();});
    $('closeDialog').addEventListener('click',()=>$('pollDialog').close());$('pollDialog').addEventListener('click',e=>{if(e.target===$('pollDialog'))$('pollDialog').close();});
    $('menuButton').addEventListener('click',()=>{const nav=document.querySelector('.topnav');nav.classList.toggle('menu-open');$('menuButton').setAttribute('aria-expanded',String(nav.classList.contains('menu-open')));});
    window.addEventListener('hashchange',navigate);
    renderOverview();renderArchive();renderCompare();navigate();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();

