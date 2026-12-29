// Essai « L'arc du jour » : le défilement choisit le plan, comme une tête de lecture. Aucune animation : des coupes.
(()=>{
  const day=document.querySelector('[data-arc]'), all=document.querySelector('[data-arc-all]'); if(!day||!all) return;
  const shots=[...day.querySelectorAll('[data-shot]')], dots=[...all.querySelectorAll('li')], still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  shots.forEach(s=>{ const w=s.querySelector('h2').textContent; if(w.length>6) s.dataset.long=''; if(parseFloat(s.style.getPropertyValue('--t'))<.5) s.classList.add('arc-shot--late'); });
  let on=-1, shown=-1, raf=0;
  const read=()=>{
    raf=0;
    const h=innerHeight, d=day.getBoundingClientRect(), a=all.getBoundingClientRect();
    const p=Math.max(0,Math.min(.9999,-d.top/(d.height-h))), i=Math.floor(p*shots.length);
    if(i!==on){ on=i; shots.forEach((s,k)=>s.classList.toggle('is-on',k===i)); shots.forEach((s,k)=>{ const v=s.querySelector('video'); if(!v) return; if(k===i&&!still) v.play().catch(()=>{}); else v.pause(); }); }
    const q=Math.max(0,Math.min(1,(h*.35-a.top)/((a.height-h)*.72))), n=Math.round(q*dots.length);
    if(n!==shown){ shown=n; dots.forEach((x,k)=>x.classList.toggle('is-on',k<n)); all.classList.toggle('is-done',n===dots.length); }
  };
  const ask=()=>{ raf||=requestAnimationFrame(read); };
  addEventListener('scroll',ask,{passive:true}); addEventListener('resize',ask,{passive:true}); read();
  new IntersectionObserver(([e],io)=>{ if(e.isIntersecting){ io.disconnect(); day.querySelectorAll('video').forEach(v=>v.preload='auto'); day.querySelectorAll('img').forEach(i=>i.loading='eager'); all.querySelectorAll('img').forEach(i=>i.loading='eager'); } },{rootMargin:'100% 0px'}).observe(day);
})();
