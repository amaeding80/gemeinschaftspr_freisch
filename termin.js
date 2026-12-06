// Unterschrift
var gbSigCanvas, gbSigCtx, gbSigDrawing = false;

function gbSigResizieren(){
  if(!gbSigCanvas) return;
  var dpr = window.devicePixelRatio || 1;
  var rect = gbSigCanvas.getBoundingClientRect();
  if(rect.width < 10) return; // noch nicht sichtbar
  var w = Math.round(rect.width * dpr);
  var h = Math.round(rect.height * dpr);
  // Inhalt merken
  var backup = null;
  if(gbSigCtx && gbSigCanvas.width > 0 && gbSigCanvas.height > 0){
    try { backup = gbSigCtx.getImageData(0, 0, gbSigCanvas.width, gbSigCanvas.height); } catch(e){}
  }
  if(gbSigCanvas.width === w && gbSigCanvas.height === h && gbSigCtx){ return; }
  gbSigCanvas.width = w;
  gbSigCanvas.height = h;
  gbSigCtx = gbSigCanvas.getContext('2d');
  gbSigCtx.setTransform(1,0,0,1,0,0);
  gbSigCtx.scale(dpr, dpr);
  gbSigCtx.strokeStyle = '#1E6AA0';
  gbSigCtx.lineWidth = 2.2;
  gbSigCtx.lineCap = 'round';
  gbSigCtx.lineJoin = 'round';
  // Inhalt wiederherstellen
  if(backup){ gbSigCtx.putImageData(backup, 0, 0); }
}
function gbInitSignatur(){
  gbSigCanvas = document.getElementById('gb-sig-canvas');
  if(!gbSigCanvas) return;
  // Listener nur einmal setzen
  if(!gbSigCanvas._listenersOk){
    gbSigCanvas._listenersOk = true;
    gbSigCanvas.addEventListener('mousedown',function(e){
      gbSigResizieren();
      gbSigDrawing=true;
      var r=gbSigCanvas.getBoundingClientRect();
      gbSigCtx.beginPath(); gbSigCtx.moveTo(e.clientX-r.left, e.clientY-r.top);
    });
    gbSigCanvas.addEventListener('mousemove',function(e){
      if(!gbSigDrawing) return;
      var r=gbSigCanvas.getBoundingClientRect();
      gbSigCtx.lineTo(e.clientX-r.left, e.clientY-r.top); gbSigCtx.stroke();
    });
    gbSigCanvas.addEventListener('mouseup',function(){ gbSigDrawing=false; });
    gbSigCanvas.addEventListener('mouseleave',function(){ gbSigDrawing=false; });
    gbSigCanvas.addEventListener('touchstart',function(e){
      e.preventDefault(); gbSigResizieren();
      gbSigDrawing=true;
      var gbBody=document.getElementById('gb-body');if(gbBody)gbBody.style.overflow='hidden';
      var t=e.touches[0], r=gbSigCanvas.getBoundingClientRect();
      gbSigCtx.beginPath(); gbSigCtx.moveTo(t.clientX-r.left, t.clientY-r.top);
    },{passive:false});
    gbSigCanvas.addEventListener('touchmove',function(e){
      e.preventDefault(); if(!gbSigDrawing) return;
      var t=e.touches[0], r=gbSigCanvas.getBoundingClientRect();
      gbSigCtx.lineTo(t.clientX-r.left, t.clientY-r.top); gbSigCtx.stroke();
    },{passive:false});
    gbSigCanvas.addEventListener('touchend',function(){ gbSigDrawing=false; var gbBody=document.getElementById('gb-body');if(gbBody)gbBody.style.overflow=''; });
    gbSigCanvas.addEventListener('touchcancel',function(){ gbSigDrawing=false; var gbBody=document.getElementById('gb-body');if(gbBody)gbBody.style.overflow=''; });
  }
  // Größe neu setzen
  gbSigResizieren();
  if(gbSigCanvas.getBoundingClientRect().width < 10){
    // nochmal nach dem Zeichnen
    requestAnimationFrame(function(){ gbSigResizieren(); });
  }
}
function gbClearSignatur(){
  if(gbSigCtx) gbSigCtx.clearRect(0,0,gbSigCanvas.width,gbSigCanvas.height);
}
function gbSignaturLeer(){
  if(!gbSigCanvas||!gbSigCtx) return true;
  var d = gbSigCtx.getImageData(0,0,gbSigCanvas.width,gbSigCanvas.height).data;
  for(var i=3;i<d.length;i+=4){ if(d[i]>0) return false; }
  return true;
}
function gbDemoSignatur(delay){
  gbDemoTimer.push(setTimeout(function(){
    gbInitSignatur();
    if(!gbSigCtx) return;
    // zum Feld scrollen
    var canvas = document.getElementById('gb-sig-canvas');
    if(canvas) canvas.scrollIntoView({behavior:'smooth', block:'center'});
    var w = gbSigCanvas.getBoundingClientRect().width;
    var h = gbSigCanvas.getBoundingClientRect().height;
    gbSigCtx.beginPath();
    gbSigCtx.moveTo(w*0.12, h*0.6);
    setTimeout(function(){
      var pts = [[0.2,0.35],[0.28,0.65],[0.36,0.35],[0.44,0.6],
                 [0.52,0.4],[0.6,0.62],[0.7,0.38],[0.78,0.58],[0.86,0.45]];
      pts.forEach(function(p){ gbSigCtx.lineTo(w*p[0], h*p[1]); });
      gbSigCtx.stroke();
    }, 650);
  }, delay));
}

