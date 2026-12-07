// Films hébergés sur Cloudflare R2, servis par media.nolanarc.com (jamais dans le dépôt : Cloudflare Pages refuse
// les fichiers de plus de 25 Mo). Une page /films/<adresse>/ par film visible : lecture automatique muette, en boucle.
// Depuis l'admin (rubrique « Films »), Nolan renseigne le titre, l'adresse de la page, le nom du fichier vidéo et de
// l'image d'affiche envoyés dans le bucket. La version publiée (content/films.published.json, non versionné, écrit par
// tools/fetch-published.mjs) remplace la liste du code, vide par défaut.
import { readFileSync } from 'node:fs';

export const MEDIA_ORIGIN = 'https://media.nolanarc.com';
export const FILM_RATIOS = ['16/9', '9/16', '4/5', '1/1', '21/9'];
const FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Texte publié : jamais de tiret long, pas de caractère de contrôle.
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/\s+/g, ' ').trim().slice(0, max);

export const normalizeFilms = list => {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).map(f => ({
    title: clean(f?.title, 120),
    slug: String(f?.slug ?? '').trim().toLowerCase(),
    video: String(f?.video ?? '').trim(),
    poster: String(f?.poster ?? '').trim(),
    ratio: FILM_RATIOS.includes(f?.ratio) ? f.ratio : '16/9',
    visible: f?.visible !== false
  })).filter(f => f.title && SLUG.test(f.slug) && f.slug.length <= 80
    && FILE.test(f.video) && /\.(mp4|webm)$/i.test(f.video)
    && (!f.poster || (FILE.test(f.poster) && /\.(jpe?g|png|webp)$/i.test(f.poster)))
    && !seen.has(f.slug) && seen.add(f.slug));
};
export const mediaUrl = file => `${MEDIA_ORIGIN}/${encodeURIComponent(file)}`;

let published = null;
try { published = JSON.parse(readFileSync(new URL('./films.published.json', import.meta.url), 'utf8')).films; } catch {}
export const films = normalizeFilms(published).filter(f => f.visible);
