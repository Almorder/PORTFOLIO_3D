-- Cockpit : modèles de messages modifiables depuis l'admin (onglet Messages, arbres Clients et B2B).
-- tree : client ou partenaire ; category : regroupement libre ; position : ordre d'affichage.
-- Appliqué le 04/12/2026 (migration « crm_templates »). Administrateur uniquement, chaque modification tracée dans audit_log.
create table if not exists public.crm_templates (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  tree text not null default 'client' check (tree in ('client', 'partenaire')),
  category text not null default '' check (char_length(category) <= 80),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 8000),
  position integer not null default 0
);
create index if not exists crm_templates_tree_idx on public.crm_templates (tree, position);
alter table public.crm_templates enable row level security;
drop policy if exists "admin seulement" on public.crm_templates;
create policy "admin seulement" on public.crm_templates for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.crm_templates from anon, authenticated;
grant select, insert, update, delete on public.crm_templates to authenticated;
drop trigger if exists crm_templates_log on public.crm_templates;
create trigger crm_templates_log before insert or update or delete on public.crm_templates for each row execute function public.crm_touch_and_log();

-- Modèles de départ (textes validés par Nolan le 04/12/2026), ajoutés seulement si la table est vide.
insert into public.crm_templates (tree, category, position, title, body)
select * from (values
  ('client', 'Réponse à une demande', 10, $t$Réponse à une demande : photo$t$, $t$Hey, merci beaucoup pour votre message, et félicitations !
Pour vous répondre au mieux et organiser notre séance ensemble, est-ce que vous pouvez me donner ces quelques infos : la date du mariage, le lieu de la réception, le budget que vous pensez allouer à la photo.
Je sais qu'un mariage demande énormément d'énergie et d'organisation, et je pense que c'est rassurant d'être accompagné par un professionnel dès le début. Alors c'est volontiers que je vous offre mon aide : une séance de rencontre de 15 minutes pour faire connaissance, vous montrer comment je travaille et vous habituer à l'objectif avant le jour J.
Pour les photos, vous les recevrez le soir même.
Est-ce qu'il y a un week-end qui vous arrangerait ?
À très vite,
Nolan · nolanarc.com$t$),
  ('client', 'Réponse à une demande', 11, $t$Réponse à une demande : vidéo$t$, $t$Hey, merci beaucoup pour votre message, et félicitations !
Pour vous répondre au mieux et organiser notre séance ensemble, est-ce que vous pouvez me donner ces quelques infos : la date du mariage, le lieu de la réception, le budget que vous pensez allouer à la vidéo.
Je sais qu'un mariage demande énormément d'énergie et d'organisation, et je pense que c'est rassurant d'être accompagné par un professionnel dès le début. Alors c'est volontiers que je vous offre mon aide : une séance de rencontre de 15 minutes pour faire connaissance, vous montrer comment je travaille et vous habituer à l'objectif avant le jour J.
Vous recevrez le soir même un petit clip vidéo de la séance, et quelques photos.
Est-ce qu'il y a un week-end qui vous arrangerait ?
À très vite,
Nolan · nolanarc.com$t$),
  ('client', 'Réponse à une demande', 12, $t$Réponse à une demande : photo et vidéo$t$, $t$Hey, merci beaucoup pour votre message, et félicitations !
Pour vous répondre au mieux et organiser notre séance ensemble, est-ce que vous pouvez me donner ces quelques infos : la date du mariage, le lieu de la réception, le budget que vous pensez allouer à la photo et à la vidéo.
Je sais qu'un mariage demande énormément d'énergie et d'organisation, et je pense que c'est rassurant d'être accompagné par un professionnel dès le début. Alors c'est volontiers que je vous offre mon aide : une séance de rencontre de 15 minutes pour faire connaissance, vous montrer comment je travaille et vous habituer à l'objectif avant le jour J.
Pour les photos, vous les recevrez le soir même.
Est-ce qu'il y a un week-end qui vous arrangerait ?
À très vite,
Nolan · nolanarc.com$t$),
  ('client', 'Prospection', 20, $t$Prospection : séance découverte offerte (premier contact)$t$, $t$$t$),
  ('client', 'Prospection', 21, $t$Prospection : séance découverte offerte (déjà échangé)$t$, $t$$t$),
  ('client', 'Séance de rencontre', 30, $t$Relance J+2 après la séance$t$, $t$Hey [Prénom] ! Vous avez pu regarder vos photos de la séance ? J'ai adoré ce moment avec vous. Si vous voulez, on bloque votre date dès maintenant, je vous envoie le devis dans la foulée.$t$),
  ('partenaire', 'Premier contact', 10, $t$Partenaire : premier message$t$, $t$Bonjour [Prénom],
Je suis Nolan, vidéaste et photographe de mariage en Île-de-France. [Une phrase sur eux : ce qui vous distingue.]
Je cherche à travailler avec quelques [wedding planners / lieux] dont j'aime l'approche. Voici un extrait de mon dernier film de mariage : [lien du teaser].
Je propose à chaque couple une séance de rencontre offerte avant le jour J : ça rassure les mariés et ils arrivent détendus devant la caméra.
Seriez-vous d'accord pour un échange de 10 minutes cette semaine ?
Nolan · nolanarc.com$t$),
  ('partenaire', 'Relances', 20, $t$Partenaire : relance J+3$t$, $t$Bonjour [Prénom], je me permets de revenir vers vous au sujet de mon message de la semaine dernière. Je serais ravi d'échanger 10 minutes avec vous quand vous aurez un moment. Belle journée, Nolan$t$),
  ('partenaire', 'Relances', 21, $t$Partenaire : relance J+7 (dernière)$t$, $t$Bonjour [Prénom], dernier petit message de ma part : si un jour un de vos couples cherche un vidéaste ou un photographe, je reste disponible, et la séance de rencontre est toujours offerte. Au plaisir, Nolan$t$)
) as v(tree, category, position, title, body)
where not exists (select 1 from public.crm_templates);
