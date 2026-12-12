-- Supports d'une séquence : ce qui sert à les rédiger, puis la fiche relue par l'enseignant.
-- Table existante : RLS « for all using (auth.uid() = user_id) » et droits Data API déjà en place.
alter table public.diff_sequences
  add column if not exists contexte jsonb,   -- { chapitre, criteres, choix, bloom, au }
  add column if not exists supports jsonb;   -- { fiche, verification, alertes, faitsVerifies }