// Termin-Dialog
// Schritt 2 zeigt Demo-Termine, später kommen sie von Doctolib

var gbStep = 1;
var gbSub = null;      // aktueller Unterschritt oder null
var gbSubIdx = -1;
var gbSelectedSlot = null;
var gbAlterWert = null;
var gbMoodWert = null;

var gbSubPanelId = {
  'kind-eltern':'gb-s-kind-eltern',
  'lookup':'gb-s-lookup',
  'kurzcheck':'gb-s-kurzcheck',
  'heute-alter':'gb-s-heute-alter',
  'mood':'gb-s-mood',
  'anamnese':'gb-s1b'
};
var gbSubTitle = {
  'kind-eltern':'Wer kommt zu uns?',
  'lookup':'Ihre Akte finden',
  'kurzcheck':'Kurz bestätigen',
  'heute-alter':'Kurz & knapp',
  'mood':'Kurzer Check-in',
  'anamnese':'Anamnesebogen'
};

function gbCurrentSubFlow(){
  return gbGetRadio('rc-typ')==='bestand'
    ? ['lookup','kurzcheck','heute-alter','mood']
    : ['kind-eltern','heute-alter','mood','anamnese'];
}

function gbPick(el, groupSel, storeFn){
  document.querySelectorAll(groupSel+' .gewaehlt').forEach(function(i){ i.classList.remove('gewaehlt'); });
  el.classList.add('gewaehlt');
  if(storeFn) storeFn(el);
}
function gbPickAge(el){ gbPick(el, '#ha-alter-grid', function(e){ gbAlterWert = e.textContent.trim(); }); }
function gbPickMood(el){ gbPick(el, '#mood-grid', function(e){ gbMoodWert = e.dataset.val; }); }

function gbToggleUpdateForm(){
  var f = document.getElementById('gb-update-form');
  if(!f) return;
  var offen = f.classList.toggle('offen');
  var btn = document.getElementById('gb-update-toggle');
  if(btn) btn.innerHTML = offen
    ? '&#10005; Aktualisierung schließen'
    : '&#9998; Etwas hat sich geändert &#8212; Angaben aktualisieren';
}

