const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const clamp = (v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Vidéos autorisées dans les lecteurs : fichiers copiés sur le site, ou films hébergés sur media.nolanarc.com (Cloudflare R2).
// Films hébergés (media.nolanarc.com) : l'extrait d'une tuile (Work, accueil) joue en muet, en boucle, seulement quand
// il est à l'écran. Rien ne se charge avant (src posé au premier affichage) ; rien si animations réduites ou économie de données.
const pausedLoops=new Set();
const startLoops=()=>{
  const loops=$$('[data-cat-loop]');
  if(!loops.length||reduced||navigator.connection?.saveData||!('IntersectionObserver' in window)) return;
  const seen=new IntersectionObserver(entries=>entries.forEach(({target:v,isIntersecting})=>{
    if(!isIntersecting){ v.pause(); return; }
    if(!v.src&&SITE_VIDEO.test(v.dataset.src||'')) v.src=v.dataset.src;
    if(!pausedLoops.has(v)) v.play()?.then(()=>v.parentElement.classList.add('is-looping')).catch(()=>{});
  }),{threshold:.35});
  loops.forEach(v=>seen.observe(v));
};
const SITE_VIDEO=/^(?:\/assets\/video\/(?:site\/)?[a-z0-9-]+|https:\/\/media\.nolanarc\.com\/[A-Za-z0-9][A-Za-z0-9._-]{0,120})\.(mp4|mov|webm)$/i;
const showcaseState=new WeakMap();

// Logo Preloader: minimal branded entrance on Home only.
// The component follows the public Framer behaviour: entrance → optional hold → fade-out,
// with hard fail-safes so it can never trap navigation.
const preloader=$('[data-brand-preloader]');
if(preloader){
  const navEntry=performance.getEntriesByType?.('navigation')?.[0];
  const internalRef=document.referrer && (()=>{try{return new URL(document.referrer).origin===location.origin}catch{return false}})();
  const skip=internalRef || navEntry?.type==='back_forward' || reduced;
  const hold=Math.max(0,Number(preloader.dataset.preloaderHold||240));
  let removed=false;
  const leave=()=>{
    if(removed) return;
    preloader.classList.add('is-leaving');
    preloader.style.pointerEvents='none';
    setTimeout(()=>{if(document.contains(preloader)) preloader.remove();removed=true;},540);
  };
  if(skip) requestAnimationFrame(leave);
  else setTimeout(leave,620+hold);
  setTimeout(leave,1320);
  addEventListener('pageshow',e=>{if(e.persisted) leave();},{once:true});
}

// Nolan Arc custom cursor: a rounded orange square that becomes transparent on interaction.
const customCursor=$('[data-custom-cursor]');
if(customCursor && matchMedia('(hover:hover) and (pointer:fine)').matches && !reduced){
  document.documentElement.classList.add('has-custom-cursor');
  let cx=-100,cy=-100,tx=-100,ty=-100,raf=0;
  const render=()=>{
    if(document.hidden){raf=0;return;}
    const dx=tx-cx,dy=ty-cy;cx+=dx*.34;cy+=dy*.34;
    customCursor.style.transform=`translate3d(${cx-11}px,${cy-11}px,0)`;
    if(Math.abs(dx)+Math.abs(dy)>.12) raf=requestAnimationFrame(render); else {cx=tx;cy=ty;raf=0;}
  };
  const wake=()=>{if(!raf&&!document.hidden)raf=requestAnimationFrame(render)};
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0;}else wake();});
  addEventListener('pointermove',e=>{tx=e.clientX;ty=e.clientY;customCursor.style.opacity='1';wake();},{passive:true});
  addEventListener('pointerdown',()=>customCursor.classList.add('is-pressed'),{passive:true});
  addEventListener('pointerup',()=>customCursor.classList.remove('is-pressed'),{passive:true});
  document.addEventListener('pointerover',e=>{customCursor.classList.toggle('is-interactive',Boolean(e.target.closest('a,button,input,textarea,select,summary,[role="button"],[data-video-slide-show],[data-stacked-flow]')));});
  document.addEventListener('mouseleave',()=>{customCursor.style.opacity='0';});
  addEventListener('pagehide',()=>cancelAnimationFrame(raf),{once:true});
}

// Route prefetch: contact/work/services/about are warmed before the click without delaying first paint.
const prefetched=new Set();
const prefetchRoute=href=>{
  try{const url=new URL(href,location.href);if(url.origin!==location.origin||prefetched.has(url.pathname)||url.pathname===location.pathname)return;prefetched.add(url.pathname);const link=document.createElement('link');link.rel='prefetch';link.as='document';link.href=url.pathname+url.search;document.head.append(link);}catch{}
};
document.addEventListener('pointerover',e=>{const a=e.target.closest('a[href^="/"]');if(a)prefetchRoute(a.getAttribute('href'));},{passive:true});
document.addEventListener('focusin',e=>{const a=e.target.closest?.('a[href^="/"]');if(a)prefetchRoute(a.getAttribute('href'));});
if('requestIdleCallback' in window){
  const likely=location.pathname==='/'?['/work/','/contact/']:location.pathname.startsWith('/work')||location.pathname.startsWith('/projet')?['/services/','/contact/']:location.pathname.startsWith('/services')?['/work/','/contact/']:['/work/','/contact/'];
  requestIdleCallback(()=>likely.forEach(prefetchRoute),{timeout:1800});
}

// Images de fond différées : chargées à l'approche de l'écran (environ un écran d'avance), pas au chargement de la page.
{
  const lazy=$$('[data-lazy-bg]');
  if(lazy.length){
    // Posée en style direct : passe devant les fonds décoratifs des cartes (dossiers 2 et 3, vidéos 2 à 4).
    const show=el=>{ el.classList.add('is-bg'); el.style.backgroundImage='var(--bg)'; };
    if('IntersectionObserver' in window){
      const io=new IntersectionObserver(entries=>entries.forEach(e=>{ if(e.isIntersecting){ show(e.target); io.unobserve(e.target); } }),{rootMargin:'900px 900px'});
      lazy.forEach(el=>io.observe(el));
    } else lazy.forEach(show);
  }
}

// Dossiers « Trois dimensions » : hauteur exacte du texte de chaque feuille, pour qu'au survol elle descende sans rien masquer.
{
  const fronts=$$('.folder__front');
  if(fronts.length){
    const measure=()=>fronts.forEach(front=>{
      const cs=getComputedStyle(front);
      let h=parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom);
      [...front.children].forEach(c=>{ const k=getComputedStyle(c); if(k.position==='absolute') return; h+=c.offsetHeight+(c.classList.contains('folder__foot')?0:(parseFloat(k.marginTop)||0)+(parseFloat(k.marginBottom)||0)); });
      front.closest('.folder')?.style.setProperty('--sheet-h',`${Math.ceil(h+20)}px`);
    });
    measure(); addEventListener('resize',measure,{passive:true}); document.fonts?.ready.then(measure);
  }
}

// Scroll progress + scene choreography. Native scroll remains the source of truth.
const header = $('[data-header]');
const scenes = $$('.scroll-scene');
let ticking = false;
function updateScroll(){
  const y = window.scrollY;
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  document.documentElement.style.setProperty('--scroll-progress', y/max);
  scenes.forEach(scene=>{
    const rect = scene.getBoundingClientRect();
    const travel = Math.max(1, scene.offsetHeight - innerHeight);
    const p = clamp(-rect.top / travel);
    scene.style.setProperty('--p', p.toFixed(4));
    if(scene.dataset.scene === 'journey'){
      const idx=Math.min(2,Math.floor(p*3));
      const phase=Math.min(2.999,p*3);
      const local=phase-idx;
      scene.dataset.journeyStep=String(idx);
      scene.style.setProperty('--journey-shift',((p-.5)*11).toFixed(3));
      scene.style.setProperty('--journey-y',(Math.sin(p*Math.PI*2)*1.8).toFixed(3));
      scene.style.setProperty('--journey-rot',`${((p-.5)*5.5).toFixed(2)}deg`);
      scene.style.setProperty('--journey-ring',`${(p*220).toFixed(1)}deg`);
      scene.style.setProperty('--journey-energy',(0.35+Math.sin(local*Math.PI)*.65).toFixed(3));
      $$('[data-journey-step]', scene).forEach((el,i)=>el.classList.toggle('is-active',i===idx));
      const count = $('[data-journey-count]', scene);
      if(count) count.textContent = `0${idx+1} / 03`;
      const showcase = $('[data-glass-showcase]', scene);
      if(showcase){ setShowcaseProgress(showcase,p); setShowcaseStep(showcase, idx); }
    }
  });
  header?.classList.toggle('is-scrolled', y > 80);
  ticking=false;
}
addEventListener('scroll',()=>{if(!ticking){requestAnimationFrame(updateScroll);ticking=true;}},{passive:true});
addEventListener('resize',updateScroll,{passive:true});
updateScroll();

// Pointer depth on the hero, deliberately subtle and desktop-only.
if(!reduced && matchMedia('(pointer:fine)').matches){
  const hero = $('.home-hero__sticky');
  if(hero){
    hero.addEventListener('pointermove',e=>{
      const r=hero.getBoundingClientRect();
      hero.style.setProperty('--mx',((e.clientX-r.left)/r.width-.5).toFixed(3));
      hero.style.setProperty('--my',((e.clientY-r.top)/r.height-.5).toFixed(3));
    });
    hero.addEventListener('pointerleave',()=>{hero.style.setProperty('--mx',0);hero.style.setProperty('--my',0);});
  }
}

// Navigation remains available throughout the experience.
header?.classList.toggle('is-scrolled', scrollY > 80);

// Navigation flottante : barre large en haut de page, pastille centrée dès qu'on défile.
// On lit la disposition « ouverte », puis la disposition « pastille » (un changement de classe
// jamais affiché), et on transmet l'écart au CSS, qui anime. Adapté du composant gratuit
// « Floating Navbar » d'Annnimate, réécrit sans dépendance.
if(header?.hasAttribute('data-fnb')){
  const bg=$('[data-fnb-bg]',header), items=$$('[data-fnb-item]',header), tail=$('.fnb-tail',header);
  const DOCK_AT=80, RELEASE_AT=56, OFFSET=12, PAD=6, INSET=20;
  let docked=false, lastWidth=0, resizeTimer=0;
  const px=v=>`${v.toFixed(1)}px`;
  const settle=()=>{void header.offsetWidth;header.classList.remove('fnb-instant');};
  const measure=()=>{
    header.classList.add('fnb-instant','is-measuring');
    const width=header.getBoundingClientRect().width, barH=header.offsetHeight, bgH=bg.offsetHeight;
    const tops=items.map(el=>el.getBoundingClientRect().left);
    const tailWidth=tail?tail.getBoundingClientRect().width:0;
    header.classList.add('is-measuring-dock');
    const docks=items.map(el=>el.getClientRects().length?el.getBoundingClientRect():null);
    const live=docks.filter(Boolean);
    header.classList.remove('is-measuring','is-measuring-dock');
    if(live.length){
      const rowLeft=live[0].left, rowRight=live[live.length-1].right;
      const pillH=live[live.length-1].height+PAD*2, pillW=rowRight-rowLeft+INSET+PAD, pillX=(width-pillW)/2;
      const shift=pillX+INSET-rowLeft;
      items.forEach((el,i)=>el.style.setProperty('--dx',docks[i]?px(docks[i].left+shift-tops[i]):'0px'));
      const vars={ct:OFFSET,cx:pillX,cb:Math.max(0,bgH-OFFSET-pillH),cr:pillH/2,ph:pillH,dy:OFFSET+pillH/2-barH/2,t1:tailWidth};
      for(const k in vars) header.style.setProperty(`--fnb-${k}`,px(vars[k]));
    }
    lastWidth=width;
    settle();
  };
  const setDocked=(value,instant)=>{
    if(value===docked) return;
    docked=value;
    if(instant) header.classList.add('fnb-instant');
    header.classList.toggle('is-docked',docked);
    if(instant) settle();
  };
  // Deux seuils : la pastille ne clignote pas quand on s'arrête pile sur la limite.
  const syncDock=instant=>{
    if(!docked&&scrollY>=DOCK_AT) setDocked(true,instant);
    else if(docked&&scrollY<RELEASE_AT) setDocked(false,instant);
  };
  measure();
  syncDock(true);
  addEventListener('scroll',()=>syncDock(false),{passive:true});
  addEventListener('resize',()=>{
    clearTimeout(resizeTimer);
    // Un simple changement de hauteur (barre d'adresse mobile) ne modifie pas la géométrie.
    resizeTimer=setTimeout(()=>{if(header.getBoundingClientRect().width!==lastWidth) measure();},150);
  },{passive:true});
  document.fonts?.ready.then(measure);
  // Le navigateur peut restaurer une position défilée après l'initialisation.
  addEventListener('load',()=>{measure();syncDock(true);},{once:true});
}

// Accessible mobile menu: Escape, focus containment and focus restoration.
const menuButton=$('[data-menu-button]');
const mobileMenu=$('[data-mobile-menu]');
if(menuButton && mobileMenu){
  let returnFocus=null;
  const focusable=()=>$$('a,button,[tabindex]:not([tabindex="-1"])',mobileMenu).filter(el=>!el.hidden);
  const menuLabel=$('[data-menu-label]',menuButton);
  const closeMenu=()=>{
    menuButton.setAttribute('aria-expanded','false');
    mobileMenu.hidden=true;
    document.body.classList.remove('menu-open');
    if(menuLabel) menuLabel.textContent='Menu';
    returnFocus?.focus?.();
  };
  const openMenu=()=>{
    returnFocus=document.activeElement;
    menuButton.setAttribute('aria-expanded','true');
    mobileMenu.hidden=false;
    document.body.classList.add('menu-open');
    if(menuLabel) menuLabel.textContent='Fermer';
    requestAnimationFrame(()=>focusable()[0]?.focus());
  };
  menuButton.addEventListener('click',()=>menuButton.getAttribute('aria-expanded')==='true'?closeMenu():openMenu());
  $$('a',mobileMenu).forEach(a=>a.addEventListener('click',closeMenu));
  document.addEventListener('keydown',e=>{
    if(mobileMenu.hidden) return;
    if(e.key==='Escape'){e.preventDefault();closeMenu();return;}
    if(e.key==='Tab'){
      const list=focusable(); if(!list.length) return;
      const first=list[0], last=list.at(-1);
      if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}
    }
  });
}


// Copie dans le presse-papiers, avec repli pour les navigateurs sans API Clipboard.
const copyText=async text=>{
  try{ await navigator.clipboard.writeText(text); return true; }
  catch{
    try{ const t=document.createElement('textarea'); t.value=text; t.setAttribute('readonly',''); t.className='honeypot'; document.body.append(t); t.select(); const ok=document.execCommand('copy'); t.remove(); return ok; }
    catch{ return false; }
  }
};

// Confirmation d'envoi : dialogue modal, focus piégé, Échap ferme, focus rendu à l'élément d'origine.
const contactDialog=$('[data-contact-dialog]');
const dialogApi=(()=>{
  if(!contactDialog) return null;
  const card=$('[role="dialog"]',contactDialog); let back=null, hideTimer=0;
  const focusables=()=>$$('a[href],button:not([disabled])',card);
  const close=()=>{
    if(contactDialog.hidden) return;
    contactDialog.classList.remove('is-open'); document.body.classList.remove('cx-dialog-open');
    clearTimeout(hideTimer); hideTimer=setTimeout(()=>{contactDialog.hidden=true;},reduced?0:320);
    (back&&document.contains(back)?back:document.body).focus?.();
  };
  const open=returnTo=>{
    clearTimeout(hideTimer); back=returnTo||document.activeElement; contactDialog.hidden=false;
    document.body.classList.add('cx-dialog-open');
    requestAnimationFrame(()=>{contactDialog.classList.add('is-open'); (focusables().find(el=>el.matches('.cx-dialog__actions a'))||card).focus();});
  };
  $$('[data-dialog-close]',contactDialog).forEach(el=>el.addEventListener('click',close));
  document.addEventListener('keydown',e=>{
    if(contactDialog.hidden) return;
    if(e.key==='Escape'){e.preventDefault();close();return;}
    if(e.key==='Tab'){
      const list=focusables(); if(!list.length) return;
      const first=list[0], last=list.at(-1);
      if(!card.contains(document.activeElement)){e.preventDefault();first.focus();return;}
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    }
  });
  return {open,close};
})();

// Moyens de contact directs : l'email est copié pendant que la messagerie s'ouvre ; Instagram ne permet pas
// de préremplir un message privé, donc la phrase d'ouverture est copiée pour être collée dans la conversation.
const channelStatus=$('[data-channel-status]');
const flagChannel=(link,text)=>{
  const note=$('[data-channel-note]',link);
  if(note){ note.dataset.original??=note.textContent; note.textContent=text; }
  link.classList.add('is-copied'); if(channelStatus) channelStatus.textContent=text;
  clearTimeout(link.copyTimer); link.copyTimer=setTimeout(()=>{link.classList.remove('is-copied'); if(note) note.textContent=note.dataset.original;},4200);
};
$$('[data-copy-email]').forEach(link=>link.addEventListener('click',async()=>{
  const ok=await copyText(link.dataset.copyEmail);
  flagChannel(link,ok?'Adresse copiée':'Votre messagerie s’ouvre');
}));
$$('[data-copy-ig]').forEach(link=>link.addEventListener('click',async()=>{
  const ok=await copyText(link.dataset.copyIg);
  flagChannel(link,ok?'Message copié, collez-le dans la conversation':'Écrivez-moi en message privé');
}));

