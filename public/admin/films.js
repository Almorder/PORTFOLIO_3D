// Admin Nolan Arc : films hébergés sur Cloudflare R2 (media.nolanarc.com). Chaque film a sa page /films/<adresse>/.
// Le fichier vidéo et l'image d'affiche s'envoient dans le bucket R2 (tableau de bord Cloudflare) ; ici, on écrit
// seulement leurs noms. « Enregistrer et publier » met la page en ligne (tools/fetch-published.mjs vérifie que la
// vidéo répond avant de créer la page). Tout passe par textContent : aucune donnée injectée en HTML.
(() => {
  const MEDIA = 'https://media.nolanarc.com/';
  const RATIOS = [['16/9', 'Horizontal 16:9'], ['9/16', 'Vertical 9:16'], ['4/5', 'Portrait 4:5'], ['1/1', 'Carré 1:1'], ['21/9', 'Cinéma 21:9']];
  const FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/;
  const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const slugify = v => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  const migrate = f => ({ title: f?.title || '', slug: f?.slug || '', video: f?.video || '', poster: f?.poster || '', ratio: RATIOS.some(([r]) => r === f?.ratio) ? f.ratio : '16/9', visible: f?.visible !== false });

  window.NolanFilms = ({ el, button, say, heading, getDraft, saveDraft, publish, setDirty }) => {
    let model = null, redraw = () => {};
    const open = new Set();
    const reset = () => { const d = getDraft(); model = Array.isArray(d) ? d.map(migrate) : []; };
    const touch = () => { setDirty(true); say('Modifications non enregistrées.', 'warn'); };
    const fk = (i, f) => `fm-${i}-${f}`;

    const problemOf = (f, i) => {
      f.title = String(f.title).replace(/\s*[\u2014\u2013]\s*/g, ', ').trim();
      if (!f.title) return [fk(i, 'title'), 'écris le titre'];
      if (!f.slug) f.slug = slugify(f.title);
      if (!SLUG.test(f.slug)) return [fk(i, 'slug'), 'l’adresse ne contient que des minuscules, des chiffres et des tirets (ex. teaser-mariage)'];
      if (model.some((g, j) => j !== i && g.slug === f.slug)) return [fk(i, 'slug'), 'cette adresse est déjà prise par un autre film'];
      if (!FILE.test(f.video) || !/\.(mp4|webm)$/i.test(f.video)) return [fk(i, 'video'), 'le fichier vidéo est un nom de fichier .mp4 ou .webm, sans espace (ex. teaser-mariage.mp4)'];
      if (f.poster && (!FILE.test(f.poster) || !/\.(jpe?g|png|webp)$/i.test(f.poster))) return [fk(i, 'poster'), 'l’affiche est un nom de fichier .jpg, .png ou .webp, sans espace'];
      return null;
    };
    const persist = async () => {
      for (const [i, f] of model.entries()) {
        const bad = problemOf(f, i);
        if (bad) { open.add(i); redraw(); const n = document.querySelector(`[data-focus-key="${bad[0]}"]`); n?.setAttribute('aria-invalid', 'true'); n?.focus(); say(`Film ${i + 1} : ${bad[1]}.`, 'error'); return false; }
      }
      say('Enregistrement…');
      const { error } = await saveDraft(model);
      if (error) { say(`Enregistrement impossible : ${error.message}`, 'error'); return false; }
      setDirty(false); reset(); redraw();
      say('Films enregistrés. « Enregistrer et publier » les met en ligne.', 'ok');
      return true;
    };

    const field = (labelText, input) => el('label', { className: 'admin-field' }, [el('span', { textContent: labelText }), input]);
    const text = (f, prop, i, max) => {
      const input = el('input', { type: 'text', className: 'admin-input', value: String(f[prop] ?? '') });
      input.maxLength = max; input.dataset.focusKey = fk(i, prop); input.autocomplete = 'off'; input.spellcheck = prop === 'title';
      input.addEventListener('input', () => { f[prop] = input.value.trim(); input.removeAttribute('aria-invalid'); touch(); });
      return input;
    };
    const fileLink = name => (name && FILE.test(name) ? el('a', { href: MEDIA + encodeURIComponent(name), target: '_blank', rel: 'noopener', className: 'ph-help', textContent: `${MEDIA.replace('https://', '')}${name} ↗` }) : null);

    const item = (f, i) => {
      const n = i + 1, name = f.title || `Film ${n}`;
      const details = el('details', { className: 'admin-item pj-card' });
      details.open = open.has(i);
      details.addEventListener('toggle', () => { if (details.open) open.add(i); else open.delete(i); });
      const ratio = el('select', { className: 'admin-input' }, RATIOS.map(([v, l]) => el('option', { value: v, textContent: l, selected: v === f.ratio })));
      ratio.dataset.focusKey = fk(i, 'ratio');
      ratio.addEventListener('change', () => { f.ratio = ratio.value; touch(); });
      const visible = el('input', { type: 'checkbox', checked: f.visible });
      visible.dataset.focusKey = fk(i, 'visible');
      visible.addEventListener('change', () => { f.visible = visible.checked; touch(); redraw(); });
      const del = button('Supprimer', 'admin-mini', () => {
        if (del.dataset.armed !== '1') { del.dataset.armed = '1'; del.textContent = 'Confirmer la suppression'; return; }
        model.splice(i, 1); open.clear(); touch(); redraw();
      }, `Supprimer le film ${name}`);
      del.dataset.focusKey = fk(i, 'del');
      const page = f.slug && SLUG.test(f.slug) ? el('a', { href: `/films/${f.slug}/`, target: '_blank', rel: 'noopener', className: 'admin-mini', textContent: `nolanarc.com/films/${f.slug}/ ↗` }) : null;
      details.append(
        el('summary', {}, [el('span', { textContent: `${n} · ${name}` }), el('small', { className: `pj-status${f.visible ? '' : ' is-off'}`, textContent: f.visible ? 'Visible' : 'Masqué' })]),
        el('div', { className: 'pj-grid' }, [field('Titre', text(f, 'title', i, 120)), field('Adresse de la page', text(f, 'slug', i, 80))]),
        el('div', { className: 'pj-grid' }, [
          el('div', {}, [field('Fichier vidéo', text(f, 'video', i, 120)), fileLink(f.video)].filter(Boolean)),
          el('div', {}, [field('Image d’affiche', text(f, 'poster', i, 120)), fileLink(f.poster)].filter(Boolean))
        ]),
        field('Format', ratio),
        el('div', { className: 'ph-card__checks' }, [el('label', { className: 'admin-field admin-field--check' }, [visible, el('span', { textContent: 'Visible sur le site' })])]),
        el('div', { className: 'admin-tools' }, [page, del].filter(Boolean))
      );
      return details;
    };

    const render = () => {
      const head = el('div', { className: 'admin-bar' }, [heading('Films')]);
      const save = button('Enregistrer', 'admin-button', () => persist());
      const live = button('Enregistrer et publier', 'admin-button admin-button--ember', async () => { live.disabled = true; if (await persist()) await publish('Films'); live.disabled = false; });
      head.append(el('div', { className: 'admin-row' }, [save, live]));
      const add = button('+ Ajouter un film', 'admin-button', () => { model.push(migrate({})); open.add(model.length - 1); touch(); redraw(); document.querySelector(`[data-focus-key="${fk(model.length - 1, 'title')}"]`)?.focus(); });
      return [head, el('div', { className: 'pj-list' }, model.map(item)), add];
    };
    const view = () => {
      if (!model) reset();
      const box = el('div', { className: 'pj-admin' });
      redraw = () => { const f = document.activeElement?.dataset?.focusKey; box.replaceChildren(...render()); if (f) box.querySelector(`[data-focus-key="${f}"]`)?.focus(); };
      redraw();
      return box;
    };
    return { view, reset: () => { model = null; } };
  };
})();