function gbValidateSub(sub){
  function pruefen(ids){
    for(var i=0;i<ids.length;i++){
      var el = document.getElementById(ids[i]);
      if(el && !el.value.trim()){ el.focus(); return false; }
    }
    return true;
  }
  if(sub==='kind-eltern'){
    if(!pruefen(['ik-name','ik-geb','ik-kasse','ik-anschrift','ik-hauptvers'])){
      alert('Bitte alle Pflichtfelder zum Kind ausfüllen.'); return false;
    }
    if(!pruefen(['ie-name1','ie-handy','ie-email'])){
      alert('Bitte Name, Handynummer und E-Mail eines Erziehungsberechtigten angeben.'); return false;
    }
    return true;
  }
  if(sub==='lookup'){
    if(!pruefen(['lk-nachname','lk-geb','lk-handy'])){
      alert('Bitte Nachname, Geburtsdatum und Handynummer angeben, damit wir Ihre Akte finden können.');
      return false;
    }
    return true;
  }
  if(sub==='heute-alter'){
    var ha = document.getElementById('ha-heute');
    if(!ha.value.trim()){ alert('Bitte kurz beschreiben, worum es heute geht.'); ha.focus(); return false; }
    if(!gbAlterWert){ alert('Bitte das Alter auswählen.'); return false; }
    return true;
  }
  if(sub==='anamnese'){
    if(gbSignaturLeer()){ alert('Bitte den Anamnesebogen unterschreiben.'); return false; }
    return true;
  }
  return true; // kurzcheck und mood haben keine Pflichtfelder
}