// Contact intent adapts only from the URL or an explicit click on the current page.
const form=$('[data-contact-form]');
if(form){
  // Longueurs maximales : un message reste lisible, un robot ne peut pas envoyer un roman (vérifié aussi à l'envoi).
  const LIMITS={message:5000,email:254};
  $$('input:not([type="hidden"]),textarea',form).forEach(f=>{ if(f.maxLength<0) f.maxLength=LIMITS[f.name]||200; });
  const buttons=$$('[data-form-intent]',form);
  const input=$('[data-intent-input]',form);
  const message=form.querySelector('textarea[name="message"]');
  const hint=$('[data-message-hint]',form);
  const params=new URLSearchParams(location.search);
  const initialIntent=params.get('intent') || 'other';
  const map={brand:'Marque',moment:'Mariage / moment',story:'Film / récit',other:'Autre'};
  // Sur la page Contact, le champ message s'adapte à l'intention choisie.
  const prompts={
    moment:['La date, le lieu et ce que vous voulez garder de ce moment.','Une date, même approximative, m’aide à vérifier ma disponibilité.'],
    brand:['Votre marque, ce qui bloque aujourd’hui et ce que vous attendez de moi.','Un lien vers votre compte ou votre site suffit pour commencer.'],
    story:['L’idée du film, à quoi il doit servir et la date si elle existe.','Chaque film commence par une consultation : quelques lignes suffisent.'],
    other:['L’idée, la date si elle existe, le lieu et ce que vous attendez de moi.','Quelques lignes suffisent. On précise le reste ensemble.'],
  };
  const setIntent=(key='other')=>{
    const safe=map[key]?key:'other';
    if(input) input.value=map[safe];
    buttons.forEach(b=>{
      const active=b.dataset.formIntent===safe;
      b.classList.toggle('is-active',active);
      b.setAttribute('aria-pressed',String(active));
    });
    if(hint&&message){ message.placeholder=prompts[safe][0]; hint.textContent=prompts[safe][1]; }
  };
  if(input||buttons.length){setIntent(initialIntent);buttons.forEach(b=>b.addEventListener('click',()=>setIntent(b.dataset.formIntent)));}
  // Arrivée depuis une carte « Tarifs » : l'offre choisie est notée et le message commence déjà.
  try{
    const offers=JSON.parse(form.dataset.offers||'{}'), offer=offers[params.get('offre')];
    const offerInput=$('[data-offer-input]',form), chip=$('[data-offer-chip]',form);
    if(offer){
      if(offerInput) offerInput.value=offer.title;
      if(message&&!message.value.trim()){message.value=offer.message;}
      const subject=form.querySelector('input[name="_subject"]'); if(subject) subject.value=`Nouveau projet : ${offer.title} | nolanarc.com`;
      if(chip){ chip.textContent=`Offre choisie : ${offer.title}${offer.price?` · ${offer.price}`:''}`; chip.hidden=false; form.classList.add('has-offer'); }
      // « Changer » (téléphone) : l'offre est retirée, les quatre cartes reviennent ; un message personnalisé est gardé.
      const change=$('[data-offer-change]',form);
      if(change){ change.hidden=false; change.addEventListener('click',()=>{
        form.classList.remove('has-offer'); change.hidden=true; if(chip) chip.hidden=true; if(offerInput) offerInput.value='';
        if(subject) subject.value='Nouveau projet | nolanarc.com';
        if(message&&message.value===offer.message) message.value='';
        buttons.find(b=>b.getAttribute('aria-pressed')==='true')?.focus();
      }); }
      message?.addEventListener('focus',()=>{const end=message.value.length;message.setSelectionRange(end,end);},{once:true});
    }
  }catch{}

  // Champs invalides signalés aux technologies d'assistance, puis libérés dès la correction.
  $$('input[required],textarea[required]',form).forEach(field=>{
    field.addEventListener('invalid',()=>field.setAttribute('aria-invalid','true'));
    field.addEventListener('input',()=>{ if(field.checkValidity()) field.removeAttribute('aria-invalid'); });
  });

  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const submit=$('[data-submit]',form); const status=$('[data-form-status]',form);
    if(!form.reportValidity()) return;
    // Champ piège rempli : c'est un robot. Rien n'est envoyé (FormSubmit le filtre aussi de son côté).
    if(form.querySelector('[name="_honey"]')?.value) return;
    // Anti-rafale : un envoi toutes les 30 secondes au plus depuis cette page.
    const nowTs=Date.now(); if(form.lastSent&&nowTs-form.lastSent<30000){ if(status) status.textContent='Message déjà envoyé. Patientez quelques secondes avant d’en renvoyer un.'; return; }
    submit.disabled=true; submit.dataset.original=submit.innerHTML; submit.textContent='Envoi…'; status.textContent=''; status.classList.remove('is-error');
    // Texte seul, sans caractères de contrôle, longueur bornée.
    const payload=Object.fromEntries([...new FormData(form).entries()].filter(([,v])=>typeof v==='string').map(([k,v])=>[k,v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim().slice(0,k==='message'?5000:500)]));
    try{
      const res=await fetch(form.action,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(payload)});
      const data=await res.json().catch(()=>({success:res.ok}));
      if(!res.ok || data.success===false) throw new Error('submit');
      form.lastSent=Date.now(); form.reset(); if(input||buttons.length) setIntent(initialIntent);
      $$('[aria-invalid]',form).forEach(f=>f.removeAttribute('aria-invalid'));
      if(dialogApi){ status.textContent='Message envoyé.'; dialogApi.open(submit); }
      else status.textContent='Message envoyé. Je reviens vers vous sous 48 h ouvrées.';
    }catch{
      // Le message n'est pas perdu : il est repris dans un email prêt à partir.
      const to=new URL(form.action).pathname.split('/').pop();
      const body=String(payload.message||'').slice(0,1500);
      const href=`mailto:${to}?subject=${encodeURIComponent('Un projet | nolanarc.com')}&body=${encodeURIComponent(body)}`;
      status.classList.add('is-error');
      status.innerHTML=`<p role="alert"><strong>L’envoi n’a pas abouti.</strong> Votre message est toujours là. Vous pouvez réessayer, ou me l’envoyer par email : <a href="${href}">${to}</a>.</p>`;
    }finally{
      submit.disabled=false; submit.innerHTML=submit.dataset.original || 'Envoyer ↗';
    }
  });
}

// About portrait: never substitute a stock face for Nolan. If the real asset is absent, show the designed fallback instead.
$$('[data-nolan-portrait]').forEach(img=>{
  const frame=img.closest('figure') || img.parentElement;
  const missing=()=>frame?.classList.add('is-missing');
  img.addEventListener('error',missing,{once:true});
  if(img.complete && img.naturalWidth===0) missing();
});


// Brand logo fallbacks: preserve clean cards even when a remote brand asset is unavailable.
$$('.v16-logo-media img').forEach(img=>{
  const fallback=img.nextElementSibling;
  const fail=()=>{img.hidden=true;fallback?.classList.add('is-visible');};
  img.addEventListener('error',fail,{once:true});
  if(img.complete&&img.naturalWidth===0) fail();
});

// Audience measurement: Cloudflare Web Analytics (cookieless). Skipped on opt-out, Do Not Track or Global Privacy Control.
const optOutKey='nolanarc_audience_optout';
const audienceOptedOut=()=>{
  if(document.cookie.split('; ').some(v=>v===`${optOutKey}=1`)) return true;
  return navigator.doNotTrack==='1'||window.doNotTrack==='1'||navigator.globalPrivacyControl===true;
};
const audienceToken=document.querySelector('meta[name="nolanarc-audience-token"]')?.content;
if(audienceToken && !audienceOptedOut() && !location.pathname.startsWith('/admin')){
  const beacon=document.createElement('script');
  beacon.defer=true;
  beacon.src='https://static.cloudflareinsights.com/beacon.min.js';
  beacon.dataset.cfBeacon=JSON.stringify({token:audienceToken});
  document.head.append(beacon);
}
$$('[data-audience-optout]').forEach(button=>{
  const label=()=>{
    const off=audienceOptedOut();
    button.textContent=off?'Réactiver la mesure de ma visite':'Ne pas compter ma visite';
    button.setAttribute('aria-pressed',String(off));
  };
  label();
  button.addEventListener('click',()=>{
    const secure=location.protocol==='https:'?'; Secure':'';
    document.cookie=`${optOutKey}=${document.cookie.includes(`${optOutKey}=1`)?'0':'1'}; Max-Age=31536000; Path=/; SameSite=Lax${secure}`;
    label();
  });
});

// Bannière hébergée sur le site (envoyée depuis l'admin) : la vidéo du format de l'écran (16:9 ordinateur,
// 9:16 téléphone) démarre seule, muette ; l'affiche reste dessous jusqu'à la première image. En pause hors écran ou
// onglet caché. Mouvement réduit : aucune vidéo chargée, l'affiche reste.
$$('[data-hero-file]').forEach(video=>{
  if(reduced){video.removeAttribute('autoplay');return;}
  const media=video.closest('.v16-hero__media'), narrow=matchMedia('(max-width: 760px)');
  // Téléphone : la vidéo verticale, sinon l'horizontale ; ordinateur : l'horizontale seulement.
  const pick=()=>narrow.matches ? (video.dataset.srcNarrow||video.dataset.srcWide||'') : (video.dataset.srcWide||'');
  let visible=true, current='';
  const sync=()=>{ if(!current) return; if(visible&&!document.hidden) video.play().catch(()=>{}); else video.pause(); };
  const load=()=>{
    const src=pick();
    if(!src||!SITE_VIDEO.test(src)||src===current){ if(!src){ video.removeAttribute('src'); current=''; media?.classList.remove('is-video-ready'); } return; }
    media?.classList.remove('is-video-ready'); current=src;
    const poster=$('.v16-hero__poster',media)?.currentSrc; if(poster) video.poster=poster; // même image que l'affiche : rien ne clignote
    video.src=src; video.load(); sync();
  };
  video.addEventListener('playing',()=>media?.classList.add('is-video-ready'));
  if('IntersectionObserver' in window) new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();}).observe(media||video);
  document.addEventListener('visibilitychange',sync);
  narrow.addEventListener?.('change',load);
  // La vidéo attend la fin du chargement de la page puis un moment calme (au plus 2 s) : l'affiche, prioritaire,
  // s'affiche d'abord et la vidéo ne lui dispute pas la bande passante.
  const later=()=>'requestIdleCallback' in window ? requestIdleCallback(()=>setTimeout(load,600),{timeout:2000}) : setTimeout(load,1200);
  if(document.readyState==='complete') later(); else addEventListener('load',later,{once:true});
});

// Hero video facade: cinematic when authorised, zero YouTube request before consent.
const heroVideo=$('[data-hero-video]');
const consentBox=$('[data-cookie-consent]');
const consentCookie='nolanarc_external_video';
const readConsent=()=>document.cookie.split('; ').find(v=>v.startsWith(`${consentCookie}=`))?.split('=')[1]||'';
const writeConsent=value=>{const secure=location.protocol==='https:'?'; Secure':'';document.cookie=`${consentCookie}=${value}; Max-Age=15552000; Path=/; SameSite=Lax${secure}`;};
const showConsent=()=>{if(consentBox){consentBox.hidden=false;requestAnimationFrame(()=>consentBox.classList.add('is-visible'));}};
const hideConsent=()=>{if(consentBox){consentBox.classList.remove('is-visible');setTimeout(()=>{consentBox.hidden=true;},220);}};
let mountHeroVideo=()=>{}, unmountHeroVideo=()=>{};
if(heroVideo && !reduced){
  const slot=$('[data-hero-video-slot]',heroVideo);
  let visible=true, mountTimer=0, idleHandle=0;
  unmountHeroVideo=()=>{
    clearTimeout(mountTimer);
    if(idleHandle && 'cancelIdleCallback' in window) cancelIdleCallback(idleHandle);
    idleHandle=0;
    slot?.replaceChildren();
    heroVideo.classList.remove('is-video-ready');
    heroVideo.dataset.videoMounted='false';
  };
  const mount=()=>{
    if(readConsent()!=='accepted' || !visible || !slot || heroVideo.dataset.videoMounted==='true' || document.hidden) return;
    if(heroVideo.classList.contains('has-narrow-file') && matchMedia('(max-width: 760px)').matches) return; // le téléphone lit le fichier du site
    const src=heroVideo.dataset.videoSrc; if(!src) return;
    const iframe=document.createElement('iframe');
    iframe.className='v16-hero__video';
    iframe.src=src;
    iframe.title=heroVideo.dataset.videoTitle || 'Vidéo cinématique Sony';
    iframe.tabIndex=-1;
    iframe.loading='lazy';
    iframe.allow='autoplay; encrypted-media; picture-in-picture';
    iframe.referrerPolicy='strict-origin-when-cross-origin';
    // L'affiche reste au-dessus quelques secondes : YouTube affiche son titre et son logo au lancement.
    iframe.addEventListener('load',()=>setTimeout(()=>{ if(iframe.isConnected) heroVideo.classList.add('is-video-ready'); },3800),{once:true});
    slot.append(iframe);
    heroVideo.dataset.videoMounted='true';
  };
  mountHeroVideo=()=>{
    clearTimeout(mountTimer);
    if(readConsent()!=='accepted') return;
    const queue=()=>{'requestIdleCallback' in window
      ? idleHandle=requestIdleCallback(()=>{idleHandle=0;mount();},{timeout:900})
      : mountTimer=setTimeout(mount,320);
    };
    if(document.readyState==='complete') queue();
    else addEventListener('load',queue,{once:true});
  };
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      visible=entry.isIntersecting;
      if(visible) mountHeroVideo();
      else mountTimer=setTimeout(unmountHeroVideo,1200);
    }),{rootMargin:'240px 0px',threshold:0});
    observer.observe(heroVideo);
  }else mountHeroVideo();
  document.addEventListener('visibilitychange',()=>document.hidden?unmountHeroVideo():visible&&mountHeroVideo());
  // Pas de bandeau imposé : le visiteur active le fond vidéo depuis le bouton du hero ou le footer.
  if(readConsent()==='accepted') mountHeroVideo();
}

const syncVideoToggle=()=>$$('[data-hero-video-toggle]').forEach(button=>button.setAttribute('aria-pressed',String(readConsent()==='accepted')));
syncVideoToggle();
consentBox?.addEventListener('click',event=>{
  if(event.target.closest('[data-cookie-accept]')){writeConsent('accepted');hideConsent();mountHeroVideo();syncVideoToggle();}
  if(event.target.closest('[data-cookie-reject]')){writeConsent('rejected');unmountHeroVideo();hideConsent();syncVideoToggle();}
});
$$('[data-cookie-settings]').forEach(button=>button.addEventListener('click',()=>{unmountHeroVideo();showConsent();}));

// V16 pricing switcher: one compact pricing surface, three offers.
$$('[data-pricing-switcher]').forEach(section=>{
  const tabs=$$('[data-pricing-tab]',section), panels=$$('[data-pricing-panel]',section);
  if(!tabs.length||!panels.length) return;
  const keys=new Set(tabs.map(tab=>tab.dataset.pricingTab));
  const initial=tabs.find(tab=>tab.getAttribute('aria-selected')==='true')?.dataset.pricingTab||tabs[0].dataset.pricingTab;
  const set=(key,focus=false)=>{
    if(!keys.has(key)) return;
    tabs.forEach(tab=>{const active=tab.dataset.pricingTab===key;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;if(active&&focus)tab.focus();});
    panels.forEach(panel=>{const active=panel.dataset.pricingPanel===key;panel.hidden=!active;panel.classList.toggle('is-active',active);});
  };
  tabs.forEach((tab,index)=>{
    tab.addEventListener('click',()=>set(tab.dataset.pricingTab));
    tab.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
      event.preventDefault();const delta=['ArrowRight','ArrowDown'].includes(event.key)?1:-1;const next=(index+delta+tabs.length)%tabs.length;set(tabs[next].dataset.pricingTab,true);
    });
  });
  set(initial);
});

// V16 expertise switcher: reused in Work and Services. Query string can preselect Services.
$$('[data-expertise-switcher]').forEach(section=>{
  const tabs=$$('[data-expertise-tab]',section),panels=$$('[data-expertise-panel]',section);
  if(!tabs.length||!panels.length) return;
  const keys=new Set(tabs.map(t=>t.dataset.expertiseTab));
  const fromQuery=section.hasAttribute('data-expertise-query')?new URLSearchParams(location.search).get('expertise'):null;
  const initial=keys.has(fromQuery)?fromQuery:tabs.find(t=>t.getAttribute('aria-selected')==='true')?.dataset.expertiseTab||tabs[0].dataset.expertiseTab;
  const set=(key,focus=false)=>{
    if(!keys.has(key)) return;
    tabs.forEach(tab=>{const active=tab.dataset.expertiseTab===key;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;if(active&&focus)tab.focus();});
    panels.forEach(panel=>{const active=panel.dataset.expertisePanel===key;panel.hidden=!active;panel.classList.toggle('is-active',active);});
  };
  tabs.forEach((tab,index)=>{
    tab.addEventListener('click',()=>set(tab.dataset.expertiseTab));
    tab.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
      event.preventDefault();const delta=['ArrowRight','ArrowDown'].includes(event.key)?1:-1;const next=(index+delta+tabs.length)%tabs.length;set(tabs[next].dataset.expertiseTab,true);
    });
  });
  set(initial);
});

// External video is activated only after an explicit contextual choice.
$$('[data-external-video]').forEach(gate=>{
  const button=$('[data-load-video]',gate);
  const activate=()=>{
    const id=gate.dataset.videoId;
    if(!id) return;
    const iframe=document.createElement('iframe');
    iframe.src=`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0&autoplay=1`;
    iframe.title=gate.dataset.videoTitle || 'Vidéo YouTube';
    iframe.loading='lazy';
    iframe.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.allowFullscreen=true;
    gate.closest('[data-ambient-player]')?.classList.add('is-playing');
    gate.replaceChildren(iframe);
  };
  if(button?.matches('[data-hold-confirm]')) button.addEventListener('holdconfirm',activate,{once:true});
  else button?.addEventListener('click',activate,{once:true});
});

// Instagram posts are embedded only after an explicit click on the card.
const igFrames=new WeakMap();
addEventListener('message',event=>{
  if(event.origin!=='https://www.instagram.com') return;
  let data=event.data; try{ if(typeof data==='string') data=JSON.parse(data); }catch{ return; }
  const height=data?.type==='MEASURE'?Number(data.details?.height):0;
  const frame=igFrames.get(event.source);
  if(frame && height>100 && height<2000) frame.style.height=`${Math.ceil(height)}px`;
});
$$('[data-instagram-post]').forEach(card=>{
  const button=$('[data-load-instagram]',card);
  button?.addEventListener('click',()=>{
    if(card.classList.contains('is-playing')) return;
    const id=card.dataset.postId;
    if(!/^[A-Za-z0-9_-]+$/.test(id||'')) return;
    const iframe=document.createElement('iframe');
    iframe.src=`https://www.instagram.com/p/${id}/embed/`;
    iframe.title=`${card.dataset.postTitle||'Publication'} | Instagram`;
    iframe.loading='lazy';
    iframe.allowFullscreen=true;
    iframe.referrerPolicy='strict-origin-when-cross-origin';
    card.classList.add('is-playing');
    const cover=$('.ig-card__cover',card);
    card.savedCover=[...cover.childNodes];
    cover.replaceChildren(iframe);
    if(card.classList.contains('ig-phone')||card.classList.contains('ps-card')){
      // Dans un téléphone, le lecteur garde sa largeur native (326 px) et se met à l'échelle de l'écran.
      // Hauteur posée en pixels : calc(100% / échelle) n'était pas appliqué et le lecteur ne remplissait que 57 % de l'écran.
      const fit=()=>{ const k=(cover.offsetWidth+1)/326; cover.style.setProperty('--ig-s',k.toFixed(4)); iframe.style.height=`${Math.ceil(cover.clientHeight/k)+1}px`; };
      fit(); if('ResizeObserver' in window) new ResizeObserver(fit).observe(cover);
    } else igFrames.set(iframe.contentWindow,iframe);
  });
});

