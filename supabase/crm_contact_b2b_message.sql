-- Message B2B personnalisé par partenaire (déjà appliqué en production le 09/12/2026, migration crm_contact_b2b_message).
-- Rempli par Claude à l'ajout d'un partenaire : salutation (« Bonjour <Prénom>, » si le prénom est certain,
-- sinon « Bonjour à l'équipe de <Entreprise>, ») et phrase de personnalisation, le reste du modèle mot pour mot.
-- L'admin (Cockpit → B2B) copie ce texte tel quel ; s'il est vide, il retombe sur le modèle « premier message ».
alter table public.crm_contacts add column if not exists b2b_message text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'crm_contacts_b2b_message_check') then
    alter table public.crm_contacts add constraint crm_contacts_b2b_message_check check (b2b_message is null or char_length(b2b_message) <= 6000);
  end if;
end $$;