var gbTageKurz = ['So','Mo','Di','Mi','Do','Fr','Sa'];
var gbMonateKurz = ['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];

function gbNaechsterTag(wochentag, offsetWochen){
  var heute = new Date();
  var diff = (wochentag - heute.getDay() + 7) % 7 || 7;
  diff += (offsetWochen||0)*7;
  var d = new Date(heute);
  d.setDate(heute.getDate()+diff);
  return d;
}
function gbFormatDatum(d){
  return gbTageKurz[d.getDay()]+', '+d.getDate()+'. '+gbMonateKurz[d.getMonth()];
}

// Demo-Termine
var gbSlotDaten = [
  {wochentag:1,offset:0,zeiten:['08:30','09:00','10:30','11:00'],labelIdx:0},
  {wochentag:2,offset:0,zeiten:['08:00','09:30','14:00','15:30'],labelIdx:1},
  {wochentag:3,offset:0,zeiten:['08:30','10:00','11:30'],labelIdx:2},
  {wochentag:4,offset:0,zeiten:['09:00','10:30','12:00','12:30'],labelIdx:3},
  {wochentag:5,offset:0,zeiten:['08:00','09:30','10:00','11:00'],labelIdx:4},
  {wochentag:1,offset:1,zeiten:['09:00','10:00','11:00'],labelIdx:5}
];
var gbBelegtSample = ['09:00','10:00','14:00']; // belegte Demo-Termine

function buildGbSlots(){
  // hier später Doctolib
  var container = document.getElementById('gb-slots-container');
  if(!container) return;
  container.innerHTML = '';
  gbSlotDaten.forEach(function(s){
    var d = gbNaechsterTag(s.wochentag, s.offset);
    var datum = gbFormatDatum(d);
    var div = document.createElement('div');
    div.className = 'gb-slot-woche';
    div.innerHTML = '<div class="gb-slot-woche-lbl">'+datum+'</div><div class="gb-slot-zeilen" id="sl-'+s.labelIdx+'"></div>';
    container.appendChild(div);
    var zeilen = div.querySelector('.gb-slot-zeilen');
    s.zeiten.forEach(function(z){
      var belegt = gbBelegtSample.indexOf(z) !== -1 && s.labelIdx < 2;
      var btn = document.createElement('button');
      btn.className = 'gb-slot' + (belegt ? ' belegt' : '');
      btn.textContent = z+' Uhr';
      btn.disabled = belegt;
      if(!belegt){
        btn.onclick = function(){
          document.querySelectorAll('.gb-slot').forEach(function(b){b.classList.remove('gewaehlt')});
          btn.classList.add('gewaehlt');
          gbSelectedSlot = datum + ' · ' + z + ' Uhr';
        };
      }
      zeilen.appendChild(btn);
    });
  });
}

function gbSelectRadio(el, gruppeId){
  document.querySelectorAll('#'+gruppeId+' .gb-radio').forEach(function(r){r.classList.remove('gewaehlt')});
  el.classList.add('gewaehlt');
}
function gbGetRadio(gruppeId){
  var sel = document.querySelector('#'+gruppeId+' .gb-radio.gewaehlt');
  return sel ? sel.dataset.val : null;
}

function gbUpdateStep(){
  var subFlow = gbCurrentSubFlow();
  var total = subFlow.length + 4; // Schritte insgesamt

  // erst alles ausblenden
  ['gb-s1','gb-s2','gb-s3','gb-s4','gb-s-kind-eltern','gb-s-lookup',
   'gb-s-kurzcheck','gb-s-heute-alter','gb-s-mood','gb-s1b'].forEach(function(id){
    var el = document.getElementById(id);
    if(el) el.style.display = 'none';
  });

  var stepLabel = document.getElementById('gb-step-lbl');
  var stepTitle = document.getElementById('gb-title');
  var currentIndex;

  if(gbSub){
    var panel = document.getElementById(gbSubPanelId[gbSub]);
    if(panel) panel.style.display = '';
    stepTitle.textContent = gbSubTitle[gbSub];
    currentIndex = 1 + gbSubIdx;
    if(gbSub==='anamnese') setTimeout(gbInitSignatur, 60);
  } else {
    var p = document.getElementById('gb-s'+gbStep);
    if(p) p.style.display = '';
    if(gbStep===2) buildGbSlots();
    stepTitle.textContent = (['Anliegen wählen','Termin wählen','Ihre Kontaktdaten','Bestätigung'][gbStep-1])||'';
    currentIndex = (gbStep===1) ? 0 : (subFlow.length + gbStep - 1);
  }
  stepLabel.textContent = 'Schritt '+(currentIndex+1)+' von '+total;

  // Punkte oben
  var dotsWrap = document.getElementById('gb-dots');
  if(dotsWrap){
    dotsWrap.innerHTML = '';
    for(var i=0;i<total;i++){
      var d = document.createElement('div');
      d.className = 'gb-dot' + (i<currentIndex ? ' done' : (i===currentIndex ? ' aktiv' : ''));
      dotsWrap.appendChild(d);
    }
  }

  // Fußleiste
  var back = document.getElementById('gb-back');
  var next = document.getElementById('gb-next');
  var foot = document.getElementById('gb-foot');
  back.style.visibility = (gbStep>1||gbSub) ? 'visible' : 'hidden';
  if(gbStep===4 && !gbSub){
    foot.style.display = 'none';
    gbBuildSummary();
  } else {
    foot.style.display = 'flex';
    next.disabled = false;
    next.textContent = (gbStep===3 && !gbSub) ? 'Termin anfragen ✓' : 'Weiter →';
  }
}

function gbNext(){
  if(gbStep===1 && !gbSub){
    if(!gbGetRadio('rc-typ')){ alert('Bitte Neu- oder Bestandspatient wählen.'); return; }
    if(!gbGetRadio('rc-anliegen')){ alert('Bitte Ihr Anliegen wählen.'); return; }
    var flow0 = gbCurrentSubFlow();
    gbSubIdx = 0; gbSub = flow0[0];
    gbUpdateStep();
    return;
  }
  if(gbSub){
    if(!gbValidateSub(gbSub)) return;
    if(gbSub==='lookup'){
      // Laden der Akte nur simuliert
      var spinner = document.getElementById('gb-lookup-spinner');
      var nextBtn = document.getElementById('gb-next');
      if(spinner) spinner.classList.add('aktiv');
      if(nextBtn) nextBtn.disabled = true;
      setTimeout(function(){
        if(spinner) spinner.classList.remove('aktiv');
        if(nextBtn) nextBtn.disabled = false;
        gbSubIdx++;
        gbSub = gbCurrentSubFlow()[gbSubIdx];
        gbUpdateStep();
      }, 700);
      return;
    }
    var flow = gbCurrentSubFlow();
    gbSubIdx++;
    if(gbSubIdx < flow.length){
      gbSub = flow[gbSubIdx];
      gbUpdateStep();
    } else {
      gbSub = null; gbSubIdx = -1; gbStep = 2; gbUpdateStep();
    }
    return;
  }
  if(gbStep===2 && !gbSelectedSlot){ alert('Bitte einen Termin wählen.'); return; }
  if(gbStep===3){
    var vn = document.getElementById('gb-vorname').value.trim();
    var nn = document.getElementById('gb-nachname').value.trim();
    var tel = document.getElementById('gb-tel').value.trim();
    var ds = document.getElementById('gb-dsgvo').checked;
    var hp = document.getElementById('hp_name').value;
    if(hp){ return; } // Honeypot
    if(!vn||!nn){ alert('Bitte Namen eingeben.'); return; }
    if(!tel){ alert('Bitte Telefonnummer eingeben.'); return; }
    if(!ds){ alert('Bitte Datenschutz bestätigen.'); return; }
    // hier später Buchung an Doctolib senden
  }
  gbStep = Math.min(gbStep+1,4);
  gbUpdateStep();
}

function gbBack(){
  if(gbSub){
    var flow = gbCurrentSubFlow();
    if(gbSubIdx>0){
      gbSubIdx--;
      gbSub = flow[gbSubIdx];
      gbUpdateStep();
    } else {
      gbSub = null; gbSubIdx = -1; gbStep = 1; gbUpdateStep();
    }
    return;
  }
  if(gbStep===2 && gbGetRadio('rc-typ')){
    var flow2 = gbCurrentSubFlow();
    gbSubIdx = flow2.length - 1;
    gbSub = flow2[gbSubIdx];
    gbUpdateStep();
    return;
  }
  gbStep = Math.max(gbStep-1,1);
  gbUpdateStep();
}

function gbAnamneseUeberspringen(){
  gbSub = null; gbSubIdx = -1; gbStep = 2; gbUpdateStep();
}

function gbBuildSummary(){
  var anliegen = {
    vorsorge:'Vorsorge (U1–U9)', impfung:'Impfung',
    krank:'Erkrankung / Akutfall', j1:'J1 Jugendcheck', sonstiges:'Sonstiges'
  };
  var typ = {bestand:'Bestandspatient', neu:'Neupatient'};
  var rows = [
    ['Patienttyp', typ[gbGetRadio('rc-typ')]||'—'],
    ['Anliegen', anliegen[gbGetRadio('rc-anliegen')]||'—'],
    ['Termin', gbSelectedSlot||'—'],
    ['Erziehungsber.', (document.getElementById('gb-vorname').value+' '+document.getElementById('gb-nachname').value).trim()||'—'],
    ['Kind', document.getElementById('gb-kind').value||'—'],
    ['Telefon', document.getElementById('gb-tel').value||'—'],
  ];
  var ha = document.getElementById('ha-heute');
  if(ha && ha.value.trim()){ rows.push(['Anlass heute', ha.value.trim()]); }
  var html = rows.map(function(r){
    return '<div class="gb-danke-box-row"><span>'+r[0]+'</span><span><strong>'+r[1]+'</strong></span></div>';
  }).join('');
  document.getElementById('gb-summary').innerHTML = html;
}

// Doctolib-Link hier eintragen. Leer = bisheriges Terminfenster der Seite
// Terminfenster ist nur ausgeblendet, nicht gelöscht (Absprache mit der Praxis steht noch aus)
var DOCTOLIB_LINK = 'https://www.doctolib.de/praxis/muenchen/fachaerztinnen-fuer-kinder-und-jugendmedizin';

function openTerminModalGB(vorauswahl){
  if(DOCTOLIB_LINK){ window.open(DOCTOLIB_LINK, '_blank', 'noopener'); return; }
  gbStep=1; gbSub=null; gbSubIdx=-1; gbSelectedSlot=null; gbAlterWert=null; gbMoodWert=null;
  document.querySelectorAll('.gb-radio').forEach(function(r){r.classList.remove('gewaehlt')});
  document.querySelectorAll('.gb-age-pill').forEach(function(r){r.classList.remove('gewaehlt')});
  document.querySelectorAll('.gb-mood-opt').forEach(function(r){r.classList.remove('gewaehlt')});
  ['gb-vorname','gb-nachname','gb-kind','gb-tel','gb-email','gb-kasse',
   'an-allergien','an-medis','an-anliegen',
   'ik-name','ik-geb','ik-kasse','ik-anschrift','ik-hauptvers',
   'ie-name1','ie-beruf1','ie-name2','ie-beruf2','ie-handy','ie-festnetz','ie-email','ie-weitere',
   'lk-nachname','lk-geb','lk-handy','ha-heute',
   'uk-tel','uk-email','uk-adresse'].forEach(function(id){
    var el=document.getElementById(id); if(el) el.value='';
  });
  ['an-asthma','an-diab','an-herz','an-epil','an-haut','an-keine','ie-erreichbar'].forEach(function(id){
    var el=document.getElementById(id); if(el) el.checked=false;
  });
  var uf=document.getElementById('gb-update-form'); if(uf) uf.classList.remove('offen');
  var ut=document.getElementById('gb-update-toggle');
  if(ut) ut.innerHTML = '&#9998; Etwas hat sich geändert &#8212; Angaben aktualisieren';
  var sp=document.getElementById('gb-lookup-spinner'); if(sp) sp.classList.remove('aktiv');
  var ds=document.getElementById('gb-dsgvo'); if(ds) ds.checked=false;
  var hp=document.getElementById('hp_name'); if(hp) hp.value='';
  // Unterschrift zurücksetzen
  if(gbSigCtx) gbSigCtx.clearRect(0,0,gbSigCanvas.width,gbSigCanvas.height);
  if(gbSigCanvas) gbSigCanvas._init=false; gbSigCtx=null;
  if(vorauswahl){
    var el=document.querySelector('#rc-typ .gb-radio[data-val="'+vorauswahl+'"]');
    if(el) gbSelectRadio(el,'rc-typ');
  }
  document.getElementById('gb-foot').style.display='flex';
  document.getElementById('gb-modal').classList.add('aktiv');
  document.body.classList.add('gb-modal-open');
  gbUpdateStep();
}

function gbClose(){
  gbDemoStop();
  document.getElementById('gb-modal').classList.remove('aktiv');
  document.body.classList.remove('gb-modal-open');
}
function gbCloseOnBackdrop(e){
  if(e.target===document.getElementById('gb-modal')) gbClose();
}
document.addEventListener('keydown',function(e){
  if(e.key==='Escape') gbClose();
});

// Demo
var gbDemoTimer = [];

function gbDemoStop(){
  gbDemoTimer.forEach(clearTimeout);
  gbDemoTimer = [];
  // Demo-Badge entfernen
  var badge = document.getElementById('gb-demo-badge');
  if(badge) badge.remove();
}

function gbDemoTick(fn, ms){
  gbDemoTimer.push(setTimeout(fn, ms));
}

function gbDemoSelect(gruppeId, val, delay){
  gbDemoTick(function(){
    var el = document.querySelector('#'+gruppeId+' .gb-radio[data-val="'+val+'"]');
    if(el){ gbSelectRadio(el, gruppeId); }
  }, delay);
}

function gbDemoFill(id, val, delay){
  gbDemoTick(function(){
    var el = document.getElementById(id);
    if(el){ el.value = val; }
  }, delay);
}

function gbDemoCheck(id, delay){
  gbDemoTick(function(){
    var el = document.getElementById(id);
    if(el) el.checked = true;
  }, delay);
}

function gbDemoWeiter(delay){
  gbDemoTick(function(){ gbNext(); }, delay);
}

function gbShowDemoBadge(){
  var old = document.getElementById('gb-demo-badge');
  if(old) old.remove();
  var b = document.createElement('div');
  b.id = 'gb-demo-badge';
  b.style.cssText = 'position:absolute;top:14px;left:50%;transform:translateX(-50%);'+
    'background:#b64a28;color:#fff;font-size:10px;font-weight:700;'+
    'letter-spacing:.1em;text-transform:uppercase;padding:3px 10px;border-radius:999px;'+
    'pointer-events:none;z-index:10';
  b.textContent = '● DEMO LÄUFT';
  var head = document.querySelector('.gb-head');
  if(head){ head.style.position='relative'; head.appendChild(b); }
}

function gbDemoPickAge(idx, delay){
  gbDemoTick(function(){
    var pill = document.querySelectorAll('#ha-alter-grid .gb-age-pill')[idx];
    if(pill) gbPickAge(pill);
  }, delay);
}
function gbDemoPickMood(idx, delay){
  gbDemoTick(function(){
    var opt = document.querySelectorAll('#mood-grid .gb-mood-opt')[idx];
    if(opt) gbPickMood(opt);
  }, delay);
}

function gbDemoBestand(){
  gbDemoStop();
  openTerminModalGB();
  gbShowDemoBadge();
  var t = 0;
  // Schritt 1: Patienttyp + Anliegen wählen
  t+=700;  gbDemoSelect('rc-typ','bestand',t);
  t+=700;  gbDemoSelect('rc-anliegen','vorsorge',t);
  t+=1000; gbDemoWeiter(t);
  // Akte finden
  t+=600;  gbDemoFill('lk-nachname','Bergmann',t);
  t+=400;  gbDemoFill('lk-geb','2018-07-22',t);
  t+=400;  gbDemoFill('lk-handy','+49 89 4567890',t);
  t+=800;  gbDemoWeiter(t); // zeigt kurz den Ladehinweis
  t+=1300; // Puffer, damit das Kurzcheck-Panel schon sichtbar ist
  // Kurz bestätigen (keine Eingabe nötig)
  t+=800;  gbDemoWeiter(t);
  // Heute am wichtigsten + Alter
  t+=600;  gbDemoFill('ha-heute','Kontrolle nach Mittelohrentzündung',t);
  t+=500;  gbDemoPickAge(1,t);
  t+=900;  gbDemoWeiter(t);
  // Wie geht's dir gerade (freiwillig)
  t+=600;  gbDemoPickMood(0,t);
  t+=800;  gbDemoWeiter(t);
  // Termin-Slot wählen
  t+=1200; gbDemoTick(function(){
    var slots = document.querySelectorAll('.gb-slot:not(.belegt)');
    if(slots[2]){ slots[2].click(); }
  }, t);
  t+=1000; gbDemoWeiter(t);
  // Kontaktdaten
  t+=600;  gbDemoFill('gb-vorname','Maria',t);
  t+=400;  gbDemoFill('gb-nachname','Bergmann',t);
  t+=400;  gbDemoFill('gb-kind','Lena Bergmann',t);
  t+=400;  gbDemoFill('gb-tel','+49 89 4567890',t);
  t+=400;  gbDemoFill('gb-email','m.bergmann@email.de',t);
  t+=400;  gbDemoFill('gb-kasse','TK',t);
  t+=500;  gbDemoCheck('gb-dsgvo',t);
  t+=800;  gbDemoWeiter(t);
  // Danke-Schritt: Demo-Badge nach 3s entfernen
  t+=3000; gbDemoTick(gbDemoStop, t);
}

function gbDemoNeu(){
  gbDemoStop();
  openTerminModalGB();
  gbShowDemoBadge();
  var t = 0;
  // Schritt 1
  t+=700;  gbDemoSelect('rc-typ','neu',t);
  t+=700;  gbDemoSelect('rc-anliegen','impfung',t);
  t+=1000; gbDemoWeiter(t);
  // Kind
  t+=600;  gbDemoFill('ik-name','Jonas Müller',t);
  t+=400;  gbDemoFill('ik-geb','2019-03-15',t);
  t+=400;  gbDemoFill('ik-kasse','AOK Bayern',t);
  t+=400;  gbDemoFill('ik-anschrift','Musterstr. 12, 81675 München',t);
  t+=400;  gbDemoFill('ik-hauptvers','Mutter',t);
  // Eltern
  t+=500;  gbDemoFill('ie-name1','Sabine Müller',t);
  t+=400;  gbDemoFill('ie-beruf1','Lehrerin',t);
  t+=400;  gbDemoFill('ie-handy','+49 89 1234567',t);
  t+=400;  gbDemoCheck('ie-erreichbar',t);
  t+=400;  gbDemoFill('ie-email','s.mueller@email.de',t);
  t+=900;  gbDemoWeiter(t);
  // Heute am wichtigsten + Alter
  t+=600;  gbDemoFill('ha-heute','Erste Vorsorge, Impfpass prüfen',t);
  t+=500;  gbDemoPickAge(2,t);
  t+=900;  gbDemoWeiter(t);
  // Wie geht's dir gerade (freiwillig)
  t+=600;  gbDemoPickMood(1,t);
  t+=800;  gbDemoWeiter(t);
  // Anamnesebogen (bestehend): Allergien, Vorerkrankungen, Unterschrift
  t+=700;  gbDemoFill('an-allergien','Hausstaub (leicht)',t);
  t+=500;  gbDemoCheck('an-keine',t);
  t+=500;  gbDemoFill('an-medis','keine',t);
  t+=500;  gbDemoFill('an-anliegen','Erste Vorsorge, Impfpass prüfen',t);
  t+=700;  gbDemoSignatur(t);
  t+=900;  gbDemoWeiter(t);
  // Termin-Slot wählen
  t+=1200; gbDemoTick(function(){
    var slots = document.querySelectorAll('.gb-slot:not(.belegt)');
    if(slots[1]){ slots[1].click(); }
  }, t);
  t+=1000; gbDemoWeiter(t);
  // Kontaktdaten
  t+=600;  gbDemoFill('gb-vorname','Klaus',t);
  t+=400;  gbDemoFill('gb-nachname','Müller',t);
  t+=400;  gbDemoFill('gb-kind','Jonas Müller',t);
  t+=400;  gbDemoFill('gb-tel','+49 89 1234567',t);
  t+=400;  gbDemoFill('gb-email','k.mueller@email.de',t);
  t+=400;  gbDemoFill('gb-kasse','AOK Bayern',t);
  t+=500;  gbDemoCheck('gb-dsgvo',t);
  t+=800;  gbDemoWeiter(t);
  // Ende
  t+=3000; gbDemoTick(gbDemoStop, t);
}

// "Termin finden" Buttons im Hero etc. verbinden
document.addEventListener('DOMContentLoaded',function(){
  // Demo-Leiste nur sichtbar, solange kein Flag gesetzt ist
  // Alle externen Doctolib-Links in der Nav/Hero durch Modal ersetzen
  // Mit Doctolib-Link: Demo-Leiste weg, und kein zweiter Klick-Handler (sonst gehen zwei Tabs auf)
  if(DOCTOLIB_LINK){
    var demo = document.getElementById('gb-demo-bar');
    if(demo) demo.style.display = 'none';
    return;
  }
  document.querySelectorAll('a[href*="doctolib"]').forEach(function(a){
    // nur wenn es ein primärer CTA-Button ist
    if(a.classList.contains('btn-primaer')||a.classList.contains('btn-termin')){
      a.addEventListener('click',function(e){
        e.preventDefault();
        openTerminModalGB();
      });
    }
  });
});

// Tablet Hochformat: Sidebar-Buttons erst nach dem Scrollen zeigen
(function() {
  var mq = window.matchMedia('(min-width:768px) and (max-width:1024px) and (orientation:portrait)');
  function initScroll() {
    if (!mq.matches) return;
    var hero = document.querySelector('.hero.hero-start');
    var btns = document.querySelector('.hero-tab-btns');
    if (!hero || !btns) return;
    function checkHero() {
      var rect = hero.getBoundingClientRect();
      if (rect.bottom < 0) {
        btns.classList.add('gb-tabs-visible');
      } else {
        btns.classList.remove('gb-tabs-visible');
      }
    }
    checkHero();
    window.addEventListener('scroll', checkHero, { passive: true });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initScroll);
  } else {
    initScroll();
  }
  mq.addEventListener('change', function() {
    var btns = document.querySelector('.hero-tab-btns');
    if (btns) btns.classList.remove('gb-tabs-visible');
    initScroll();
  });
})();