// Social media videos hébergées sur le site (envoyées depuis l'admin) : le lecteur n'est créé qu'au clic,
// aucune requête vers un tiers. La vidéo s'arrête et redevient miniature quand elle quitte le téléphone.
$$('[data-video-file]').forEach(card=>{
  $('[data-load-file]',card)?.addEventListener('click',()=>{
    if(card.classList.contains('is-playing')) return;
    const src=card.dataset.videoSrc||'';
    if(!SITE_VIDEO.test(src)) return;
    const video=document.createElement('video');
    video.src=src; video.controls=true; video.playsInline=true; video.preload='auto';
    video.setAttribute('aria-label',card.dataset.postTitle||'Vidéo');
    const cover=$('.ig-card__cover',card);
    card.savedCover=[...cover.childNodes];
    card.classList.add('is-playing');
    cover.replaceChildren(video);
    video.play().catch(()=>{});
    video.focus({preventScroll:true});
  });
});

// ---------------------------------------------------------------------------
// Composants vitrine : effets écrits sans dépendance.
// ---------------------------------------------------------------------------
const finePointer=matchMedia('(hover:hover) and (pointer:fine)').matches;

// Phrase encadrée : le défilement fait avancer le cadre d'un mot à l'autre ; le survol prend la main.
$$('[data-focus-text]').forEach(section=>{
  if(reduced) return;
  const stage=$('.focus-text__stage',section), frame=$('[data-ft-frame]',section), words=$$('[data-ft-word]',section);
  if(!frame||!words.length) return;
  section.classList.add('is-live');
  let current=-1, hovered=-1, queued=false;
  const PAD_X=.16, PAD_Y=.02;
  const show=index=>{
    if(index===current) return;
    current=index;
    words.forEach((w,i)=>w.classList.toggle('is-on',i===index));
    place();
  };
  const place=()=>{
    const word=words[current]; if(!word) return;
    const s=stage.getBoundingClientRect(), r=word.getBoundingClientRect(), size=parseFloat(getComputedStyle(word).fontSize);
    const padX=size*PAD_X, padY=size*PAD_Y;
    frame.style.setProperty('--fx',`${(r.left-s.left-padX).toFixed(1)}px`);
    frame.style.setProperty('--fy',`${(r.top-s.top-padY).toFixed(1)}px`);
    frame.style.setProperty('--fw',`${(r.width+padX*2).toFixed(1)}px`);
    frame.style.setProperty('--fh',`${(r.height+padY*2).toFixed(1)}px`);
  };
  const fromScroll=()=>{
    queued=false;
    if(hovered>=0) return;
    const r=section.getBoundingClientRect(), span=r.height-innerHeight;
    const p=span>0?clamp(-r.top/span,0,.9999):0;
    show(Math.floor(p*words.length));
  };
  const queue=()=>{if(!queued){queued=true;requestAnimationFrame(fromScroll);}};
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',()=>{place();queue();},{passive:true});
  document.fonts?.ready.then(place);
  // Le survol d'un mot peut prendre la main, mais seulement quand la souris bouge vraiment :
  // un curseur immobile sur la phrase pendant le défilement ne doit jamais bloquer le cadre.
  if(finePointer) words.forEach((w,i)=>{
    w.addEventListener('pointermove',()=>{if(hovered!==i){hovered=i;show(i);}});
    w.addEventListener('pointerleave',()=>{hovered=-1;queue();});
  });
  addEventListener('scroll',()=>{hovered=-1;},{passive:true,capture:true});
  fromScroll();
});

// Avis : la ligne cliquée grandit en panneau, puis le panneau se replie dans sa ligne.
$$('[data-morph-open]').forEach(row=>{
  const panel=document.getElementById(row.dataset.morphOpen);
  if(!panel||typeof panel.showModal!=='function') return;
  const EASE='cubic-bezier(.3,.9,.1,1)';
  // Départ : une fenêtre de la taille de la ligne, placée sur la ligne ; arrivée : le panneau entier.
  const frames=()=>{
    const a=row.getBoundingClientRect(), b=panel.getBoundingClientRect();
    const insetX=Math.max(0,(b.width-a.width)/2), insetY=Math.max(0,(b.height-a.height)/2);
    const dx=a.left+a.width/2-(b.left+b.width/2), dy=a.top+a.height/2-(b.top+b.height/2);
    return [
      {transform:`translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`,clipPath:`inset(${insetY.toFixed(1)}px ${insetX.toFixed(1)}px round 14px)`,opacity:.4},
      {transform:'translate(0,0)',clipPath:'inset(0px 0px round 28px)',opacity:1}
    ];
  };
  let busy=false;
  const open=()=>{
    if(panel.open||busy) return;
    panel.showModal();
    if(reduced) return;
    panel.animate(frames(),{duration:520,easing:EASE});
    $('.morph-panel__inner',panel).animate([{opacity:0},{opacity:0,offset:.35},{opacity:1}],{duration:520,easing:'ease-out'});
  };
  const close=()=>{
    if(!panel.open||busy) return;
    if(reduced){panel.close();return;}
    busy=true;
    panel.classList.add('is-closing');
    $('.morph-panel__inner',panel).animate([{opacity:1},{opacity:0}],{duration:200,easing:'ease-in',fill:'forwards'});
    const anim=panel.animate(frames().reverse(),{duration:380,easing:'cubic-bezier(.7,0,.16,1)',fill:'forwards'});
    anim.finished.catch(()=>{}).then(()=>{
      panel.close();panel.classList.remove('is-closing');
      panel.getAnimations({subtree:true}).forEach(a=>a.cancel());
      busy=false;
    });
  };
  row.addEventListener('click',open);
  $('[data-morph-close]',panel)?.addEventListener('click',close);
  panel.addEventListener('cancel',event=>{event.preventDefault();close();});
  panel.addEventListener('click',event=>{if(event.target===panel) close();});
});

// Avis : la grille garde sa hauteur ; un texte trop long pour sa carte s'estompe (il est entier dans le panneau).
// « Voir plus d'avis » agrandit la section en douceur et place le focus sur le premier avis ajouté.
$$('[data-tm]').forEach(wrap=>{
  const clip=()=>$$('blockquote',wrap).forEach(q=>q.classList.toggle('is-clipped',q.scrollHeight>q.clientHeight+2));
  clip(); if('ResizeObserver' in window) new ResizeObserver(clip).observe(wrap);
  const toggle=$('[data-tm-toggle]',wrap), extra=$('[data-tm-extra]',wrap); if(!toggle) return;
  toggle.addEventListener('click',()=>{
    const open=toggle.getAttribute('aria-expanded')!=='true';
    const shown=()=>[...$$('article',wrap)].filter(a=>a.offsetParent);
    const before=shown(), from=wrap.offsetHeight;
    wrap.classList.toggle('is-expanded',open); if(extra) extra.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    $('[data-tm-label]',toggle).textContent=open?'Voir moins d’avis':'Voir plus d’avis';
    clip();
    if(!reduced){ const to=wrap.offsetHeight; wrap.style.height=`${from}px`; wrap.classList.add('is-animating'); requestAnimationFrame(()=>{ wrap.style.height=`${to}px`; }); setTimeout(()=>{ wrap.classList.remove('is-animating'); wrap.style.height=''; },480); }
    if(open){ const added=shown().find(a=>!before.includes(a)); $('.morph-hit',added)?.focus({preventScroll:false}); }
  });
});

// Tuile Photographie : une photo toutes les 4,5 s, en fondu ; arrêt si l'onglet est caché ou si le visiteur
// préfère moins de mouvement.
$$('[data-bento-slides]').forEach(box=>{
  const imgs=$$('img',box); if(imgs.length<2||reduced) return;
  const load=img=>{ if(img?.dataset.src){ if(img.dataset.srcset) img.srcset=img.dataset.srcset; img.src=img.dataset.src; delete img.dataset.src; delete img.dataset.srcset; } };
  load(imgs[1]);
  let k=0; setInterval(()=>{ if(document.hidden) return; imgs[k].classList.remove('is-on'); k=(k+1)%imgs.length; imgs[k].classList.add('is-on'); load(imgs[(k+1)%imgs.length]); },4500);
});

