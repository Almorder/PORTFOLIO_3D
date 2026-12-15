-- Tags des partenaires B2B (colonne déjà créée en production le 15/12/2026 par la conversation Business / Pilotage).
-- Vocabulaire : Wedding planner, Lieu de réception, Château, Domaine, Ferme, Salle, Musique, mariages.net, Bridebook, Instagram connu.
alter table public.crm_contacts add column if not exists tags text[] not null default '{}';
