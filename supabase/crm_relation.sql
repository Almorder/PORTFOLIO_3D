-- Cockpit : relation commerciale des contacts (onglets Clients et B2B de l'admin).
-- client = achète les prestations (couples, particuliers, marques clientes) ;
-- partenaire = prescripteur B2B (wedding planners, lieux de réception, agences).
-- Appliqué le 04/12/2026 (migration « crm_relation »). RLS inchangée : les politiques existantes de crm_contacts et crm_deals s'appliquent.
alter table public.crm_contacts
  add column if not exists relation text not null default 'client';
alter table public.crm_contacts drop constraint if exists crm_contacts_relation_check;
alter table public.crm_contacts
  add constraint crm_contacts_relation_check check (relation in ('client', 'partenaire'));
create index if not exists crm_contacts_relation_idx on public.crm_contacts (relation);

-- Étapes du pipeline B2B (contacte, discussion, partenaire) ajoutées aux étapes clients ; nouveau et perdu sont communes.
alter table public.crm_deals drop constraint if exists crm_deals_stage_check;
alter table public.crm_deals
  add constraint crm_deals_stage_check check (stage in ('nouveau', 'qualifie', 'devis', 'signe', 'production', 'livre', 'paye', 'perdu', 'contacte', 'discussion', 'partenaire'));