// Bento : la tuile cliquée prend la grande place, les autres se réinstallent dans l'ordre.
$$('[data-bento]').forEach(bento=>{
  const tiles=$$('[data-bento-tile]',bento);
  let order=tiles.map((_,i)=>i);
  // La tuile qui passe en grand reçoit la grande taille d'image (le navigateur charge alors la version nette).
  const apply=()=>{order.forEach((tileIndex,slot)=>{tiles[tileIndex].dataset.slot=slot; if(slot===0) $$('img[data-sizes-big]',tiles[tileIndex]).forEach(img=>{img.sizes=img.dataset.sizesBig;});});bento.dispatchEvent(new CustomEvent('bento:focus',{detail:{tile:tiles[order[0]]}}));};
  // Double clic sur une tuile : on ouvre directement le projet. Le premier clic peut déjà déplacer la tuile
  // (et la transition masque brièvement la page), donc on retient la tuile visée au premier clic.
  let aimed=null, aimedAt=0;
  // Une tuile qui pointe dans la page (vidéo du téléphone) passe par le clic du lien, pour choisir la bonne vidéo.
  const openTile=tile=>{const link=tile&&$('.bento__link',tile);if(!link) return;if(link.hasAttribute('data-stack-goto')||link.hasAttribute('data-cat-open')) return link.click();
    // Film hébergé : la page du film reprend là où en était l'extrait de la tuile.
    const loop=$('[data-cat-loop]',tile), t=loop?.currentTime||0; location.assign(t>0.5&&/^\/films\//.test(link.getAttribute('href')||'')?`${link.href}#t=${t.toFixed(1)}`:link.href);};
  bento.addEventListener('pointerdown',event=>{
    const tile=event.target.closest('[data-bento-tile]');
    if(tile&&performance.now()-aimedAt>500){aimed=tile;aimedAt=performance.now();}
  });
  bento.addEventListener('dblclick',event=>{if(!event.target.closest('a')) openTile(aimed||event.target.closest('[data-bento-tile]'));});
  document.addEventListener('click',event=>{
    if(event.detail===2&&aimed&&performance.now()-aimedAt<500&&!bento.contains(event.target)) openTile(aimed);
  });
  bento.addEventListener('click',event=>{
    // Tuile en grand (sans zone « mettre en avant ») : un clic n'importe où l'ouvre (page du projet ou du film), comme son lien.
    if(event.target.closest('a')) return;
    const hit=event.target.closest('[data-bento-focus]');
    if(!hit){ const big=event.target.closest('[data-bento-tile]'); if(big?.dataset.slot==='0'&&event.detail<2) openTile(big); return; }
    const index=tiles.indexOf(hit.closest('[data-bento-tile]'));
    if(index<0||order[0]===index) return;
    order=[index,...order.filter(i=>i!==index)];
    const done=()=>$('.bento__link',tiles[index])?.focus({preventScroll:true});
    // Une transition interrompue (double-clic rapide) est normale : on évite l'erreur « Transition was skipped ».
    if(document.startViewTransition&&!reduced){const vt=document.startViewTransition(apply);vt.ready.catch(()=>{});vt.finished.then(done,done);}
    else{apply();done();}
  });
});

// Téléphones : inclinaison 3D, reflet et ombre qui suivent le curseur. On écoute toute la section :
// le téléphone situé dans la colonne du curseur s'incline, même une fois sa vidéo lancée
// (le lecteur Instagram garde le pointeur pour lui, mais le pourtour continue de faire bouger l'appareil).
if(finePointer&&!reduced) $$('.ig-stage').forEach(stage=>{
  const MAX=11, devices=$$('[data-tilt]',stage);
  const reset=device=>{
    device.classList.remove('is-tilting');
    for(const name of ['--rx','--ry','--ts','--shx','--shy','--gx','--gy']) device.style.removeProperty(name);
  };
  stage.addEventListener('pointermove',event=>{
    devices.forEach(device=>{
      const r=device.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right){reset(device);return;}
      const x=clamp((event.clientX-r.left)/r.width,0,1)-.5, y=clamp((event.clientY-r.top)/r.height,0,1)-.5;
      device.classList.add('is-tilting');
      device.style.setProperty('--ry',`${(x*2*MAX).toFixed(2)}deg`);
      device.style.setProperty('--rx',`${(-y*2*MAX).toFixed(2)}deg`);
      device.style.setProperty('--ts','1.05');
      device.style.setProperty('--shx',`${(-x*34).toFixed(1)}px`);
      device.style.setProperty('--shy',`${(16-y*30).toFixed(1)}px`);
      device.style.setProperty('--gx',`${((x+.5)*100).toFixed(1)}%`);
      device.style.setProperty('--gy',`${((y+.5)*100).toFixed(1)}%`);
    });
  });
  stage.addEventListener('pointerleave',()=>devices.forEach(reset));
});

// Dégradé vivant : des points de couleur dérivent lentement ; le curseur remue les couleurs.
(function(){
  const hosts=$$('[data-gradient-motion]');
  if(!hosts.length||reduced) return;
  const VERT='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAG=`precision mediump float;uniform vec2 r;uniform float t;uniform vec3 c0;uniform vec3 c1;uniform vec3 c2;uniform vec3 c3;uniform vec3 m;
float w(vec2 p,vec2 q){float d=distance(p,q);return 1./(pow(d,2.4)+.012);}
void main(){vec2 p=gl_FragCoord.xy/r;p.x*=r.x/r.y;vec2 mm=vec2(m.x*r.x/r.y,m.y);
vec2 d=p-mm;p+=vec2(-d.y,d.x)*m.z*exp(-dot(d,d)*9.)*1.4;
p+=.09*vec2(sin(p.y*2.6+t*.5),cos(p.x*2.9-t*.42));
float a=r.x/r.y;
vec2 q0=vec2(a*(.5+.42*sin(t*.23)),.5+.4*cos(t*.19));
vec2 q1=vec2(a*(.5+.44*cos(t*.17+1.7)),.5+.42*sin(t*.21+.6));
vec2 q2=vec2(a*(.5+.4*sin(t*.14+3.1)),.5+.44*cos(t*.25+2.2));
vec2 q3=vec2(a*(.5+.46*cos(t*.2+4.4)),.5+.38*sin(t*.16+5.));
float w0=w(p,q0),w1=w(p,q1),w2=w(p,q2),w3=w(p,q3);
gl_FragColor=vec4((c0*w0+c1*w1+c2*w2+c3*w3)/(w0+w1+w2+w3),1.);}`;
  const rgb=value=>{const m=/^#?([0-9a-f]{6})$/i.exec(value.trim());if(!m) return null;const n=parseInt(m[1],16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
  hosts.forEach(host=>{
    const style=getComputedStyle(host);
    const colors=[1,2,3,4].map(i=>rgb(style.getPropertyValue(`--gm-c${i}`)));
    if(colors.some(c=>!c)) return;
    const canvas=document.createElement('canvas');
    const gl=canvas.getContext('webgl',{antialias:false,alpha:false,powerPreference:'low-power'});
    if(!gl) return;
    const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);return gl.getShaderParameter(s,gl.COMPILE_STATUS)?s:null;};
    const vs=compile(gl.VERTEX_SHADER,VERT), fs=compile(gl.FRAGMENT_SHADER,FRAG);
    if(!vs||!fs) return;
    const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const loc=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    const U=name=>gl.getUniformLocation(program,name);
    colors.forEach((c,i)=>gl.uniform3fv(U(`c${i}`),c));
    host.append(canvas);host.classList.add('has-mesh');
    // Le dégradé est flou par nature : un petit canvas agrandi suffit et ménage la batterie.
    const resize=()=>{const b=host.getBoundingClientRect();canvas.width=Math.max(2,Math.round(b.width/5));canvas.height=Math.max(2,Math.round(b.height/5));gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(U('r'),canvas.width,canvas.height);};
    resize();addEventListener('resize',resize,{passive:true});
    const mouse={x:.5,y:.5,force:0};
    (host.parentElement||host).addEventListener('pointermove',event=>{
      const b=host.getBoundingClientRect();
      mouse.x=(event.clientX-b.left)/b.width;mouse.y=1-(event.clientY-b.top)/b.height;mouse.force=Math.min(1,mouse.force+.12);
    },{passive:true});
    let visible=false, raf=0, last=0, time=Math.random()*40;
    const frame=now=>{
      raf=0;
      if(!visible||document.hidden) return;
      if(now-last>32){time+=Math.min(.1,(now-last)/1000);last=now;mouse.force*=.94;
        gl.uniform1f(U('t'),time);gl.uniform3f(U('m'),mouse.x,mouse.y,mouse.force);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
      raf=requestAnimationFrame(frame);
    };
    const start=()=>{if(!raf&&visible&&!document.hidden) raf=requestAnimationFrame(frame);};
    new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;start();}).observe(host);
    document.addEventListener('visibilitychange',start);
  });
})();

// Accueil : le héros recule doucement pendant que le Work monte par-dessus.
$$('[data-hero-stack]').forEach(stack=>{
  const hero=$('.v16-hero',stack); if(!hero||reduced) return;
  let queued=false;
  const update=()=>{queued=false;stack.style.setProperty('--hero-out',clamp(scrollY/Math.max(1,hero.offsetHeight*.9)).toFixed(3));};
  addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(update);}},{passive:true});
  update();
});

// Accueil, « Comment je travaille » : un anneau en trois arcs ; survol, clic ou clavier choisit l'étape.
$$('[data-ring]').forEach(ring=>{
  const arcs=$$('[data-ring-arc]',ring), steps=$$('[data-ring-step]',ring), panels=$$('[data-ring-panel]',ring);
  const count=$('[data-ring-count]',ring), name=$('[data-ring-name]',ring);
  const select=index=>{
    arcs.forEach((arc,i)=>arc.classList.toggle('is-active',i===index));
    // La lumière de l'orbe tourne vers l'étape choisie (comme une éclipse).
    const spin=$('[data-orb-spin]',ring); if(spin) spin.style.setProperty('--a',`${[45,165,285][index]}deg`);
    steps.forEach((step,i)=>step.setAttribute('aria-pressed',String(i===index)));
    panels.forEach((panel,i)=>panel.classList.toggle('is-active',i===index));
    if(count) count.textContent=String(index+1);
    if(name) name.textContent=steps[index]?.textContent.trim()||'';
  };
  arcs.forEach((arc,i)=>{arc.addEventListener('pointerenter',()=>select(i));arc.addEventListener('click',()=>select(i));});
  steps.forEach((step,i)=>{step.addEventListener('click',()=>select(i));step.addEventListener('pointerenter',()=>select(i));step.addEventListener('focus',()=>select(i));});
  select(0);
});

// Image d'attente du héros : si la grande vignette n'existe pas, on prend la vignette standard.
$$('img[data-fallback]').forEach(img=>{
  const swap=()=>{if(img.dataset.fallback){img.src=img.dataset.fallback;delete img.dataset.fallback;}};
  img.addEventListener('error',swap,{once:true});
  // YouTube renvoie parfois une vignette grise de 120 px au lieu d'une erreur.
  const check=()=>{if(img.naturalWidth&&img.naturalWidth<=120) swap();};
  if(img.complete) check(); else img.addEventListener('load',check,{once:true});
});

// Accueil, « Tarifs » : six cartes à jouer tenues en éventail. On pioche une carte (clic, toucher, ou on la glisse
// hors de la main) : elle se retourne et glisse sur la table. Sur la table, on la déplace et on la lance ; elle garde
// son élan, tourne selon le point de saisie, rebondit sur les autres et sur les bords, puis ralentit peu à peu.
// La boucle s'arrête dès que tout est immobile. Mouvement réduit ou sans JavaScript : une grille de rectos.
$$('[data-price-proof]').forEach(section=>{
  const arena=$('[data-price-arena]',section), cards=$$('[data-price-card]',section), grid=$('[data-price-grid]',section);
  const tools=$('[data-price-tools]',section), dealBtn=$('[data-price-deal]',section), stowBtn=$('[data-price-stow]',section);
  if(!arena||!cards.length) return;
  if(grid&&finePointer&&!reduced) section.addEventListener('pointermove',event=>{
    const r=section.getBoundingClientRect();
    grid.style.setProperty('--mx',`${event.clientX-r.left}px`);grid.style.setProperty('--my',`${event.clientY-r.top}px`);
  },{passive:true});
  if(reduced) return;
  // Unités : px, px/s, degrés, degrés/s. Frottement = part proportionnelle à la vitesse (DRAG) + petit frottement sec
  // (GRIP) qui finit le mouvement en douceur : pas de seuil d'arrêt brutal.
  const DRAG=1.45, GRIP=70, SPIN_DRAG=2.4, SPIN_GRIP=26, CARD_E=.42, WALL_E=.5, MAX_V=2800, MAX_SPIN=540, SLIDE=.6;
  const D2R=Math.PI/180;
  arena.classList.add('is-physics'); if(tools) tools.hidden=false;
  const bodies=cards.map((el,i)=>({el,i,draw:$('[data-price-draw]',el),flip:$('.price-card__flip',el),lift:$('.price-card__lift',el),link:$('.price-card__cta',el),
    state:'hand',x:0,y:0,a:0,vx:0,vy:0,va:0,w:0,h:0,air:0,tween:null,z:i+1}));
  let W=0,H=0,raf=0,last=0,grabbed=null,moved=false,pressTimer=0,zTop=20,fan=[],slots=[],geo=null;
  const setHand=(b,on)=>{
    b.el.classList.toggle('is-in-hand',on); b.draw.hidden=!on;
    b.link.tabIndex=on?-1:0; b.flip.classList.toggle('is-down',on);
  };
  const place=b=>{
    b.el.style.transform=`translate3d(${(b.x-b.w/2).toFixed(1)}px,${(b.y-b.h/2).toFixed(1)}px,0) rotate(${b.a.toFixed(2)}deg)`;
    b.lift.style.setProperty('--air',b.air.toFixed(3)); b.el.style.zIndex=b.z;
  };
  const toFront=b=>{b.z=++zTop;};
  const tools2=()=>{
    const inHand=bodies.filter(b=>b.state==='hand').length;
    if(dealBtn) dealBtn.hidden=inHand===0; if(stowBtn) stowBtn.hidden=inHand===bodies.length;
  };
  // Distance parcourue avant l'arrêt pour une vitesse v0 ; on cherche la vitesse qui pose la carte sur sa cible.
  const reach=(v0,k,c)=>v0/k-(c/(k*k))*Math.log(1+k*v0/c);
  const speedFor=(d,k,c)=>{let lo=0,hi=6000;for(let n=0;n<28;n++){const m=(lo+hi)/2;if(reach(m,k,c)<d) lo=m; else hi=m;}return lo;};
  // Hauteur de la table : fixe sur grand écran ; au téléphone, elle s'agrandit avec les cartes posées pour qu'elles
  // ne s'empilent pas. La main reste au pied de la table.
  const sizeArena=animate=>{
    const {narrow,w,h,R,spread,gap,per}=geo, n=bodies.length;
    const inHand=bodies.filter(b=>b.state==='hand'||b.tween).length, onTable=n-inHand;
    // Toutes les cartes en main : la table se replie sous le bouton, sans vide. Elle s'ouvre dès qu'une carte en sort.
    let next=onTable?Math.round(h*(narrow?2.3:1.82)+(narrow?24:40)):Math.round(h*1.06+44);
    if(narrow&&onTable) next=Math.max(next,Math.ceil(onTable/per)*(h+gap)+(inHand?Math.round(h*1.02)+30:40));
    if(next===H) return;
    H=next; arena.style.setProperty('--arena-h',`${H}px`);
    const cy=H-h/2-10, px=W/2, py=cy+R;
    fan=bodies.map((b,i)=>{const ang=(i-(n-1)/2)*spread;return{x:px+R*Math.sin(ang*D2R),y:py-R*Math.cos(ang*D2R)+(narrow?0:4),a:ang};});
    const now=performance.now();
    bodies.forEach((b,i)=>{
      if(b.tween) b.tween.to=fan[i];
      else if(b.state==='hand'){ if(animate) b.tween={t0:now,dur:420,from:{x:b.x,y:b.y,a:b.a},to:fan[i]}; else Object.assign(b,fan[i]); }
    });
    if(animate) wake();
  };
  const layout=()=>{
    W=arena.clientWidth;
    const narrow=W<620;
    bodies.forEach(b=>{b.el.style.removeProperty('--ch');});
    arena.style.removeProperty('--ch');
    const fronts=bodies.map(b=>$('.price-card__face--front',b.el));
    const ch=Math.max(...fronts.map(f=>f.scrollHeight));
    arena.style.setProperty('--ch',`${ch}px`);
    bodies.forEach(b=>{b.w=b.el.offsetWidth;b.h=b.el.offsetHeight;});
    const w=bodies[0].w, h=Math.max(...bodies.map(b=>b.h));
    // Main : les cartes pivotent autour d'un point situé sous l'aire, la plus à droite par-dessus.
    const n=bodies.length, R=h*(narrow?1.3:1.22), gap=narrow?14:22;
    // L'éventail tient dans la largeur : on resserre l'écart entre les cartes si besoin.
    let spread=narrow?7.5:8.4;
    const outer=s=>{const t=(n-1)/2*s*D2R;return R*Math.sin(t)+Math.cos(t)*w/2+Math.sin(t)*h/2;};
    while(spread>3&&outer(spread)>W/2-4) spread-=.2;
    const per=Math.max(1,Math.min(5,Math.floor((W+gap)/(w+gap)))), rows=narrow?Math.ceil(n/per):1;
    geo={narrow,w,h,R,spread,gap,per};
    H=0; sizeArena(false);
    // Places libres sur la table : rangées au-dessus de la main, puis de part et d'autre si la largeur le permet.
    slots=[];
    for(let r=0;r<rows;r++){
      const row=[];for(let c=0;c<per;c++) row.push({x:W/2+(c-(per-1)/2)*(w+gap)+(r%2?w*.06:0),y:gap/2+h/2+r*(h+gap)});
      row.sort((p,q)=>Math.abs(p.x-W/2)-Math.abs(q.x-W/2)); slots.push(...row);
    }
    const half=fan[n-1].x-W/2+w/2, cy=Math.round(h*1.82+40)-h/2-10;
    if(W/2+half+w+30<=W) slots.push({x:W/2-half-w/2-30,y:cy},{x:W/2+half+w/2+30,y:cy});
    bodies.forEach((b,i)=>{
      if(b.state==='hand'){Object.assign(b,fan[i],{vx:0,vy:0,va:0,z:i+1});}
      else{b.x=Math.min(W-b.w/2,Math.max(b.w/2,b.x));b.y=Math.min(H-b.h/2,Math.max(b.h/2,b.y));}
      place(b);
    });
  };
  const ext=b=>{const c=Math.abs(Math.cos(b.a*D2R)),s=Math.abs(Math.sin(b.a*D2R));return[c*b.w/2+s*b.h/2,s*b.w/2+c*b.h/2];};
  // Choc entre deux cartes posées (rectangles orientés) : séparation sur l'axe de moindre recouvrement, impulsion
  // amortie, et un peu de rotation si le choc est décentré.
  const collide=(A,B)=>{
    const dx=A.x-B.x, dy=A.y-B.y;
    if(Math.abs(dx)>(A.w+A.h)/2+(B.w+B.h)/2||Math.abs(dy)>(A.w+A.h)/2+(B.w+B.h)/2) return;
    const axes=[A.a,A.a+90,B.a,B.a+90].map(d=>[Math.cos(d*D2R),Math.sin(d*D2R)]);
    const proj=(b,ax)=>{const c=Math.abs(Math.cos(b.a*D2R)*ax[0]+Math.sin(b.a*D2R)*ax[1]),s=Math.abs(-Math.sin(b.a*D2R)*ax[0]+Math.cos(b.a*D2R)*ax[1]);return c*b.w*.48+s*b.h*.49;};
    let best=Infinity,nx=0,ny=0;
    for(const ax of axes){const o=proj(A,ax)+proj(B,ax)-Math.abs(dx*ax[0]+dy*ax[1]);if(o<=0) return;if(o<best){best=o;const s=Math.sign(dx*ax[0]+dy*ax[1])||1;nx=ax[0]*s;ny=ax[1]*s;}}
    const ia=A.state==='held'?0:1, ib=B.state==='held'?0:1, sum=ia+ib; if(!sum) return;
    A.x+=nx*best*ia/sum;A.y+=ny*best*ia/sum;B.x-=nx*best*ib/sum;B.y-=ny*best*ib/sum;
    const vrel=(A.vx-B.vx)*nx+(A.vy-B.vy)*ny; if(vrel>=0) return;
    const j=-(1+CARD_E)*vrel/sum;
    A.vx+=j*nx*ia;A.vy+=j*ny*ia;B.vx-=j*nx*ib;B.vy-=j*ny*ib;
    const off=(-dx*ny+dy*nx)/2, I=(A.w*A.w+A.h*A.h)/12; // décalage entre les centres, perpendiculaire au choc
    A.va+=ia*j*off/I/D2R*.12; B.va-=ib*j*off/I/D2R*.12;
  };
  const slow=(v,k,c,dt)=>{const s=Math.abs(v);if(!s) return 0;const n=Math.max(0,s*Math.exp(-k*dt)-c*dt);return Math.sign(v)*n;};
  const step=now=>{
    raf=0; const dt=Math.min(.034,Math.max(.001,(now-(last||now-16))/1000)); last=now;
    let active=false;
    for(const b of bodies){
      if(b.tween){ // rangement : retour en main
        const t=Math.min(1,(now-b.tween.t0)/b.tween.dur), e=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2, f=b.tween.from, g=b.tween.to;
        b.x=f.x+(g.x-f.x)*e;b.y=f.y+(g.y-f.y)*e;b.a=f.a+(g.a-f.a)*e;b.air=Math.sin(Math.PI*t)*.8;
        if(t>=1){b.tween=null;b.state='hand';b.air=0;b.z=b.i+1;tools2();}
        active=true;continue;
      }
      if(b.state==='hand') continue;
      if(b.state==='held'){
        const g=grabbed; const k=1-Math.exp(-dt*34); // la carte suit le doigt avec un très léger retard : elle a du poids
        const gx=g.gx+(g.px-g.gx)*k, gy=g.gy+(g.py-g.gy)*k;
        const vpx=(gx-g.gx)/dt, vpy=(gy-g.gy)/dt; g.gx=gx;g.gy=gy;
        const sm=1-Math.exp(-dt/.05); g.svx+=(vpx-g.svx)*sm; g.svy+=(vpy-g.svy)*sm;
        // Tenue hors du centre, elle pivote : le frottement sur la table tire son centre derrière le point de saisie.
        const ca=Math.cos(b.a*D2R), sa=Math.sin(b.a*D2R), rx=-(g.lx*ca-g.ly*sa), ry=-(g.lx*sa+g.ly*ca), r2=rx*rx+ry*ry, I=(b.w*b.w+b.h*b.h)/12;
        const om=b.va*D2R, cross=rx*vpy-ry*vpx;
        const alpha=-SLIDE*4*(cross+om*r2)/(I+r2);
        b.va=Math.max(-MAX_SPIN,Math.min(MAX_SPIN,(om+alpha*dt)/D2R));
        b.a+=b.va*dt;
        // Au-delà de ±32° la carte résiste (lisibilité des infos), comme retenue par les doigts.
        if(Math.abs(b.a)>32){b.a=Math.sign(b.a)*Math.min(Math.abs(b.a),38);if(b.va*b.a>0) b.va*=Math.exp(-dt*18);b.va-=Math.sign(b.a)*(Math.abs(b.a)-32)*6*dt*60;}
        const ca2=Math.cos(b.a*D2R), sa2=Math.sin(b.a*D2R);
        b.x=gx-(g.lx*ca2-g.ly*sa2); b.y=gy-(g.lx*sa2+g.ly*ca2); b.vx=g.svx; b.vy=g.svy;
        b.air+=(1-b.air)*(1-Math.exp(-dt*14)); active=true;
      } else {
        const s=Math.hypot(b.vx,b.vy);
        if(s>0){const n=slow(s,DRAG,GRIP,dt);b.vx*=n/s;b.vy*=n/s;}
        b.va=slow(b.va,SPIN_DRAG,SPIN_GRIP,dt);
        b.x+=b.vx*dt;b.y+=b.vy*dt;b.a+=b.va*dt;
        b.air+=(0-b.air)*(1-Math.exp(-dt*5));
        if(b.vx||b.vy||b.va||b.air>.004) active=true; else b.air=0;
      }
      const [ex,ey]=ext(b), spin=b.state==='held'?0:1;
      if(b.x<ex){b.x=ex;if(b.vx<0){b.va+=b.vy*.012*spin;b.vx=-b.vx*WALL_E;}} if(b.x>W-ex){b.x=W-ex;if(b.vx>0){b.va-=b.vy*.012*spin;b.vx=-b.vx*WALL_E;}}
      if(b.y<ey){b.y=ey;if(b.vy<0){b.va-=b.vx*.012*spin;b.vy=-b.vy*WALL_E;}} if(b.y>H-ey){b.y=H-ey;if(b.vy>0){b.va+=b.vx*.012*spin;b.vy=-b.vy*WALL_E;}}
    }
    const table=bodies.filter(b=>(b.state==='table'||b.state==='held')&&!b.tween&&!(b.flyUntil>now)); // une carte encore en l'air ne heurte rien
    for(let k=0;k<3;k++) for(let i=0;i<table.length;i++) for(let j=i+1;j<table.length;j++) collide(table[i],table[j]);
    for(const b of table){const [ex,ey]=ext(b);b.x=Math.min(W-ex,Math.max(ex,b.x));b.y=Math.min(H-ey,Math.max(ey,b.y));b.va=Math.max(-MAX_SPIN,Math.min(MAX_SPIN,b.va));} // jamais hors de la table
    for(const b of bodies) place(b);
    if(active) raf=requestAnimationFrame(step); else last=0;
  };
  const wake=()=>{if(!raf){last=0;raf=requestAnimationFrame(step);}};
  const leaveHand=b=>{b.tween=null;b.state='table';setHand(b,false);toFront(b);tools2();sizeArena(true);};
  // Piocher : la carte sort de la main en se retournant, et file vers une place libre.
  const draw=(b,focus)=>{
    if(b.state!=='hand') return;
    const taken=bodies.filter(o=>o!==b&&o.state!=='hand');
    const now=performance.now(), at=o=>o.target&&now-o.drawnAt<2500?o.target:o; // une carte encore en vol compte à sa place d'arrivée
    const free=p=>Math.min(Infinity,...taken.map(o=>Math.hypot(at(o).x-p.x,at(o).y-p.y)));
    const target=slots.find(p=>free(p)>b.w*.9)||slots.slice().sort((p,q)=>free(q)-free(p))[0]||{x:W/2,y:b.h/2};
    const jx=(Math.random()-.5)*b.w*(geo.narrow?.06:.16), jy=(Math.random()-.5)*b.h*.05;
    leaveHand(b); // la table peut changer de hauteur : la carte part de sa position ramenée sur la table
    { const [ex,ey]=ext(b); b.x=Math.min(W-ex,Math.max(ex,b.x)); b.y=Math.min(H-ey,Math.max(ey,b.y)); }
    const dx=target.x+jx-b.x, dy=target.y+jy-b.y, d=Math.hypot(dx,dy)||1, v=speedFor(d,DRAG,GRIP);
    b.vx=dx/d*v; b.vy=dy/d*v; b.air=1; b.flyUntil=now+600; b.target={x:target.x+jx,y:target.y+jy}; b.drawnAt=now;
    const da=(Math.random()-.5)*(geo.narrow?7:12)-b.a; b.va=Math.sign(da)*speedFor(Math.abs(da),SPIN_DRAG,SPIN_GRIP);
    wake();
    if(focus) b.link.focus({preventScroll:true});
  };
  const grab=(b,event)=>{
    if(b.state==='hand') leaveHand(b);
    b.tween=null;
    const r=arena.getBoundingClientRect(), px=event.clientX-r.left, py=event.clientY-r.top;
    const ca=Math.cos(-b.a*D2R), sa=Math.sin(-b.a*D2R), ox=px-b.x, oy=py-b.y;
    grabbed={b,lx:ox*ca-oy*sa,ly:ox*sa+oy*ca,px,py,gx:px,gy:py,svx:0,svy:0};
    b.state='held';b.vx=b.vy=0;b.target=null;toFront(b);
    b.el.classList.add('is-held');arena.classList.add('is-grabbing');
    wake();
  };
  bodies.forEach(b=>{
    b.draw.addEventListener('click',event=>{event.preventDefault();if(moved){moved=false;return;}draw(b,event.detail===0);});
    b.el.addEventListener('pointerdown',event=>{
      if(event.button>0||event.target.closest('a')||b.tween) return;
      moved=false; clearTimeout(pressTimer);
      const start={x:event.clientX,y:event.clientY};
      if(event.pointerType==='mouse'||event.pointerType==='pen'){
        if(b.state!=='hand'){event.preventDefault();grab(b,event);return;}
        // En main : un glissé de quelques pixels sort la carte de l'éventail, un simple clic la pioche.
        const pull=e=>{if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>6){off();moved=true;grab(b,e);}};
        const off=()=>{removeEventListener('pointermove',pull);removeEventListener('pointerup',off);};
        addEventListener('pointermove',pull);addEventListener('pointerup',off);
      } else { // au doigt : un toucher pioche, un appui maintenu attrape la carte, un glissé rapide fait défiler la page
        pressTimer=setTimeout(()=>{moved=true;grab(b,event);navigator.vibrate?.(8);},260);
        const cancel=e=>{if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>10) clearTimeout(pressTimer);};
        b.el.addEventListener('pointermove',cancel,{passive:true});
        const up=()=>{clearTimeout(pressTimer);b.el.removeEventListener('pointermove',cancel);};
        b.el.addEventListener('pointerup',up,{once:true});b.el.addEventListener('pointercancel',up,{once:true});
      }
    });
  });
  addEventListener('pointermove',event=>{
    if(!grabbed) return;
    const r=arena.getBoundingClientRect(); grabbed.px=event.clientX-r.left; grabbed.py=event.clientY-r.top; moved=true; wake();
  });
  // Tant qu'une carte est tenue au doigt, la page ne défile pas.
  arena.addEventListener('touchmove',event=>{if(grabbed) event.preventDefault();},{passive:false});
  const release=()=>{
    if(!grabbed) return;
    const {b}=grabbed, s=Math.hypot(b.vx,b.vy);
    if(s>MAX_V){b.vx*=MAX_V/s;b.vy*=MAX_V/s;}
    b.state='table';b.el.classList.remove('is-held');arena.classList.remove('is-grabbing');grabbed=null;wake();
  };
  addEventListener('pointerup',release);addEventListener('pointercancel',release);
  arena.addEventListener('click',event=>{if(moved&&!event.target.closest('[data-price-draw]')){event.preventDefault();event.stopPropagation();moved=false;}},true);
  dealBtn?.addEventListener('click',()=>{
    bodies.filter(b=>b.state==='hand').reverse().forEach((b,k)=>setTimeout(()=>draw(b,false),k*150));
  });
  stowBtn?.addEventListener('click',()=>{
    const now=performance.now();
    if(grabbed) release();
    bodies.filter(b=>b.state!=='hand'&&!b.tween).forEach((b,k)=>{
      const a=((b.a%360)+540)%360-180;
      b.tween={t0:now+k*70,dur:680,from:{x:b.x,y:b.y,a},to:fan[b.i]}; b.vx=b.vy=b.va=0; b.state='table';
      setHand(b,true);
    });
    sizeArena(false); tools2();
    wake(); bodies[0].draw.focus({preventScroll:true});
  });
  bodies.forEach(b=>setHand(b,true));
  layout();tools2();
  let lastW=arena.clientWidth;
  addEventListener('resize',()=>{if(arena.clientWidth!==lastW){lastW=arena.clientWidth;layout();wake();}},{passive:true});
  document.fonts?.ready.then(()=>{layout();wake();});
  $$('img',arena).forEach(img=>{if(!img.complete) img.addEventListener('load',()=>{layout();},{once:true});});
});


// Work, « Social media videos » : un seul téléphone, les vidéos glissent dedans (glisser, flèches, clavier, miniatures).
$$('[data-phone-stack]').forEach(stack=>{
  const cards=$$('[data-stack-card]',stack), dots=$$('[data-stack-dot]',stack), stage=$('[data-stack-stage]',stack);
  if(!cards.length) return;
  let active=0;
  const stop=card=>{ // une vidéo qui quitte le téléphone redevient une miniature
    if(!card.classList.contains('is-playing')||!card.savedCover) return;
    const cover=$('.ig-card__cover',card);$('video',cover)?.pause();cover.replaceChildren(...card.savedCover);cover.style.removeProperty('--ig-s');card.classList.remove('is-playing');
  };
  const layout=()=>{
    const n=cards.length;
    cards.forEach((card,i)=>{
      let d=i-active; if(d>n/2) d-=n; if(d<-n/2) d+=n; // boucle : les voisins restent de part et d'autre
      const a=Math.abs(d);
      card.style.setProperty('--d',d);card.style.setProperty('--a',a);card.style.setProperty('--s',Math.sign(d));
      card.classList.toggle('is-active',d===0);
      card.toggleAttribute('inert',a>2);
      if(card.hasAttribute('data-stack-copy')) card.setAttribute('aria-hidden',String(d!==0));
      // Seule la vidéo du centre reçoit le focus clavier (les autres sont masquées aux lecteurs d'écran).
      $$('[data-load-instagram],[data-load-file],a',card).forEach(el=>el.setAttribute('tabindex',d===0?'0':'-1'));
      if(d!==0) stop(card);
    });
    dots.forEach((dot,i)=>dot.setAttribute('aria-current',String(i===active%dots.length)));
  };
  const go=i=>{active=(i+cards.length)%cards.length;layout();};
  $('[data-stack-prev]',stack)?.addEventListener('click',()=>go(active-1));
  $('[data-stack-next]',stack)?.addEventListener('click',()=>go(active+1));
  // Les vidéos existent en double pour remplir les deux côtés : un point mène à la copie la plus proche.
  dots.forEach((dot,i)=>dot.addEventListener('click',()=>{const n=cards.length,c=[i,i+dots.length].filter(k=>k<n).sort((x,y)=>Math.min(Math.abs(x-active),n-Math.abs(x-active))-Math.min(Math.abs(y-active),n-Math.abs(y-active)))[0];go(c);}));
  cards.forEach((card,i)=>card.addEventListener('click',event=>{if(i!==active&&!event.target.closest('a')){event.preventDefault();go(i);}}));
  stack.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();go(active-1);}else if(event.key==='ArrowRight'){event.preventDefault();go(active+1);}});
  // Glisser au doigt ou à la souris : au-delà de 40 px, on passe à la vidéo voisine.
  let x0=null, moved=false;
  stage.addEventListener('pointerdown',event=>{if(event.target.closest('iframe,video,a,button'))return;x0=event.clientX;moved=false;});
  stage.addEventListener('pointermove',event=>{if(x0===null)return;const dx=event.clientX-x0;stack.style.setProperty('--drag',`${Math.max(-80,Math.min(80,dx))}px`);if(Math.abs(dx)>6)moved=true;});
  const end=event=>{if(x0===null)return;const dx=(event.clientX??x0)-x0;x0=null;stack.style.setProperty('--drag','0px');if(Math.abs(dx)>40) go(active+(dx<0?1:-1));};
  stage.addEventListener('pointerup',end);stage.addEventListener('pointercancel',end);stage.addEventListener('pointerleave',end);
  stage.addEventListener('click',event=>{if(moved){event.stopPropagation();event.preventDefault();moved=false;}},true);
  // Un lien de la page (tuile du bento, ligne de la liste) peut demander une vidéo précise.
  document.addEventListener('click',event=>{const link=event.target.closest('[data-stack-goto]');const dot=link&&dots[Number(link.dataset.stackGoto)];if(dot) dot.click();});
  layout();
});

// Work, « Ma sélection » : bascule Grille / Liste, filtres de la liste, fiche du projet mis en avant.
$$('[data-work-views]').forEach(section=>{
  const buttons=$$('[data-work-view]',section), panels=$$('[data-work-panel]',section);
  buttons.forEach(button=>button.addEventListener('click',()=>{
    const view=button.dataset.workView;
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    panels.forEach(panel=>{panel.hidden=panel.dataset.workPanel!==view;});
  }));
  const filters=$$('[data-work-filter]',section), rows=$$('[data-work-rows] > li',section);
  filters.forEach(button=>button.addEventListener('click',()=>{
    const key=button.dataset.workFilter;
    filters.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    rows.forEach(row=>{row.hidden=key!=='tout'&&!row.dataset.tags.split(' ').includes(key);});
  }));
  const fiche=$('[data-fiche]',section), bento=$('[data-bento]',section);
  if(fiche&&bento) bento.addEventListener('bento:focus',event=>{
    const tile=event.detail.tile;
    $$('[data-fiche-field]',fiche).forEach(field=>{
      const value=tile.dataset[field.dataset.ficheField]||'';
      field.textContent=value;
      const row=field.closest('[data-fiche-row]'); if(row) row.hidden=!value;
    });
  });
});

// Work, « Voir plus de projets » : les projets au-delà des 5 du bento. Clic = fiche, double-clic = ouvrir.
$$('[data-bento-more]').forEach(more=>{
  const toggle=more.parentElement.querySelector('[data-bento-more-toggle]'), bento=$('[data-bento]',more.parentElement);
  toggle?.addEventListener('click',()=>{
    const open=more.hidden; more.hidden=!open; toggle.setAttribute('aria-expanded',String(open));
    $('[data-bento-more-label]',toggle).textContent=open?'Voir moins de projets':'Voir plus de projets';
    if(open) $('[data-bento-focus]',more)?.focus();
  });
  more.addEventListener('click',event=>{
    const tile=event.target.closest('[data-bento-tile]'); if(!tile||event.target.closest('a')) return;
    $$('[data-bento-tile]',more).forEach(t=>t.classList.toggle('is-picked',t===tile));
    bento?.dispatchEvent(new CustomEvent('bento:focus',{detail:{tile}}));
  });
  more.addEventListener('dblclick',event=>{ const tile=event.target.closest('[data-bento-tile]'); const link=tile&&$('.bento__link',tile); if(link&&!event.target.closest('a')) location.assign(link.href); });
});

// Work, bento : chaque case a exactement le format de son média (data-ratio = largeur / hauteur publiées : photo,
// affiche YouTube, miniature ou fichier vidéo des vidéos sociales), donc jamais de recadrage. Un média horizontal
// (ou un élément mis en avant dans l'admin) prend deux colonnes, les autres une. Dans l'ordre réglé dans l'admin,
// chaque case se pose sous la colonne (ou la paire de colonnes) la plus courte. Pour éviter les trous, une case peut
// avancer ou reculer de quelques places quand cela resserre nettement la grille ; la première ne bouge jamais.
const bentoPack=(ratios,spans,C,colW,gap)=>{
  const n=ratios.length;
  const lay=order=>{
    const cols=Array(C).fill(0), pos=[]; let lost=0;
    for(const i of order){ const a=ratios[i], w=Math.min(C,spans[i]); let c0=0, top=Infinity, hole=Infinity;
      for(let c=0;c+w<=C;c++){ const part=cols.slice(c,c+w), t=Math.max(...part), h=t*w-part.reduce((x,y)=>x+y,0); if(t<top-.5||(t<top+.5&&h<hole)){ top=t; c0=c; hole=h; } }
      const width=colW*w+gap*(w-1), height=width/a;
      for(let c=c0;c<c0+w;c++) cols[c]=top+height+gap;
      lost+=hole; pos[i]={ left:c0*(colW+gap), top, width, height }; }
    const end=Math.max(0,...cols), tail=end*C-cols.reduce((x,y)=>x+y,0);
    return { pos, height:Math.max(0,end-gap), lost:lost+tail*.6 };
  };
  let order=ratios.map((_,i)=>i), best=lay(order);
  const cost=(l,o)=>l.lost/colW+o.reduce((sum,i,k)=>sum+Math.abs(i-k),0)*.012;
  let score=cost(best,order);
  if(C>1&&n>2&&n<=80) for(let turn=0;turn<12;turn++){
    let pick=null;
    for(let from=1;from<n;from++) for(let to=Math.max(1,from-5);to<=Math.min(n-1,from+5);to++){
      if(to===from) continue;
      const next=order.slice(); next.splice(to,0,next.splice(from,1)[0]);
      const l=lay(next), c=cost(l,next); if(c<score-.01){ score=c; pick={ next, l }; } }
    if(!pick) break;
    order=pick.next; best=pick.l;
  }
  return best;
};

// Work, catalogue : filtres cumulables (une réalisation s'affiche si elle appartient à au moins une catégorie choisie),
// partageables dans l'adresse (?categorie=mariage,video). Précédent / suivant, rechargement et nouvel onglet gardent
// le choix ; « Tous » remet à zéro. Sans JavaScript, tout reste affiché. Grille en maçonnerie : chaque carte garde
// le format réel de son média (hauteur connue d'avance), la grille calcule seulement combien de lignes elle occupe.
$$('[data-catalog]').forEach(root=>{
  const bar=$('.cat-filters',root), chips=$$('[data-cat-filter]',bar), items=$$('[data-cats]',root), grid=$('[data-cat-grid]',root);
  const status=$('[data-cat-status]',root), empty=$('[data-cat-empty]',root);
  const names=new Map($$('[data-cat-filter],[data-cat-filter-empty]',bar).map(el=>[el.dataset.catFilter??el.dataset.catFilterEmpty,el.firstChild.textContent.trim()]));
  const known=[...names.keys()].filter(Boolean);
  const read=()=>(new URLSearchParams(location.search).get('categorie')||'').split(',').filter(k=>known.includes(k));
  const urlOf=keys=>keys.length?`${location.pathname}?categorie=${keys.join(',')}`:location.pathname;
  const toggled=(sel,key)=>!key?[]:known.filter(k=>k===key?!sel.includes(k):sel.includes(k));
  // Bento : colonnes (4, 3 ou 2 selon l'écran), cases au format exact de leur média (bentoPack), posées en absolu.
  let cells=[];
  const pack=()=>{
    if(!grid) return;
    const cs=getComputedStyle(grid), C=Math.max(1,parseInt(cs.getPropertyValue('--cols'))||4), gap=parseFloat(cs.columnGap)||0;
    const colW=(grid.clientWidth-gap*(C-1))/C, shown=items.filter(li=>!li.hidden);
    const spans=shown.map(li=>C>=2&&((Number(li.dataset.ratio)||1)>=1.2||'featured' in li.dataset)?2:1);
    const layout=bentoPack(shown.map(li=>Number(li.dataset.ratio)||1),spans,C,colW,gap);
    cells=shown.map((li,i)=>{ const p=layout.pos[i]; Object.assign(li.style,{ left:`${p.left}px`, top:`${p.top}px`, width:`${p.width}px`, height:`${p.height}px` }); return { li }; });
    grid.style.height=`${layout.height}px`;
    relax();
    grid.classList.add('is-packed');
  };
  // Survol (ou focus clavier) : la case grandit un peu sans changer de format, les autres s'atténuent.
  const relax=()=>{ grid.classList.remove('is-focusing'); cells.forEach(c=>c.li.classList.remove('is-hot')); };
  const heat=li=>{ if(li.classList.contains('is-hot')) return; cells.forEach(x=>x.li.classList.toggle('is-hot',x.li===li)); grid.classList.add('is-focusing'); };
  if(grid){
    const fine=matchMedia('(hover: hover) and (pointer: fine)');
    grid.addEventListener('pointerover',event=>{ if(!fine.matches||event.pointerType==='touch') return; const li=event.target.closest('.cat-item'); if(li) heat(li); });
    grid.addEventListener('pointerleave',()=>{ if(!grid.contains(document.activeElement)) relax(); });
    grid.addEventListener('focusin',event=>{ const li=event.target.closest('.cat-item'); if(li&&event.target.matches(':focus-visible')) heat(li); });
    grid.addEventListener('focusout',event=>{ if(!grid.contains(event.relatedTarget)) relax(); });
  }
  const apply=(sel,animate)=>{
    chips.forEach(chip=>{
      const key=chip.dataset.catFilter, on=key?sel.includes(key):!sel.length;
      chip.setAttribute('aria-pressed',String(on));
      chip.href=urlOf(toggled(sel,key)); // clic milieu ou nouvel onglet : la combinaison que donnerait ce clic
    });
    let n=0;
    items.forEach(li=>{
      const show=!sel.length||li.dataset.cats.split(' ').some(k=>sel.includes(k));
      li.hidden=!show; li.classList.remove('is-in');
      if(show){ li.style.setProperty('--k',n); n++; if(animate&&!reduced){ void li.offsetWidth; li.classList.add('is-in'); } }
    });
    if(status) status.textContent=`${n} réalisation${n>1?'s':''}${sel.length?` · ${sel.map(k=>names.get(k)).join(', ')}`:''}`;
    if(empty) empty.hidden=n>0;
    pack();
    // Sur téléphone, la rangée de filtres défile : le premier filtre actif reste en vue (sans faire défiler la page).
    const active=chips.find(c=>c.getAttribute('aria-pressed')==='true');
    if(active&&bar.scrollWidth>bar.clientWidth) bar.scrollLeft=active.offsetLeft-bar.offsetLeft-(bar.clientWidth-active.offsetWidth)/2;
  };
  const choose=(next)=>{ history.pushState(null,'',urlOf(next)); apply(next,true); };
  chips.forEach(chip=>{
    chip.addEventListener('click',event=>{
      if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return; // nouvel onglet : le lien suffit
      event.preventDefault(); choose(toggled(read(),chip.dataset.catFilter));
    });
    chip.addEventListener('keydown',event=>{ if(event.key===' '){ event.preventDefault(); chip.click(); } });
  });
  $('[data-cat-reset]',root)?.addEventListener('click',event=>{ event.preventDefault(); choose([]); });
  addEventListener('popstate',()=>apply(read(),true));
  let resizeTimer=0, lastWidth=grid?.clientWidth; addEventListener('resize',()=>{ clearTimeout(resizeTimer); resizeTimer=setTimeout(()=>{ if(grid&&grid.clientWidth!==lastWidth){ lastWidth=grid.clientWidth; pack(); } },120); },{passive:true});
  document.fonts?.ready.then(pack);
  apply(read(),false);
});

// Work, catalogue : visionneuse plein écran. Le média s'affiche entier (photo et vidéo à leur format, YouTube en
// 16:9), le plus grand possible avec une petite marge, coins arrondis, sur une version floutée et assombrie de
// lui-même (jamais d'aplat noir autour). Curseur normal du système dans la visionneuse (voir styles.css). Instagram et YouTube ne se chargent qu'après ce clic ; YouTube attend en plus l'accord du visiteur
// (bouton « Lire sur YouTube »), sauf s'il a déjà autorisé les vidéos externes. Échap ferme, flèches : précédent /
// suivant parmi les réalisations affichées (filtres compris), la page ne défile pas, le focus revient à la case.
$$('[data-cat-viewer]').forEach(viewer=>{
  const stage=$('[data-cat-stage]',viewer), title=$('[data-cat-title]',viewer), meta=$('[data-cat-meta]',viewer), count=$('[data-cat-count]',viewer);
  const link=$('[data-cat-link]',viewer), ext=$('[data-cat-ext]',viewer), prev=$('[data-cat-prev]',viewer), next=$('[data-cat-next]',viewer);
  let opener=null, current=null;
  const list=()=>$$('[data-cat-grid] .cat-item:not([hidden]) [data-cat-open]');
  const el=(tag,props={})=>Object.assign(document.createElement(tag),props);
  const backdrop=src=>/^(\/assets\/|https:\/\/(img\.youtube|i\.ytimg)\.com\/)/.test(src||'')?el('img',{className:'cat-viewer__backdrop',src,alt:'',decoding:'async'}):null;
  const youtube=id=>{ const f=el('iframe',{className:'cat-viewer__yt',src:`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0&autoplay=1&playsinline=1`,title:`${current?.dataset.title||'Vidéo'} | YouTube`,allowFullscreen:true,referrerPolicy:'strict-origin-when-cross-origin'});
    f.allow='accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen'; return f; };
  const build=b=>{
    const kind=b.dataset.catOpen, src=b.dataset.src||'', poster=b.dataset.poster||'';
    // Format du média (largeur / hauteur publiées, comme dans la grille) : la visionneuse le garde entier.
    stage.style.setProperty('--ar',String(Number(b.closest('.cat-item')?.dataset.ratio||b.dataset.ratio)||16/9));
    if(kind==='photo'&&/^\/assets\//.test(src)) return [backdrop(src),el('img',{className:'cat-viewer__media',src,alt:b.dataset.alt||'',decoding:'async'})].filter(Boolean);
    if(kind==='file'&&SITE_VIDEO.test(src)){ const v=el('video',{className:'cat-viewer__media',src,controls:true,playsInline:true,autoplay:true}); if(/^\/assets\//.test(poster)) v.poster=poster; v.setAttribute('aria-label',b.dataset.title||'Vidéo');
      // Film dont la tuile jouait l'extrait : la visionneuse reprend au même instant (avec le son, ouverte au clic).
      const loop=b.closest('.cat-card,[data-bento-tile]')?.querySelector('[data-cat-loop]');
      if(loop?.src){ const t=loop.currentTime; loop.pause(); pausedLoops.add(loop); if(t>0) v.addEventListener('loadedmetadata',()=>{ try{ v.currentTime=t; }catch{} },{once:true}); }
      return [backdrop(poster),v].filter(Boolean); }
    if(kind==='instagram'&&/^[A-Za-z0-9_-]+$/.test(b.dataset.postId||'')){
      const f=el('iframe',{className:'cat-viewer__ig',src:`https://www.instagram.com/p/${b.dataset.postId}/embed/`,title:`${b.dataset.title||'Publication'} | Instagram`,allowFullscreen:true,referrerPolicy:'strict-origin-when-cross-origin'});
      return [backdrop(poster),f].filter(Boolean); }
    if(kind==='youtube'&&/^[\w-]{11}$/.test(b.dataset.videoId||'')){
      const id=b.dataset.videoId; stage.style.setProperty('--ar',String(16/9));
      if(readConsent()==='accepted') return [backdrop(poster),youtube(id)].filter(Boolean);
      const cover=backdrop(poster); cover?.classList.replace('cat-viewer__backdrop','cat-viewer__media');
      const play=el('button',{type:'button',className:'cat-viewer__play'}); play.append(el('b',{textContent:'▶'}),el('span',{textContent:'Lire sur YouTube'}));
      play.firstChild.setAttribute('aria-hidden','true');
      const note=el('p',{className:'cat-viewer__privacy',textContent:'Ce geste autorise le chargement du lecteur YouTube et de ses traceurs pour cette lecture. '}); note.append(el('a',{href:'/cookies/',textContent:'En savoir plus'}));
      const gate=el('div',{className:'cat-viewer__gate'}); gate.append(play,note);
      play.addEventListener('click',()=>{ const bg=backdrop(poster); stage.replaceChildren(...[bg,youtube(id)].filter(Boolean)); viewer.dataset.state='playing'; close_.focus(); });
      return [backdrop(poster),cover,gate].filter(Boolean); }
    return null;
  };
  const close_=$('[data-cat-close]',viewer);
  const show=b=>{
    const nodes=build(b); if(!nodes) return false;
    current=b; viewer.dataset.kind=b.dataset.catOpen; delete viewer.dataset.state;
    stage.replaceChildren(...nodes);
    title.textContent=b.dataset.title||''; meta.textContent=b.dataset.meta||'';
    const all=list(), i=all.indexOf(b); count.textContent=all.length>1?`${i+1} / ${all.length}`:'';
    prev.hidden=next.hidden=all.length<2;
    const href=b.dataset.href||''; link.hidden=!href;
    if(href){ link.href=href; link.textContent=`${b.dataset.hrefLabel||'Voir le projet'} `; link.append(el('span',{textContent:b.dataset.hrefExt?'↗':'→'})); link.lastChild.setAttribute('aria-hidden','true');
      if(b.dataset.hrefExt){ link.target='_blank'; link.rel='noopener noreferrer'; } else { link.removeAttribute('target'); link.removeAttribute('rel'); } }
    const igUrl=b.dataset.ext||''; ext.hidden=!/^https:\/\/www\.instagram\.com\//.test(igUrl); if(!ext.hidden) ext.href=igUrl;
    const frame=$('.cat-viewer__ig',stage); if(frame) igFrames.set(frame.contentWindow,frame);
    $('video',stage)?.play().catch(()=>{});
    return true;
  };
  const step=d=>{ const all=list(); if(all.length<2||!current) return; const i=all.indexOf(current); show(all[(i+d+all.length)%all.length]); };
  const close=()=>{ if(viewer.open) viewer.close(); };
  viewer.addEventListener('close',()=>{
    // Les extraits mis en pause repartent ; celui de la vidéo regardée reprend là où la visionneuse s'est arrêtée.
    const watched=$('video',stage), back=current?.closest('.cat-card,[data-bento-tile]')?.querySelector('[data-cat-loop]');
    if(watched&&back?.src&&watched.currentTime>0){ try{ back.currentTime=watched.currentTime; }catch{} }
    pausedLoops.forEach(l=>l.play()?.catch(()=>{})); pausedLoops.clear();
    stage.replaceChildren(); viewer.removeAttribute('data-kind'); document.documentElement.classList.remove('is-viewer-open'); current=null; opener?.focus({preventScroll:true}); });
  close_?.addEventListener('click',close);
  prev.addEventListener('click',()=>step(-1)); next.addEventListener('click',()=>step(1));
  viewer.addEventListener('keydown',event=>{
    if(event.key==='Tab'){ // focus piégé : Tab reste dans la visionneuse
      const f=$$('button,a[href],iframe,video',viewer).filter(n=>!n.closest('[hidden]')&&n.getClientRects().length);
      const first=f[0], last=f[f.length-1];
      if(event.shiftKey&&document.activeElement===first){ event.preventDefault(); last?.focus(); }
      else if(!event.shiftKey&&document.activeElement===last){ event.preventDefault(); first?.focus(); }
      return;
    }
    if(event.target.closest?.('video,input,select,textarea')) return;
    if(event.key==='ArrowLeft'){ event.preventDefault(); step(-1); }
    if(event.key==='ArrowRight'){ event.preventDefault(); step(1); }
  });
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-cat-open]'); if(!button||viewer.open) return;
    if(!show(button)) return;
    if(button.tagName==='A') event.preventDefault(); // lien « Voir le film » de l'accueil : la visionneuse plutôt que la page
    opener=button; document.documentElement.classList.add('is-viewer-open');
    viewer.showModal(); close_?.focus({preventScroll:true});
  });
});

