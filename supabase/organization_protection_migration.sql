-- ============================================================
-- Skydd för organisationer (kundföretag)
-- Kör i Supabase SQL Editor. Säkert att köra flera gånger.
--
-- 1. Raderingsskydd: ALLA företag, befintliga och nya, är skyddade
--    mot borttagning. Att ta bort ett företag kräver två steg, så det
--    aldrig kan hända av misstag (inte heller i SQL Editor):
--
--      UPDATE organizations SET delete_protected = false WHERE id = '<id>';
--      DELETE FROM organizations WHERE id = '<id>';
--
--    Skyddet kan bara låsas upp här i SQL Editor (eller av servern),
--    aldrig av en inloggad användare i appen.
--
-- 2. Kommersiella fält: plan, max_users, max_machines, products och
--    delete_protected kan bara ändras av FleetOS (superadmin-panelen
--    via servern, eller SQL Editor). Tidigare kunde ett kundföretags
--    admin ändra sin egen plan och sina gränser direkt mot databasen.
--    Övriga företagsuppgifter (namn, adress, villkor …) ändras som förut.
-- ============================================================


-- 1. Raderingsskydd
ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS delete_protected BOOLEAN NOT NULL DEFAULT TRUE;

CREATE OR REPLACE FUNCTION prevent_protected_org_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.delete_protected THEN
    RAISE EXCEPTION 'Företaget "%" är skyddat mot borttagning. Ska det verkligen bort, lås upp först: UPDATE organizations SET delete_protected = false WHERE id = ''%'';',
      OLD.name, OLD.id
      USING ERRCODE = '42501';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS prevent_protected_org_delete_trigger ON organizations;
CREATE TRIGGER prevent_protected_org_delete_trigger
  BEFORE DELETE ON organizations
  FOR EACH ROW EXECUTE FUNCTION prevent_protected_org_delete();


-- 2. Kommersiella fält får inte ändras av inloggade användare i appen.
--    Samma mönster som protect_profile_fields: värdet behålls tyst.
--    Anrop utan inloggning i appen (SQL Editor) och service_role
--    (superadmin-panelen via servern) får ändra.
CREATE OR REPLACE FUNCTION protect_org_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(auth.role(), '') IN ('authenticated', 'anon') THEN
    NEW.plan             := OLD.plan;
    NEW.max_users        := OLD.max_users;
    NEW.max_machines     := OLD.max_machines;
    NEW.products         := OLD.products;
    NEW.delete_protected := OLD.delete_protected;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_org_fields_trigger ON organizations;
CREATE TRIGGER protect_org_fields_trigger
  BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION protect_org_fields();


-- 3. Loggen får inte hindra att ett (upplåst) företag tas bort.
--    audit_log.actor_organization_id ("agerade från företag") pekade på
--    organizations utan ON DELETE, så en enda loggrad stoppade borttagningen.
--    Nu blir fältet tomt i stället; loggraden ligger kvar.
DO $$
DECLARE
  v_con TEXT;
BEGIN
  SELECT c.conname INTO v_con
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
   WHERE c.conrelid = 'public.audit_log'::regclass AND c.contype = 'f'
     AND a.attname = 'actor_organization_id';
  IF v_con IS NOT NULL THEN
    EXECUTE format('ALTER TABLE audit_log DROP CONSTRAINT %I', v_con);
  END IF;
  ALTER TABLE audit_log
    ADD CONSTRAINT audit_log_actor_organization_id_fkey
    FOREIGN KEY (actor_organization_id) REFERENCES organizations(id) ON DELETE SET NULL;
END $$;


-- VERIFIERING: alla företag ska ha delete_protected = true
SELECT name, delete_protected FROM organizations ORDER BY created_at;
