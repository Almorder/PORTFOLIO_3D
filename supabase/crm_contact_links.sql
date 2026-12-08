-- Cockpit : liens de contact d'une fiche (onglet B2B surtout) : profil Instagram, site, page ou formulaire de contact.
-- Appliqué le 08/12/2026 (migration « crm_contact_links »). RLS inchangée.
alter table public.crm_contacts
  add column if not exists instagram text,
  add column if not exists website text,
  add column if not exists contact_url text;
alter table public.crm_contacts drop constraint if exists crm_contacts_links_check;
alter table public.crm_contacts add constraint crm_contacts_links_check check (
  (instagram is null or (char_length(instagram) <= 300 and instagram ~ '^https://'))
  and (website is null or (char_length(website) <= 300 and website ~ '^https?://'))
  and (contact_url is null or (char_length(contact_url) <= 300 and contact_url ~ '^https?://'))
);
-- Reprise des 20 partenaires du 04/12 : « Contacter : <url> » → contact_url (sinon l'URL après « Source : »),
-- « Instagram : <url> » → instagram. Les notes restent intactes.
update public.crm_contacts set
  contact_url = coalesce(contact_url, substring(notes from 'Contacter\s*:\s*(https?://[^\s·]+)'), substring(notes from 'Source\s*:\s*(https?://[^\s·]+)')),
  instagram = coalesce(instagram, substring(notes from 'Instagram\s*:\s*(https://[^\s·]+)'))
where relation = 'partenaire';