// Services : une ancre (#realisation, #direction-artistique, #strategie-de-marque) ouvre l'onglet correspondant.
{
  const switcher=$('[data-expertise-switcher]');
  const fromHash=()=>{ const anchor=location.hash.length>1&&document.getElementById(decodeURIComponent(location.hash.slice(1))); const key=anchor?.dataset?.expertiseAnchor; if(key) $(`[data-expertise-tab="${key}"]`,switcher)?.click(); };
  if(switcher){ fromHash(); addEventListener('hashchange',fromHash); }
}

// Page 404 : une galaxie spirale vue de biais, des dizaines de milliers d'étoiles en lumière additive,
// cœur blanc, bras orange. Les étoiles proches du centre tournent plus vite (aspiration).
// La souris incline et décale la galaxie ; un appui maintenu accélère la chute vers le centre.
// Après 30 secondes sur la page, la phrase change.
$$('[data-black-hole]').forEach(root=>{
  const line=$('[data-bh-line]',root);
  setTimeout(()=>{if(!line) return;line.classList.add('is-swapping');setTimeout(()=>{line.textContent='Hmm, vous semblez apprécier. On va bien s’entendre, vous et moi.';line.classList.remove('is-swapping');},450);},30000);
  const canvas=$('canvas',root); const ctx=canvas?.getContext('2d'); if(!ctx) return;
  const SCALE=.5; // rendu à mi-définition puis agrandi : plus fluide, et le léger flou fait la lueur
  let W=0,H=0,R=0,img=null,acc=null,N=0,pr,pa,pz,pb,pc;
  let tilt=.52,tiltTo=.52,spin=0,shiftX=0,shiftTo=0,boost=0,boostTo=0,raf=0,last=performance.now();
  const ARMS=3;
  // Palette : blanc chaud au cœur, puis ambre, orange, et rouge profond sur les bords.
  const ramp=t=>t<.06?[255,246,232]:t<.16?[255,206,140]:t<.34?[255,150,62]:t<.6?[236,92,28]:[168,40,12];
  const gauss=()=>(Math.random()+Math.random()+Math.random()+Math.random()-2)/2;
  const seed=i=>{
    const r=Math.pow(Math.random(),1.35)*R;
    const arm=i%ARMS, t=r/R;
    pr[i]=r; pa[i]=arm*(2*Math.PI/ARMS)+Math.log(1+t*9)*2.1+gauss()*(.26+t*.7);
    pz[i]=gauss()*R*.03*(1-t*.6);
    pb[i]=.35+Math.random()*.65; pc[i]=Math.min(4,Math.floor(t*5.2+Math.random()*.6));
  };
  const resize=()=>{
    const box=root.getBoundingClientRect(); W=Math.max(2,Math.round(box.width*SCALE)); H=Math.max(2,Math.round(box.height*SCALE));
    canvas.width=W; canvas.height=H; R=Math.min(Math.max(W*.42,Math.min(W*.66,H*.42)),H*.9);
    img=ctx.createImageData(W,H); acc=new Float32Array(W*H*3);
    N=Math.round(Math.min(70000,Math.max(22000,box.width*box.height/18)));
    pr=new Float32Array(N);pa=new Float32Array(N);pz=new Float32Array(N);pb=new Float32Array(N);pc=new Uint8Array(N);
    for(let i=0;i<N;i++) seed(i);
  };
  const colors=[0,.08,.2,.45,.8].map(ramp);
  const frame=now=>{
    raf=0; const dt=Math.min(.05,(now-last)/1000); last=now;
    tilt+=(tiltTo-tilt)*.05; shiftX+=(shiftTo-shiftX)*.05; boost+=(boostTo-boost)*.05; spin+=dt*.05;
    acc.fill(0);
    const cx=W*.5+shiftX, cy=H*.4, ct=Math.cos(.35*Math.sin(spin)), st=Math.sin(.35*Math.sin(spin))*.15;
    const fall=R*(.004+boost*.09)*dt;
    for(let i=0;i<N;i++){
      let r=pr[i];
      pa[i]+=dt*(.18+boost*1.6)*Math.pow(R/(r+R*.05),.85)*.35;
      if(boost>.02||fall>0){ r-=fall*(R/(r+R*.25)); if(r<R*.012){ seed(i); pr[i]=R*(.9+Math.random()*.1); continue; } pr[i]=r; }
      const x=Math.cos(pa[i])*r, y=Math.sin(pa[i])*r;
      const px=(cx+x*ct-y*st)|0, py=(cy+(y*ct+x*st)*tilt+pz[i])|0;
      if(px<0||py<0||px>=W||py>=H) continue;
      const k=(py*W+px)*3, c=colors[pc[i]], b=pb[i]*.3;
      acc[k]+=c[0]*b; acc[k+1]+=c[1]*b; acc[k+2]+=c[2]*b;
    }
    const d=img.data;
    for(let p=0,q=0;p<acc.length;p+=3,q+=4){ d[q]=acc[p]+6; d[q+1]=acc[p+1]+3; d[q+2]=acc[p+2]+2; d[q+3]=255; }
    ctx.putImageData(img,0,0);
    // Lueur du cœur
    ctx.globalCompositeOperation='lighter';
    const g=ctx.createRadialGradient(cx,cy,0,cx,cy,R*.42);
    g.addColorStop(0,'rgba(255,240,220,.8)');g.addColorStop(.08,'rgba(255,190,120,.4)');g.addColorStop(.35,'rgba(255,120,40,.16)');g.addColorStop(1,'rgba(255,90,20,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(cx,cy,R*.42,R*.42*Math.max(.3,tilt*1.2),0,0,Math.PI*2);ctx.fill();
    ctx.globalCompositeOperation='source-over';
    if(!reduced) raf=requestAnimationFrame(frame);
  };
  resize(); let rt=0; addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(resize,150);},{passive:true});
  root.addEventListener('pointermove',event=>{const b=root.getBoundingClientRect();const u=(event.clientX-b.left)/b.width-.5,v=(event.clientY-b.top)/b.height-.5;tiltTo=Math.max(.22,Math.min(.9,.52+v*.6));shiftTo=u*W*.1;},{passive:true});
  root.addEventListener('pointerdown',event=>{if(!event.target.closest('a')) boostTo=1;});
  addEventListener('pointerup',()=>{boostTo=0;});root.addEventListener('pointerleave',()=>{boostTo=0;tiltTo=.52;shiftTo=0;});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!raf&&!reduced){last=performance.now();raf=requestAnimationFrame(frame);}});
  if(reduced) frame(performance.now()); else raf=requestAnimationFrame(frame);
});

