// Essai (29/12) : accueil « L'arc du jour ». Page à part, absente du plan du site et des moteurs ; l'accueil n'est pas touché.
// Chaque plan garde son format et se pose là où serait le soleil à ce moment-là. On passe de l'un à l'autre par une coupe nette.
// Les deux couleurs de chaque plan (fond, mot) sont prélevées dans la photo.
import { head, header, footer } from './components.mjs';
import { projects } from '../content/projects.mjs';
import { testimonials } from '../content/testimonials.mjs';

const site='/assets/photo/site/', bol=projects.find(p=>p.slug==='le-bol-den-face');
const shots=[
  { moment:'Matin', src:bol.posterFile, fallback:bol.poster, w:1280, h:720, t:.06, field:'#ebedce', word:'#7e4d2f', title:'Le bol d’en face', kind:'Court métrage', href:'/projet/le-bol-den-face/', alt:'Un jeune homme boit dans un bol, près d’une fenêtre voilée' },
  { moment:'Midi', src:'/assets/video/services-mariage-hd.webp', video:'/assets/video/services-mariage-hd.mp4', w:1920, h:1080, t:.32, field:'#445a5d', word:'#edfdfd', title:'Nawel & Yanis', kind:'Teaser de mariage', href:'/films/teaser-mariage/', alt:'Les mariés front contre front devant les arches de pierre du château' },
  { moment:'Midi', src:site+'8647b0c1-cef2-4be9-af62-29e5b2a74dfc.webp', w:600, h:900, t:.44, field:'#d3e9f4', word:'#53452d', title:'Mariage sur la Seine', kind:'Photographie', href:'/services/#mariage', alt:'Les mariés à table sur un bateau, sur la Seine' },
  { moment:'Après-midi', src:site+'a74be009-8084-4cb5-9b12-951358335689.webp', w:540, h:960, t:.57, field:'#51622a', word:'#eddfda', title:'Polestar 3', kind:'Vidéo verticale', href:'/work/', alt:'La Polestar 3, porte ouverte, sur une allée bordée d’arbres' },
  { moment:'Soir', src:site+'295cd014-ab79-40e0-8b3d-30b25a8bd3fc.webp', w:900, h:1600, t:.7, field:'#edc779', word:'#493017', title:'Demande en mariage sur la Seine', kind:'Photographie', href:'/services/#demande-en-mariage', alt:'Un couple s’embrasse sur la Seine, le soleil couchant derrière lui' },
  { moment:'Soir', src:site+'394b1b4d-1363-4f11-990e-eae9aff6c78c.webp', w:1600, h:1067, t:.8, field:'#536976', word:'#eaeae8', title:'Demande sur un toit de Paris', kind:'Photographie', href:'/services/#demande-en-mariage', alt:'Un grand cœur de fleurs blanches sur un toit, la tour Eiffel au loin' },
  { moment:'Nuit', src:site+'de70a9e4-0168-42bf-b288-e313a901468d.webp', w:1080, h:678, t:.88, field:'#0d121b', word:'#db7f13', title:'La bague', kind:'Demande en mariage', href:'/services/#demande-en-mariage', alt:'Il lui passe la bague au doigt, la tour Eiffel illuminée derrière eux' },
  { moment:'Nuit', src:site+'ebb24c9d-3e84-4328-93eb-e67ec4701785.webp', w:1080, h:1350, t:.95, field:'#412e21', word:'#ebae62', title:'Paysages', kind:'Photographie', href:'/projet/paysages/', alt:'Un lustre de cristal allumé' },
];
const img=(s,extra='')=>`<img src="${s.src}" alt="${s.alt}" width="${s.w}" height="${s.h}" decoding="async"${s.fallback?` onerror="this.onerror=null;this.src='${s.fallback}'"`:''}${extra}>`;

export function essaiArcPage(){
  const q=testimonials[0];
  return head({ title:'Essai, L’arc du jour | Nolan Arc', description:'Page d’essai.', path:'/essai-arc/', robots:'noindex,nofollow', bodyClass:'page-fabrica page-v17 page-arc' }).replace('</head>','<link rel="stylesheet" href="/assets/essai/arc.css"></head>') + header('/essai-arc/') + `<main id="main-content" class="arc">
  <section class="arc-open">
    <img src="${site}4f82a45b-72d5-4d11-a54a-0baae8210e52.webp" alt="Le lac Léman, très pâle, au lever du jour" width="1600" height="1067" fetchpriority="high">
    <div><h1><span>Une journée,</span> <span>vue par Nolan.</span></h1><p>Je filme des mariages, des marques et des histoires. <a href="/services/#mariage">Vous vous mariez ?</a></p></div>
  </section>
  <section class="arc-day" data-arc aria-label="Une journée en huit plans" style="--n:${shots.length}">
    <div class="arc-stage">${shots.map((s,i)=>`
      <article class="arc-shot" data-shot style="--t:${s.t};--r:${(s.w/s.h).toFixed(4)};--field:${s.field};--word:${s.word}">
        <h2>${s.moment}</h2>
        <a href="${s.href}">${s.video?`<video src="${s.video}" poster="${s.src}" width="${s.w}" height="${s.h}" muted loop playsinline preload="none" aria-label="${s.alt}"></video>`:img(s,i>1?' loading="lazy"':'')}<span><b>${s.title}</b>${s.kind}</span></a>
      </article>`).join('')}
    </div>
  </section>
  <section class="arc-all" data-arc-all aria-labelledby="arc-all-title">
    <div class="arc-all__stage">
      <ol>${shots.map((s,i)=>`<li style="--t:${(i/(shots.length-1)).toFixed(3)};--r:${(s.w/s.h).toFixed(4)}"><a href="${s.href}" aria-label="${s.title}, ${s.kind}">${img(s,' loading="lazy"')}</a></li>`).join('')}</ol>
      <div><h2 id="arc-all-title">C’est ça, un arc.</h2><p>Le vôtre commence quand ?</p><a class="arc-btn" href="/contact/">Raconter mon projet</a><a class="arc-link" href="/work/">Voir tout le Work</a></div>
    </div>
  </section>
  <section class="v17-about-hero nl-hero" id="nolan" data-nolan-light>
    <figure class="v17-about-portrait"><img src="/assets/nolan-portrait.jpg" alt="Portrait de Nolan Ribeiro" width="1023" height="1537" data-nolan-portrait><canvas aria-hidden="true"></canvas></figure>
    <h2 class="arc-name">Je m’appelle Nolan.</h2>
    <blockquote class="arc-quote"><p>« ${q.quote} »</p><footer>${q.name}, ${q.role}</footer></blockquote>
  </section>
</main>` + footer().replace('</body>','<script src="/assets/essai/arc.js" defer></script></body>');
}
