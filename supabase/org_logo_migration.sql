-- Företagets logotyp, som visas uppe i baren i FleetOS för alla i organisationen.
-- Kör i Supabase SQL Editor. Säker att köra flera gånger.

-- 1. Var loggan finns. Sätts bara via /api/org-logo (admin i organisationen),
--    och appen visar bara adresser som pekar på bucketen nedan.
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- 2. Publik bucket: en logga är inte hemlig, och en publik adress kan cachas
--    och senare användas i PDF:er och mejl. Uppladdning och borttagning sker
--    bara via API:t med service role, så inga skrivpolicys behövs. Ingen
--    SELECT-policy heller: filerna nås via sin publika adress, men går inte
--    att lista.
INSERT INTO storage.buckets (id, name, public)
VALUES ('org-logos', 'org-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Kontroll: ska visa kolumnen och bucketen.
SELECT
  (SELECT COUNT(*) FROM information_schema.columns
    WHERE table_name = 'organizations' AND column_name = 'logo_url') AS logo_kolumn,
  (SELECT public FROM storage.buckets WHERE id = 'org-logos') AS bucket_publik;