// Reveal elements only when JS is present; no content is hidden without JS.
// À propos, « Curieux par nature » : un univers ouvert à la fois.
$$('[data-curiosity]').forEach(list=>{
  const items=$$('article',list);
  items.forEach(item=>$('button',item)?.addEventListener('click',()=>items.forEach(other=>{ const on=other===item; other.classList.toggle('is-open',on); $('button',other)?.setAttribute('aria-expanded',String(on)); })));
});
const revealTargets=$$('.motion-reveal,.work-entry,.satellite-link,.note-card,.client-proof,.decision-cascade article');
if('IntersectionObserver' in window && !reduced){
  document.documentElement.classList.add('reveal-enabled');
  const io=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add('is-revealed');io.unobserve(entry.target);}
  }),{threshold:.12});
  revealTargets.forEach(el=>io.observe(el));
}

// Animated Stats Pro: independent implementation of the public behaviour: scroll trigger,
// easeOutExpo, stagger, replay, decimal support and Blur / Slide / Fade / Scale entrance styles.
$$('[data-animated-stats]').forEach(section=>{
  const cards=$$('[data-stat-card]',section);
  const replay=section.dataset.replay==='true';
  const easeOutExpo=p=>p>=1?1:1-Math.pow(2,-10*p);
  let running=false,hasRun=false,runToken=0;
  const prepare=()=>{
    if(reduced) return;
    cards.forEach(card=>{
      const counter=$('[data-counter]',card); if(!counter) return;
      const decimals=Math.max(0,Number(counter.dataset.counterDecimals||0));
      card.classList.remove('is-stat-visible');
      card.classList.add('is-stat-prep');
      if(!counter.hasAttribute('data-counter-static')) counter.textContent=(0).toFixed(decimals);
    });
  };
  const run=()=>{
    if(running || (hasRun&&!replay)) return;
    running=true; hasRun=true; runToken+=1;
    const token=runToken;
    section.classList.add('is-animating');
    cards.forEach((card,index)=>{
      const counter=$('[data-counter]',card); if(!counter) return;
      const target=Number(counter.dataset.counterTarget||0);
      const decimals=Math.max(0,Number(counter.dataset.counterDecimals||0));
      const delay=reduced?0:index*120;
      setTimeout(()=>{
        if(token!==runToken) return;
        card.classList.remove('is-stat-prep');
        card.classList.add('is-stat-visible');
        if(reduced||counter.hasAttribute('data-counter-static')){counter.textContent=target.toFixed(decimals);if(index===cards.length-1){running=false;section.classList.remove('is-animating');}return;}
        const started=performance.now(),duration=1320;
        const tick=now=>{
          if(token!==runToken) return;
          const progress=clamp((now-started)/duration);
          counter.textContent=(target*easeOutExpo(progress)).toFixed(decimals);
          if(progress<1) requestAnimationFrame(tick);
          else if(index===cards.length-1){running=false;section.classList.remove('is-animating');}
        };
        requestAnimationFrame(tick);
      },delay);
    });
  };
  const reset=()=>{
    if(!replay||running) return;
    runToken+=1; running=false; section.classList.remove('is-animating'); prepare();
  };
  prepare();
  if('IntersectionObserver' in window && !reduced){
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting) run(); else if(entry.boundingClientRect.bottom<0 || entry.boundingClientRect.top>innerHeight) reset();
    }),{threshold:.52,rootMargin:'0px 0px -6% 0px'});
    observer.observe(section);
  }else run();
});

// Focus Testimonials: continuous reading flow with a robust delegated expander.
$$('[data-focus-testimonials]').forEach(section=>{
  const items=$$('[data-testimonial-index]',section);
  const max=Math.max(1,Number(section.dataset.maxVisible||items.length));
  let expanded=false;
  const applyVisibility=()=>{
    items.forEach((item,i)=>item.hidden=!expanded&&i>=max);
    $$('[data-testimonial-sep]',section).forEach((sep,i)=>sep.hidden=!expanded&&i>=max-1);
    const toggle=$('[data-testimonials-toggle]',section);
    if(toggle){
      toggle.setAttribute('aria-expanded',String(expanded));
      $('span',toggle).textContent=expanded?'Réduire':'Voir tous les retours';
      $('i',toggle).textContent=expanded?'−':'+';
    }
  };
  applyVisibility();
  section.addEventListener('click',event=>{
    const toggle=event.target.closest('[data-testimonials-toggle]');
    if(!toggle || !section.contains(toggle)) return;
    event.preventDefault(); event.stopPropagation();
    expanded=!expanded; applyVisibility();
    if(!expanded) section.scrollIntoView({behavior:reduced?'auto':'smooth',block:'center'});
  });
  if(!matchMedia('(hover:hover) and (pointer:fine)').matches) return;
  const positionBadge=item=>{
    const badge=$('.focus-testimonials__author',item); if(!badge) return;
    badge.style.setProperty('--badge-shift','0px');
    requestAnimationFrame(()=>{
      const rect=badge.getBoundingClientRect(); let shift=0;
      if(rect.left<10) shift=10-rect.left;
      if(rect.right>innerWidth-10) shift=(innerWidth-10)-rect.right;
      badge.style.setProperty('--badge-shift',`${shift}px`);
    });
  };
  const focus=item=>{section.classList.add('is-focusing');items.forEach(el=>el.classList.toggle('is-focused',el===item));positionBadge(item);};
  const clear=()=>{section.classList.remove('is-focusing');items.forEach(el=>el.classList.remove('is-focused'));};
  items.forEach(item=>{item.addEventListener('pointerenter',()=>focus(item));item.addEventListener('focus',()=>focus(item));item.addEventListener('blur',clear);});
  section.addEventListener('pointerleave',clear);
});

// Glass Showcase Pro: independent implementation based on the public spec.
// It uses our own Three.js scene for the physical glass layer and a canvas particle transition.
// The paid Framer source is not bundled or reverse-copied. A DOM/image fallback is always present.
// Vitrine WebGL retirée : aucune bibliothèque n'est chargée depuis un CDN tiers (sécurité). Les images restent animées en CSS.
function setShowcaseProgress(showcase,p){
  showcase.dataset.progress=String(clamp(p));
  const state=showcaseState.get(showcase);
  if(state?.webgl?.visible){
    // the continuous render loop consumes the progress value; this branch is intentionally light.
  }
}
function setShowcaseStep(showcase, idx){
  const state=showcaseState.get(showcase) || {idx:-1,particles:[],raf:0};
  if(state.idx===idx) return;
  $$('[data-showcase-frame]',showcase).forEach((frame,i)=>frame.classList.toggle('is-active',i===idx));
  if(state.idx>=0 && !reduced) burstShowcase(showcase,state,idx);
  state.idx=idx;
  showcaseState.set(showcase,state);
}
function burstShowcase(showcase,state,nextIdx){
  const canvas=$('[data-showcase-particles]',showcase); if(!canvas) return;
  const rect=canvas.getBoundingClientRect();
  const dpr=Math.min(devicePixelRatio||1,1.5);
  canvas.width=Math.max(1,Math.round(rect.width*dpr)); canvas.height=Math.max(1,Math.round(rect.height*dpr));
  const ctx=canvas.getContext('2d'); if(!ctx) return;
  const cx=canvas.width/2, cy=canvas.height/2;
  const palettes=[['#ef8b54','#f0ebe2','#5a3326'],['#dcb99f','#ffffff','#3a332d'],['#e97736','#e9d6c6','#7b3d28']];
  const palette=palettes[nextIdx%palettes.length];
  const cols=12, rows=15;
  state.particles=[];
  for(let y=0;y<rows;y++) for(let x=0;x<cols;x++){
    const ox=(x/(cols-1)-.5)*canvas.width*.68, oy=(y/(rows-1)-.5)*canvas.height*.72;
    const angle=Math.atan2(oy,ox)+(Math.random()-.5)*.5;
    const speed=(.004+Math.random()*.01)*Math.min(canvas.width,canvas.height);
    state.particles.push({x:cx+ox*.12,y:cy+oy*.12,tx:cx+ox,ty:cy+oy,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:0,color:palette[(x+y)%palette.length],size:(1+Math.random()*2.4)*dpr});
  }
  cancelAnimationFrame(state.raf);
  const started=performance.now(), duration=820;
  const frame=now=>{
    const p=clamp((now-started)/duration);
    const explode=p<.48 ? p/.48 : 1-(p-.48)/.52;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    state.particles.forEach(pt=>{
      if(p<.48){pt.x+=pt.vx;pt.y+=pt.vy;pt.vx*=.985;pt.vy*=.985;}
      else {const q=(p-.48)/.52;const ease=1-Math.pow(1-q,3);pt.x+=(pt.tx-pt.x)*(.05+.17*ease);pt.y+=(pt.ty-pt.y)*(.05+.17*ease);}
      ctx.globalAlpha=Math.sin(Math.PI*p)*.82;
      ctx.fillStyle=pt.color; ctx.beginPath(); ctx.arc(pt.x,pt.y,pt.size*(.8+explode*.6),0,Math.PI*2); ctx.fill();
    });
    ctx.globalAlpha=1;
    if(p<1) state.raf=requestAnimationFrame(frame); else ctx.clearRect(0,0,canvas.width,canvas.height);
  };
  state.raf=requestAnimationFrame(frame);
}

// Stacked Flow: actual layered carousel: wheel, arrows, keyboard, tap-to-focus and touch drag.
$$('[data-stacked-flow]').forEach(flow=>{
  const cards=$$('[data-stack-card]',flow); if(!cards.length) return;
  const current=$('[data-stack-current]',flow);
  let active=clamp(Number(flow.dataset.stackIndex||0),0,cards.length-1);
  let touchStart=null, wheelLock=false;
  const deltaFor=(i)=>{
    let d=i-active;
    const half=cards.length/2;
    if(d>half)d-=cards.length;if(d<-half)d+=cards.length;
    return d;
  };
  const render=()=>{
    cards.forEach((card,i)=>{
      const d=deltaFor(i), abs=Math.abs(d);
      card.style.setProperty('--delta',d);
      card.style.setProperty('--abs-delta',abs);
      card.style.setProperty('--stack-z',String(cards.length-abs));
      const on=i===active;
      card.classList.toggle('is-active',on);
      card.setAttribute('aria-current',on?'true':'false');
    });
    if(current) current.textContent=String(active+1).padStart(2,'0');
    flow.dataset.stackIndex=String(active);
  };
  const go=n=>{active=(n+cards.length)%cards.length;render();};
  $('[data-stack-prev]',flow)?.addEventListener('click',()=>go(active-1));
  $('[data-stack-next]',flow)?.addEventListener('click',()=>go(active+1));
  cards.forEach((card,i)=>card.addEventListener('click',e=>{if(i!==active){e.preventDefault();go(i);}}));
  flow.addEventListener('wheel',e=>{
    if(Math.abs(e.deltaY)<8||wheelLock) return;
    wheelLock=true;go(active+(e.deltaY>0?1:-1));setTimeout(()=>wheelLock=false,420);
  },{passive:true});
  flow.addEventListener('pointerdown',e=>{touchStart={x:e.clientX,y:e.clientY,id:e.pointerId};});
  flow.addEventListener('pointerup',e=>{
    if(!touchStart||touchStart.id!==e.pointerId)return;
    const dx=e.clientX-touchStart.x,dy=e.clientY-touchStart.y;touchStart=null;
    const movement=Math.abs(dx)>Math.abs(dy)?dx:dy;
    if(Math.abs(movement)>45) go(active+(movement<0?1:-1));
  });
  flow.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();go(active-1)}if(e.key==='ArrowRight'){e.preventDefault();go(active+1)}});
  flow.tabIndex=0; render();
});

// Video Slide Show: Work-only layered portrait carousel.
// It reproduces the public Framer behaviours (layering, arrows, dots, autoplay) and adds requested velocity-based drag inertia.
$$('[data-video-slide-show]').forEach(slider=>{
  const slides=$$('[data-video-slide]',slider),dots=$$('[data-video-dot]',slider),stage=$('[data-video-stage]',slider); if(!slides.length||!stage)return;
  let active=0,timer=0,paused=false,drag=null,suppressClickUntil=0,wheelLock=false;
  const autoplay=slider.dataset.autoplay==='true'&&!reduced;
  const interval=Math.max(2200,Number(slider.dataset.autoplayInterval||5200));
  const muteButton=$('[data-video-mute]',slider);
  const updateMuteControl=()=>{if(!muteButton)return;const muted=slider.dataset.videoMuted==='true';muteButton.classList.toggle('is-muted',muted);muteButton.setAttribute('aria-pressed',String(muted));muteButton.setAttribute('aria-label',muted?'Activer le son':'Couper le son');};
  const unloadVideos=()=>slides.forEach(slide=>{const frame=$('[data-slide-frame]',slide),poster=$('.video-slide__poster',slide);frame?.replaceChildren();poster?.classList.remove('is-hidden');slide.classList.remove('is-playing')});
  const loadActiveVideo=()=>{
    const slide=slides[active],frame=$('[data-slide-frame]',slide),poster=$('.video-slide__poster',slide);const id=slide?.dataset.videoId,start=Math.max(0,Number(slide?.dataset.videoStart||0));if(!id||!frame)return;
    const muted=slider.dataset.videoMuted==='true',loop=slider.dataset.videoLoop==='true';const iframe=document.createElement('iframe');const params=new URLSearchParams({rel:'0',autoplay:'1',start:String(start),mute:muted?'1':'0',loop:loop?'1':'0'});if(loop)params.set('playlist',id);
    iframe.src=`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${params}`;iframe.title=`${$('.video-slide__copy strong',slide)?.textContent||'Extrait vidéo'} | ${start}s`;iframe.allow='accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share';iframe.allowFullscreen=true;frame.replaceChildren(iframe);poster?.classList.add('is-hidden');slide.classList.add('is-playing');
  };
  const clearDragVisual=()=>{slider.style.setProperty('--drag-px','0px');slider.style.setProperty('--drag-tilt','0deg');slider.classList.remove('is-dragging');};
  const render=()=>{
    slides.forEach((slide,index)=>{let delta=index-active;const half=slides.length/2;if(delta>half)delta-=slides.length;if(delta<-half)delta+=slides.length;slide.style.setProperty('--slide-delta',delta);slide.style.setProperty('--slide-abs',Math.abs(delta));slide.style.setProperty('--slide-z',String(slides.length-Math.abs(delta)));const current=index===active;slide.classList.toggle('is-active',current);slide.setAttribute('aria-current',current?'true':'false');const play=$('[data-slide-play]',slide),select=$('[data-slide-select]',slide);if(play)play.tabIndex=current?0:-1;if(select)select.tabIndex=current?-1:0;});
    dots.forEach((dot,index)=>index===active?dot.setAttribute('aria-current','true'):dot.removeAttribute('aria-current'));unloadVideos();updateMuteControl();
  };
  const restart=()=>{clearInterval(timer);if(autoplay&&!paused)timer=setInterval(()=>go(active+1),interval);};
  const go=index=>{active=(index+slides.length)%slides.length;clearDragVisual();render();restart();};
  $('[data-video-prev]',slider)?.addEventListener('click',()=>go(active-1));$('[data-video-next]',slider)?.addEventListener('click',()=>go(active+1));dots.forEach((dot,index)=>dot.addEventListener('click',()=>go(index)));
  $$('[data-slide-select]',slider).forEach((button,index)=>button.addEventListener('click',event=>{if(performance.now()<suppressClickUntil){event.preventDefault();return;}if(index!==active)go(index)}));
  $$('[data-slide-play]',slider).forEach((button,index)=>button.addEventListener('click',()=>{if(index!==active){go(index);return;}clearInterval(timer);paused=true;unloadVideos();loadActiveVideo();}));
  muteButton?.addEventListener('click',()=>{const playing=slides[active]?.classList.contains('is-playing');slider.dataset.videoMuted=slider.dataset.videoMuted==='true'?'false':'true';updateMuteControl();if(playing){unloadVideos();loadActiveVideo();}});
  slider.addEventListener('pointerenter',()=>{paused=true;clearInterval(timer)});slider.addEventListener('pointerleave',()=>{if(!drag){paused=false;restart()}});slider.addEventListener('focusin',()=>{paused=true;clearInterval(timer)});slider.addEventListener('focusout',event=>{if(!slider.contains(event.relatedTarget)&&!drag){paused=false;restart()}});
  const axisValue=event=>slider.dataset.orientation==='vertical'?event.clientY:event.clientX;
  const beginDrag=event=>{
    if(event.button!==undefined&&event.button!==0)return;
    paused=true;clearInterval(timer);const now=performance.now(),axis=axisValue(event);drag={id:event.pointerId,start:axis,last:axis,lastTime:now,delta:0,velocity:0};slider.classList.add('is-dragging');stage.setPointerCapture?.(event.pointerId);
  };
  const moveDrag=event=>{
    if(!drag||drag.id!==event.pointerId)return;const now=performance.now(),axis=axisValue(event),dt=Math.max(8,now-drag.lastTime),instant=(axis-drag.last)/dt;drag.velocity=drag.velocity*.68+instant*.32;drag.delta=axis-drag.start;drag.last=axis;drag.lastTime=now;const visual=clamp(drag.delta,-190,190);slider.style.setProperty('--drag-px',`${visual}px`);slider.style.setProperty('--drag-tilt',`${clamp(drag.velocity*3.2,-6,6).toFixed(2)}deg`);
  };
  const finishDrag=event=>{
    if(!drag||drag.id!==event.pointerId)return;const state=drag;drag=null;stage.releasePointerCapture?.(event.pointerId);const projected=state.delta+state.velocity*240;const threshold=clamp(slider.clientWidth*.14,92,170);let steps=Math.round(-projected/threshold);if(steps===0&&Math.abs(state.delta)>46)steps=state.delta<0?1:-1;steps=clamp(steps,-3,3);if(Math.abs(state.delta)>8)suppressClickUntil=performance.now()+320;if(steps)go(active+steps);else{clearDragVisual();paused=false;restart();}
  };
  stage.addEventListener('pointerdown',beginDrag);stage.addEventListener('pointermove',moveDrag);stage.addEventListener('pointerup',finishDrag);stage.addEventListener('pointercancel',event=>{if(drag?.id===event.pointerId){drag=null;clearDragVisual();paused=false;restart();}});
  slider.addEventListener('wheel',event=>{const movement=Math.abs(event.deltaX)>Math.abs(event.deltaY)?event.deltaX:(event.shiftKey?event.deltaY:0);if(Math.abs(movement)<18||wheelLock)return;wheelLock=true;go(active+(movement>0?1:-1));setTimeout(()=>wheelLock=false,360);},{passive:true});
  slider.tabIndex=0;slider.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();go(active-1)}if(event.key==='ArrowRight'){event.preventDefault();go(active+1)}});
  render();restart();
});

// Dynamic FAQ: accessible accordion, one open answer at a time.
$$('[data-faq-section]').forEach(section=>{
  const items=$$('[data-faq-item]',section);
  items.forEach(item=>$('[data-faq-answer]',item)?.removeAttribute('hidden'));
  const setOpen=(target,open)=>{
    target.classList.toggle('is-open',open);
    const button=$('[data-faq-button]',target), answer=$('[data-faq-answer]',target);
    button?.setAttribute('aria-expanded',String(open));
    if(answer){answer.setAttribute('aria-hidden',String(!open));answer.toggleAttribute('inert',!open);}
  };
  items.forEach(item=>setOpen(item,item.classList.contains('is-open')));
  section.addEventListener('click',event=>{
    const button=event.target.closest('[data-faq-button]');if(!button||!section.contains(button))return;const item=button.closest('[data-faq-item]');const next=!item.classList.contains('is-open');items.forEach(other=>setOpen(other,other===item&&next));
  });
});

// Services, FAQ : même mouvement que les autres FAQ du site (hauteur et opacité, une seule réponse ouverte).
// Sans JavaScript, ce sont de simples <details> qui s'ouvrent.
$$('.srv-faq').forEach(section=>{
  const items=$$('.srv-q',section), timers=new Map(); section.classList.add('is-animated');
  const close=item=>{ item.classList.remove('is-open'); clearTimeout(timers.get(item)); if(reduced) item.open=false; else timers.set(item,setTimeout(()=>{ item.open=false; },460)); };
  const open=item=>{ clearTimeout(timers.get(item)); item.open=true; void item.offsetHeight; item.classList.add('is-open'); };
  items.forEach(item=>{
    $('summary',item).addEventListener('click',event=>{ event.preventDefault(); const next=!item.classList.contains('is-open'); items.forEach(o=>{ if(o!==item&&o.classList.contains('is-open')) close(o); }); if(next) open(item); else close(item); });
    // Ouverture par le navigateur (recherche dans la page) : la réponse s'affiche aussi.
    item.addEventListener('toggle',()=>{ if(item.open&&!item.classList.contains('is-open')) item.classList.add('is-open'); });
  });
});

// Line Menu TOC: collapsed rail at rest. It opens on hover/focus and closes a moment after the pointer leaves.
$$('[data-line-toc]').forEach(toc=>{
  const links=$$('a[data-toc-target]',toc);
  const targets=links.map(a=>document.getElementById(a.dataset.tocTarget)).filter(Boolean);
  if(!targets.length) return;
  let closeTimer=0;
  const open=()=>{clearTimeout(closeTimer);toc.classList.add('is-open')};
  const scheduleClose=(delay=1800)=>{clearTimeout(closeTimer);closeTimer=setTimeout(()=>toc.classList.remove('is-open'),delay)};
  toc.addEventListener('pointerenter',open);
  toc.addEventListener('pointerleave',()=>scheduleClose(1900));
  toc.addEventListener('focusin',open);
  toc.addEventListener('focusout',e=>{if(!toc.contains(e.relatedTarget))scheduleClose(900)});
  links.forEach(a=>a.addEventListener('click',()=>scheduleClose(1200)));
  const setActive=id=>links.forEach(a=>{
    const active=a.dataset.tocTarget===id;a.classList.toggle('is-active',active);
    if(active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
  });
  if('IntersectionObserver' in window){
    const io=new IntersectionObserver(entries=>{
      const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>Math.abs(a.boundingClientRect.top)-Math.abs(b.boundingClientRect.top));
      if(visible[0]) setActive(visible[0].target.id);
    },{rootMargin:'-20% 0px -64% 0px',threshold:[0,.1,.4]});
    targets.forEach(el=>io.observe(el));
  }
  setActive(targets[0].id);
});

// Hold Confirm: generic hold-to-confirm behaviour with direction, cancel/snap-back, keyboard support and completion state.
// The exact Framer listing URL was not retrievable during this audit, so this is an independent implementation, not copied source.
$$('[data-hold-confirm]').forEach(button=>{
  const duration=Math.max(350,Number(button.dataset.holdMs||650));
  const direction=button.dataset.holdDirection||'ltr';button.dataset.holdDirection=direction;
  let start=0,raf=0,holding=false,completed=false;
  const setProgress=p=>button.style.setProperty('--hold-progress',clamp(p));
  const cancel=()=>{if(completed)return;holding=false;cancelAnimationFrame(raf);button.classList.remove('is-holding');button.classList.add('is-cancelling');setProgress(0);setTimeout(()=>button.classList.remove('is-cancelling'),260)};
  const complete=()=>{holding=false;completed=true;cancelAnimationFrame(raf);setProgress(1);button.classList.remove('is-holding');button.classList.add('is-confirmed');button.setAttribute('aria-label','Action confirmée');button.dispatchEvent(new CustomEvent('holdconfirm',{bubbles:true}))};
  const frame=now=>{if(!holding)return;const p=(now-start)/duration;setProgress(p);if(p>=1)complete();else raf=requestAnimationFrame(frame)};
  const begin=()=>{if(button.disabled||holding||completed)return;holding=true;start=performance.now();button.classList.add('is-holding');button.classList.remove('is-cancelling');raf=requestAnimationFrame(frame)};
  button.addEventListener('pointerdown',e=>{if(e.button===0){button.setPointerCapture?.(e.pointerId);begin()}});
  button.addEventListener('pointerup',()=>{if(holding)cancel()});button.addEventListener('pointercancel',cancel);button.addEventListener('pointerleave',()=>{if(holding)cancel()});
  button.addEventListener('click',e=>e.preventDefault());
  button.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();begin()}});
  button.addEventListener('keyup',e=>{if((e.key===' '||e.key==='Enter')&&holding){e.preventDefault();cancel()}});
});

// Pages légales : sommaire ouvert sur grand écran et replié sur mobile, section en cours surlignée, impression, copie du modèle.
{
  const toc=$('[data-legal-toc]');
  if(toc){
    const wide=matchMedia('(min-width:1000px)'); const sync=()=>{toc.open=wide.matches;}; sync(); wide.addEventListener?.('change',sync);
    const links=$$('a[href^="#"]',toc); const byId=new Map(links.map(a=>[a.getAttribute('href').slice(1),a]));
    links.forEach(a=>a.addEventListener('click',()=>{ if(!wide.matches) toc.open=false; }));
    if('IntersectionObserver' in window){
      const io=new IntersectionObserver(entries=>entries.forEach(e=>{ if(!e.isIntersecting) return; links.forEach(a=>a.removeAttribute('aria-current')); byId.get(e.target.id)?.setAttribute('aria-current','true'); }),{rootMargin:'-18% 0px -72% 0px'});
      byId.forEach((a,id)=>{ const s=document.getElementById(id); if(s) io.observe(s); });
    }
  }
  $$('[data-print]').forEach(b=>b.addEventListener('click',()=>window.print()));
  $$('[data-copy]').forEach(b=>b.addEventListener('click',async()=>{
    const t=document.getElementById(b.dataset.copy); if(!t) return;
    try{ await navigator.clipboard.writeText(t.innerText.trim()); b.textContent='Modèle copié'; }
    catch{ b.textContent='Copie impossible : sélectionnez le texte du modèle'; }
  }));
}

// Services (/services/) : sur téléphone, la barre « Demander un devis » suit le chapitre à l'écran (nom, prix, offre) et
// s'efface quand le bouton de ce chapitre est visible. Les ancres sont de vrais identifiants : rien à ouvrir.
const srv=$('[data-srv]');
if(srv){
  // Ancien paramètre ?expertise= : la page descend au bon endroit.
  const legacy={realisation:'realisation',direction:'direction-artistique',strategie:'strategie-de-marque'}[new URLSearchParams(location.search).get('expertise')];
  if(legacy&&!location.hash) document.getElementById(legacy)?.scrollIntoView({block:'start',behavior:'instant'});
  const chapters=$$('[data-srv-chapter]',srv), bar=$('[data-srv-bar]'), barName=$('[data-srv-bar-name]'), barPrice=$('[data-srv-bar-price]'), barGo=$('[data-srv-bar-go]');
  if(bar&&barName&&barPrice&&barGo){
    bar.hidden=false; let wait=0;
    const follow=()=>{
      wait=0; const y=innerHeight*.55, now=chapters.find(c=>{ const r=c.getBoundingClientRect(); return r.top<y&&r.bottom>y; });
      const go=now&&$('.srv-go',now).getBoundingClientRect();
      bar.classList.toggle('is-on',Boolean(now)&&!(go.top<innerHeight&&go.bottom>0));
      if(now&&barName.textContent!==now.dataset.name){ barName.textContent=now.dataset.name; barPrice.textContent=now.dataset.price; barGo.href=now.dataset.href; }
    };
    const queue=()=>{ wait||=requestAnimationFrame(follow); };
    addEventListener('scroll',queue,{passive:true}); addEventListener('resize',queue); follow();
  }
}

// Film (/films/<adresse>/) : lecture automatique muette en boucle ; le bouton active ou coupe le son.
// Un toucher sur l'image met en pause ou relance. Animations réduites : pas de lecture automatique, commandes natives.
{
  const video=$('[data-film]'), sound=$('[data-film-sound]');
  if(video&&sound){
    const paint=()=>{ const on=!video.muted; sound.setAttribute('aria-pressed',String(on)); sound.setAttribute('aria-label',on?'Couper le son':'Activer le son'); };
    // Arrivée depuis l'extrait d'une tuile (#t=12.3) : la lecture reprend au même instant.
    const at=Number((/^#t=(\d+(?:\.\d+)?)$/.exec(location.hash)||[])[1]);
    if(at>0) video.addEventListener('loadedmetadata',()=>{ try{ video.currentTime=Math.min(at,(video.duration||at)-0.1); }catch{} },{once:true});
    if(reduced){ video.removeAttribute('autoplay'); video.pause(); video.controls=true; }
    else video.play()?.catch(()=>{ video.controls=true; });
    sound.addEventListener('click',()=>{ video.muted=!video.muted; if(!video.muted&&video.paused) video.play()?.catch(()=>{}); paint(); });
    video.addEventListener('click',()=>{ if(video.controls) return; if(video.paused) video.play()?.catch(()=>{}); else video.pause(); });
    video.addEventListener('volumechange',paint);
    paint();
  }
}

// À propos : la lumière suit la souris ou le doigt sur le portrait. Sans WebGL, le portrait reste affiché, fondu dans le noir.
const light=$('[data-nolan-light]');
if(light){
  const img=$('img',light), canvas=$('canvas',light), title=$('h1',light);
  const start=()=>{
    const gl=canvas.getContext('webgl',{antialias:false,alpha:false,powerPreference:'low-power'});
    if(!gl||!img.naturalWidth) return;
    const prog=gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,`attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0,1);}`],[gl.FRAGMENT_SHADER,`precision highp float;varying vec2 u;uniform sampler2D F;uniform vec2 r;uniform vec2 l;uniform float t,on,ar;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 a=vec2(r.x/r.y,1.);vec2 q=vec2((u.x-.5)*a.x,u.y);vec2 uv=vec2(q.x/ar+.5,u.y);vec2 e=(uv-vec2(.5,.66))/vec2(.26,.24);float dp=exp(-dot(e,e))+.45*smoothstep(.55,.1,uv.y)*exp(-pow((uv.x-.5)/.42,4.));uv-=vec2((l.x-.5)*.022,(l.y-.6)*.012)*dp;
vec3 c=texture2D(F,clamp(uv,0.,1.)).rgb;float in_=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*smoothstep(0.,.13,uv.x)*smoothstep(1.,.87,uv.x)*smoothstep(0.,.3,uv.y);
float lx=(l.x-.5)*a.x;float ld=length((q-vec2(lx*.8,mix(.56,.72,l.y)))/vec2(.42,.62));float lit=.3+1.15*exp(-ld*ld);float side=1.+(q.x*lx>0.?1.:-1.)*min(abs(q.x)*abs(lx)*4.5,.42);
c*=in_*lit*side*on;c*=mix(vec3(1.),vec3(1.09,1.,.88),exp(-ld));
float y=1.12-u.y,cx=(q.x-lx*(.25+y*.75)),w=.025+y*.23;float b=exp(-pow(cx/w,2.))*(.26*exp(-y*1.5))*(.72+.45*ns(vec2(q.x*5.+t*.05,u.y*4.-t*.09)));vec2 g=q*46.+vec2(t*.18,-t*.32);float du=smoothstep(.986,1.,h(floor(g)))*smoothstep(.34,.0,length(fract(g)-.5))*exp(-pow(cx/(w*1.2),2.))*.55;
c+=(vec3(1.,.83,.64)*b+vec3(1.,.9,.75)*du*exp(-y*.9))*on;c+=(h(u*r+t)-.5)*.018;gl_FragColor=vec4(max(c,vec3(.018,.013,.01)),1.);}`]]){
      const sh=gl.createShader(type); gl.shaderSource(sh,code); gl.compileShader(sh); gl.attachShader(prog,sh);
    }
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const at=gl.getAttribLocation(prog,'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
    for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    const u=Object.fromEntries(['r','l','t','on','ar'].map(n=>[n,gl.getUniformLocation(prog,n)]));
    let x=.5,y=.6,tx=null,ty=.6,on=reduced?1:.25,last=0,raf=0,seen=false,lost=false;
    const draw=now=>{
      raf=0; if(lost) return;
      const dt=Math.min(.05,(now-last)/1000||0), t=now/1000; last=now;
      on+=(1-on)*Math.min(1,dt*1.8);
      x+=((tx??(reduced?.5:.5+Math.sin(t*.45)*.2))-x)*.05; y+=((tx===null?.6:ty)-y)*.05;
      const d=Math.min(devicePixelRatio||1,1.5), w=Math.round(canvas.clientWidth*d), h=Math.round(canvas.clientHeight*d);
      if(canvas.width!==w||canvas.height!==h){ canvas.width=w; canvas.height=h; }
      gl.viewport(0,0,w,h); gl.uniform2f(u.r,w,h); gl.uniform2f(u.l,x,y); gl.uniform1f(u.t,reduced?0:t%600); gl.uniform1f(u.on,on); gl.uniform1f(u.ar,img.naturalWidth/img.naturalHeight);
      gl.drawArrays(gl.TRIANGLES,0,3);
      title.style.setProperty('--x',`${x*100}%`);
      light.classList.add('is-lit');
      if(seen&&!reduced) raf=requestAnimationFrame(draw);
    };
    const go=()=>{ if(!raf) raf=requestAnimationFrame(draw); };
    if(!reduced){
      light.addEventListener('pointermove',e=>{ const b=canvas.getBoundingClientRect(); tx=(e.clientX-b.left)/b.width; ty=1-(e.clientY-b.top)/b.height; });
      for(const n of ['pointerleave','pointercancel']) light.addEventListener(n,()=>{ tx=null; });
    }
    canvas.addEventListener('webglcontextlost',()=>{ lost=true; light.classList.remove('is-lit'); });
    new IntersectionObserver(([e])=>{ seen=e.isIntersecting; if(seen){ last=performance.now(); go(); } }).observe(light);
    addEventListener('resize',go,{passive:true});
  };
  if(img.complete) start(); else img.addEventListener('load',start,{once:true});
}

startLoops();

/* À propos, « autour » et « Trois angles » : deux plans (décor, sujet) filmés par une caméra virtuelle : position, focale, mise au point et lumière séparées. */
if(document.querySelector('[data-camera]')) (() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mix = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = t => t * t * (3 - 2 * t);
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const FS = `#version 300 es
precision highp float;
in vec2 u; out vec4 o;
uniform sampler2D B, S, W;
uniform vec2 r, eB, cB, eS, cS, eW;
uniform float bB, bS, bW, aW, lB, lS, t, warm;
const float G = 2.399963;
vec4 lens(sampler2D T, vec2 c, vec2 e, float b) {
  if (b < .0006) return texture(T, c);
  vec2 px = vec2(b, b * r.x / r.y) * e;
  float lod = max(0., log2(b * e.x * float(textureSize(T, 0).x) / 2.6));
  vec4 s = vec4(0.); float n = 0.;
  for (int i = 0; i < 40; i++) {
    float f = float(i) + .5, d = sqrt(f / 40.);
    vec2 q = vec2(cos(f * G), sin(f * G)) * d;
    vec4 k = textureLod(T, c + q * px, lod);
    float w = 1. + 5. * pow(max(k.r, max(k.g, k.b)), 7.);
    s += k * w; n += w;
  }
  return s / n;
}
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
void main() {
  vec2 q = u - .5;
  vec3 c = lens(B, cB + q * eB, eB, bB).rgb * lB;
  c *= mix(vec3(1.), vec3(1.05, 1., .92), warm);
  if (aW > 0.) { vec4 w = lens(W, .5 + q * eW, eW, bW) * aW; c = c * (1. - w.a) + w.rgb; }
  vec2 p = cS + q * eS;
  vec4 s = lens(S, p, eS, bS);
  if (p.x < 0. || p.x > 1. || p.y < 0.) s = vec4(0.);
  c = c * (1. - s.a) + s.rgb * lS;
  c += (h(u * r + t) - .5) * .03;
  o = vec4(c, 1.);
}`;
  const VS = `#version 300 es
in vec2 p; out vec2 u; void main() { u = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0, 1); }`;

  async function scene(box, step, word) {
    const canvas = box.querySelector('canvas');
    // Rien n'est chargé tant que la section est loin.
    await new Promise(ok => new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); ok(); } }, { rootMargin: '900px' }).observe(canvas));
    const [a, b] = await Promise.all([load(box.dataset.back), load(box.dataset.front)]);
    const g = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!g) return;
    const P = g.createProgram();
    for (const [k, c] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const s = g.createShader(k); g.shaderSource(s, c); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(s)); g.attachShader(P, s); }
    g.linkProgram(P); g.useProgram(P);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const at = g.getAttribLocation(P, 'p'); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const T = [0, 1, 2].map(() => g.createTexture());
    const up = (n, im) => { g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, T[n]); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); };
    up(0, a); up(1, b); up(2, new ImageData(1, 1));
    const U = {}, u = n => U[n] ?? (U[n] = g.getUniformLocation(P, n));
    ['B', 'S', 'W'].forEach((n, i) => g.uniform1i(u(n), i));
    const ia = a.naturalWidth / a.naturalHeight, mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    let raf = 0, seen = false, last = 0, W = 0, H = 0, q = 1, slow = .016, born = 0; // q : baisse la définition si l'appareil peine
    let lost = false; canvas.addEventListener('webglcontextlost', () => { lost = true; canvas.classList.remove('is-on'); });
    if (!still && matchMedia('(hover: hover)').matches) {
      box.addEventListener('pointermove', e => { const q = box.getBoundingClientRect(); mouse.tx = (e.clientX - q.left) / q.width - .5; mouse.ty = (e.clientY - q.top) / q.height - .5; });
      box.addEventListener('pointerleave', () => { mouse.tx = mouse.ty = 0; });
    }
    const draw = now => {
      raf = 0; if (lost) return; const raw = (now - last) / 1000 || .016, dt = Math.min(.1, raw); last = now; if (!born) born = now;
      if (raw < .2) slow += (raw - slow) * .05; if (slow > .024 && q > .5 && now - born > 1500) { q -= .25; slow = .016; born = now; }
      const d = Math.min(devicePixelRatio || 1, 1.5) * q, w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
      if (!w) return;
      if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; if (word) up(2, word(w, h)); }
      mouse.x += (mouse.tx - mouse.x) * .06; mouse.y += (mouse.ty - mouse.y) * .06;
      const ca = canvas.clientWidth / canvas.clientHeight, ex = ca > ia ? 1 : ca / ia, ey = ca > ia ? ia / ca : 1;
      const s = step({ dt, t: now / 1000, mouse, mobile: innerWidth <= 820, still });
      const plane = (c, z) => { const x = ex / z, y = ey / z; return { e: [x, y], c: [cl(c[0], x / 2, 1 - x / 2), cl(c[1], y / 2, 1 - y / 2)] }; };
      const B = plane(s.bg, s.bgZoom), S = plane(s.fg, s.fgZoom);
      // Le sujet garde son décalage même au bord de l'image.
      const off = [s.fg[0] - s.bg[0], s.fg[1] - s.bg[1]];
      S.c = [B.c[0] + off[0] + (s.anchor[0] - B.c[0]) * (1 - s.bgZoom / s.fgZoom), B.c[1] + off[1] + (s.anchor[1] - B.c[1]) * (1 - s.bgZoom / s.fgZoom)];
      g.viewport(0, 0, w, h);
      g.uniform2f(u('r'), w, h); g.uniform2f(u('eB'), ...B.e); g.uniform2f(u('cB'), ...B.c); g.uniform2f(u('eS'), ...S.e); g.uniform2f(u('cS'), ...S.c);
      const wz = s.wordZoom || 1; g.uniform2f(u('eW'), 1 / wz, 1 / wz);
      for (const k of ['bB', 'bS', 'bW', 'aW', 'lB', 'lS', 'warm']) g.uniform1f(u(k), s[k] || 0);
      g.uniform1f(u('t'), still ? 0 : now / 1000 % 60);
      g.drawArrays(g.TRIANGLES, 0, 3);
      canvas.classList.add('is-on');
      if (seen && !still) go();
    };
    const go = () => { if (!raf) raf = requestAnimationFrame(draw); };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { last = performance.now(); go(); } }, { rootMargin: '80px' }).observe(canvas);
    addEventListener('resize', go, { passive: true });
    return go;
  }

  /* 25. La caméra recule, le décor arrive, puis la mise au point passe des mariés à ce qu'il y a autour. */
  const A = document.querySelector('[data-camera="autour"]');
  if (A) document.fonts.load('500 100px Yrsa').catch(() => {}).then(() => {
    let p = still ? 1 : 0;
    const word = (w, h) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), m = innerWidth <= 820;
      let f = 200; x.font = `500 ${f}px Yrsa, Georgia, serif`; if ('letterSpacing' in x) x.letterSpacing = `${-.045 * f}px`;
      f *= w * (m ? .93 : .86) / x.measureText('autour.').width; x.font = `500 ${f}px Yrsa, Georgia, serif`; if ('letterSpacing' in x) x.letterSpacing = `${-.045 * f}px`;
      x.fillStyle = '#CC460C'; x.textAlign = 'center'; x.fillText('autour.', w / 2, m ? h * .255 : Math.min(h * .45, f * .8)); return c;
    };
    return scene(A, ({ dt, mouse, mobile }) => {
      const r = A.querySelector('.cam-a__v').getBoundingClientRect(), q = still ? 1 : cl((innerHeight * .78 - r.top) / (innerHeight * .72));
      p += (q - p) * Math.min(1, dt * 4.5);
      const e = ease(p), k = ease(cl((p - .3) / .6)), an = mobile ? [.515, .5] : [.51, .56];
      return { bg: [an[0] + mouse.x * .012, an[1] + mouse.y * .008], bgZoom: mix(2.1, 1.03, e), fg: [an[0] + mouse.x * .045, an[1] + mouse.y * .02], fgZoom: mix(1.5, 1.06, e), anchor: [.51, .62],
        bB: mix(.03, 0, k), bS: 0, bW: mix(.035, 0, k), aW: ease(cl((p - .22) / .4)), wordZoom: mix(1.35, 1, e), lB: mix(.34, .9, ease(cl((p - .1) / .8))), lS: mix(.86, 1, e), warm: 1 };
    }, word);
  }).catch(() => {});

  /* 26. Une seule photo, trois cadrages : la caméra se déplace dans l'image. */
  const Z = document.querySelector('[data-camera="angles"]');
  if (Z) {
    const CUT = [
      { c: [.27, .4], z: 1.5, f: 1.62, bB: .011, bS: 0, lB: .62, lS: 1.25 },
      { c: [.5, .36], z: 1.02, f: 1.04, bB: 0, bS: 0, lB: 1, lS: 1 },
      { c: [.77, .43], z: 2.15, f: 2.6, bB: 0, bS: .02, lB: 1.08, lS: .7 }];
    const WIDE = { c: [.5, .4], z: 1.02, f: 1.04, bB: .02, bS: .02, lB: .35, lS: .5 };
    let n = 0, on = still; const cur = JSON.parse(JSON.stringify(still ? CUT[0] : WIDE)), V = {};
    const B = [...Z.querySelectorAll('button')], art = [...Z.querySelectorAll('article')];
    const pick = i => { n = i; on = true; art.forEach((a, k) => { a.classList.toggle('is-open', k === i); B[k].setAttribute('aria-expanded', k === i); }); wake?.(); };
    let wake; B.forEach((b, i) => { b.onclick = () => pick(i); });
    const spring = (k, to, dt, o = cur) => { const v = V[k] || 0, w = 3.6, x = o - to, m = (v + w * x) * dt, e = Math.exp(-w * dt); V[k] = (v - w * m) * e; return to + (x + m) * e; };
    scene(Z, ({ dt, mouse, t }) => {
      if (!on && Z.querySelector('.cam-b__v').getBoundingClientRect().top < innerHeight * .55) on = true;
      const T = on ? CUT[n] : WIDE;
      if (still) Object.assign(cur, JSON.parse(JSON.stringify(T)));
      else { for (const k of ['z', 'f', 'bB', 'bS', 'lB', 'lS']) cur[k] = spring(k, T[k], dt, cur[k]); for (const i of [0, 1]) cur.c[i] = spring('c' + i, T.c[i], dt, cur.c[i]); }
      const sway = still ? 0 : Math.sin(t * .35) * .006;
      return { bg: [cur.c[0] + sway + mouse.x * .015, cur.c[1] + mouse.y * .01], bgZoom: Math.max(1.02, cur.z), fg: [cur.c[0] + sway * 2.6 + mouse.x * .05, cur.c[1] + mouse.y * .02], fgZoom: Math.max(1.02, cur.f), anchor: [.27, .5],
        bB: Math.max(0, cur.bB), bS: Math.max(0, cur.bS), lB: cur.lB, lS: cur.lS };
    }).then(g => { wake = g; }).catch(() => {});
  }
})();
