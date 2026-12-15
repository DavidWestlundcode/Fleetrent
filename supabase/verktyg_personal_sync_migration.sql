-- ============================================================
-- FleetOS Verktyg – alla användare med inloggning finns under Personal
-- Kör i Supabase SQL Editor (Dashboard → SQL Editor → New query).
-- Säkert att köra flera gånger (CREATE OR REPLACE / DROP TRIGGER IF EXISTS).
--
-- Tidigare var Personal och användarna två separata listor: den som
-- lades till under Inställningar → Användare syntes inte under Personal
-- förrän någon lade upp personen där också och kopplade kontot.
-- Nu sköter databasen det:
--   * Får ett konto tillgång till ett företag med verktygsregistret
--     (organization_members) finns det direkt en person kopplad till
--     kontot. Finns personen redan upplagd utan inloggning, med samma
--     e-post eller exakt samma namn, kopplas den i stället för att en
--     dubblett skapas.
--   * Byter kontot namn byter personen namn, och tvärtom.
--   * Tas kontot bort från företaget finns personen och historiken
--     kvar, men utan inloggning.
--   * FleetOS egna superadmins räknas inte som kundens personal.
-- Personer utan inloggning går fortfarande att lägga upp under Personal.
-- ============================================================


-- ------------------------------------------------------------
-- 1. Namnet ett konto visas med: profilens namn, annars det som står
--    före @ i e-posten ("johan.nyberg" blir "Johan Nyberg").
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION verktyg__kontonamn(p_full_name TEXT, p_email TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(
    NULLIF(btrim(p_full_name), ''),
    NULLIF(btrim(initcap(regexp_replace(split_part(COALESCE(p_email, ''), '@', 1), '[._-]+', ' ', 'g'))), ''),
    'Användare'
  );
$$;


-- ------------------------------------------------------------
-- 2. Se till att ett konto har en person i ett företag.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION verktyg__synka_person(p_user UUID, p_org UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
  v_name  TEXT;
  v_match UUID;
BEGIN
  IF p_user IS NULL OR p_org IS NULL THEN RETURN; END IF;
  -- Bara företag som har verktygsregistret.
  IF NOT EXISTS (SELECT 1 FROM organizations WHERE id = p_org AND 'verktyg' = ANY (products)) THEN RETURN; END IF;
  -- FleetOS egna superadmins hör inte till kundens personal.
  IF EXISTS (SELECT 1 FROM profiles WHERE id = p_user AND COALESCE(is_super_admin, FALSE)) THEN RETURN; END IF;
  -- Redan kopplad, aktiv eller inaktiverad: inget att göra.
  IF EXISTS (SELECT 1 FROM tool_people WHERE organization_id = p_org AND user_id = p_user) THEN RETURN; END IF;

  SELECT lower(btrim(email)) INTO v_email FROM auth.users WHERE id = p_user;
  SELECT verktyg__kontonamn(full_name, v_email) INTO v_name FROM profiles WHERE id = p_user;
  v_name := COALESCE(v_name, verktyg__kontonamn(NULL, v_email));

  -- Personen kan redan vara upplagd utan inloggning. Koppla den i stället
  -- för att skapa en dubblett: först på e-post, annars på exakt samma namn.
  -- Bara när träffen är entydig.
  IF v_email IS NOT NULL AND v_email <> '' THEN
    SELECT CASE WHEN count(*) = 1 THEN (array_agg(id))[1] END INTO v_match
      FROM tool_people
     WHERE organization_id = p_org AND user_id IS NULL AND lower(btrim(email)) = v_email;
  END IF;
  IF v_match IS NULL THEN
    SELECT CASE WHEN count(*) = 1 THEN (array_agg(id))[1] END INTO v_match
      FROM tool_people
     WHERE organization_id = p_org AND user_id IS NULL AND active AND lower(btrim(name)) = lower(v_name);
  END IF;

  IF v_match IS NOT NULL THEN
    UPDATE tool_people
       SET user_id = p_user,
           email = CASE WHEN btrim(email) = '' THEN COALESCE(v_email, '') ELSE email END
     WHERE id = v_match;
  ELSE
    INSERT INTO tool_people (organization_id, name, email, user_id)
    VALUES (p_org, v_name, COALESCE(v_email, ''), p_user)
    ON CONFLICT DO NOTHING;
  END IF;
END;
$$;

-- Bara triggrarna nedan får anropa den, inte appen.
REVOKE ALL ON FUNCTION verktyg__synka_person(UUID, UUID) FROM PUBLIC;
DO $$ BEGIN
  REVOKE ALL ON FUNCTION verktyg__synka_person(UUID, UUID) FROM anon, authenticated;
EXCEPTION WHEN undefined_object THEN NULL; END $$;


-- ------------------------------------------------------------
-- 3. Konto läggs till i / tas bort från ett företag.
--    Fel här får ALDRIG stoppa att ett konto skapas, därför fångas de.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION verktyg__medlem_personal()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    BEGIN
      PERFORM verktyg__synka_person(NEW.user_id, NEW.organization_id);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'verktyg__medlem_personal (insert): %', SQLERRM;
    END;
    RETURN NEW;
  END IF;

  -- Kontot har tagits bort från företaget. Personen och historiken finns
  -- kvar men utan inloggning. Har personen inga verktyg ute och kör ingen
  -- bil inaktiveras den också.
  BEGIN
    UPDATE tool_people p
       SET user_id = NULL,
           active = p.active AND (
             EXISTS (SELECT 1 FROM tools t WHERE t.holder_id = p.id AND t.status IN ('ute', 'saknas') AND t.archived_at IS NULL)
             OR EXISTS (SELECT 1 FROM tool_locations l WHERE l.driver_id = p.id AND l.active)
           )
     WHERE p.organization_id = OLD.organization_id AND p.user_id = OLD.user_id;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'verktyg__medlem_personal (delete): %', SQLERRM;
  END;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS verktyg_medlem_personal ON organization_members;
CREATE TRIGGER verktyg_medlem_personal
  AFTER INSERT OR DELETE ON organization_members
  FOR EACH ROW EXECUTE FUNCTION verktyg__medlem_personal();


-- ------------------------------------------------------------
-- 4. Kontot byter namn → personen byter namn.
--    Bara personer som fortfarande heter som kontot gjorde, så att ett
--    namn som förrådet har skrivit själv inte skrivs över.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION verktyg__profil_namn()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
BEGIN
  IF NULLIF(btrim(NEW.full_name), '') IS NULL
     OR NULLIF(btrim(NEW.full_name), '') IS NOT DISTINCT FROM NULLIF(btrim(OLD.full_name), '') THEN
    RETURN NEW;
  END IF;
  BEGIN
    SELECT lower(btrim(email)) INTO v_email FROM auth.users WHERE id = NEW.id;
    UPDATE tool_people
       SET name = btrim(NEW.full_name)
     WHERE user_id = NEW.id
       AND btrim(name) = verktyg__kontonamn(OLD.full_name, v_email);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'verktyg__profil_namn: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS verktyg_profil_namn ON profiles;
CREATE TRIGGER verktyg_profil_namn
  AFTER UPDATE OF full_name ON profiles
  FOR EACH ROW EXECUTE FUNCTION verktyg__profil_namn();


-- ------------------------------------------------------------
-- 5. Personen byter namn under Personal → kontot byter namn.
--    Bara konton som enbart hör till det här företaget, så att en
--    användare i ett annat företag aldrig får sitt namn ändrat härifrån.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION verktyg__person_namn()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id IS NULL OR btrim(NEW.name) = '' OR btrim(NEW.name) IS NOT DISTINCT FROM btrim(OLD.name) THEN
    RETURN NEW;
  END IF;
  BEGIN
    IF (SELECT count(*) FROM organization_members WHERE user_id = NEW.user_id) = 1
       AND EXISTS (SELECT 1 FROM organization_members WHERE user_id = NEW.user_id AND organization_id = NEW.organization_id)
       AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = NEW.user_id AND COALESCE(is_super_admin, FALSE)) THEN
      UPDATE profiles
         SET full_name = btrim(NEW.name)
       WHERE id = NEW.user_id
         AND full_name IS DISTINCT FROM btrim(NEW.name);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'verktyg__person_namn: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS verktyg_person_namn ON tool_people;
CREATE TRIGGER verktyg_person_namn
  AFTER UPDATE OF name ON tool_people
  FOR EACH ROW EXECUTE FUNCTION verktyg__person_namn();


-- ------------------------------------------------------------
-- 6. Ett företag får verktygsregistret i efterhand → alla dess konton
--    läggs in under Personal.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION verktyg__produkter_personal()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF 'verktyg' = ANY (NEW.products) AND NOT ('verktyg' = ANY (COALESCE(OLD.products, '{}'::TEXT[]))) THEN
    BEGIN
      PERFORM verktyg__synka_person(m.user_id, NEW.id)
         FROM organization_members m
        WHERE m.organization_id = NEW.id;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'verktyg__produkter_personal: %', SQLERRM;
    END;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS verktyg_produkter_personal ON organizations;
CREATE TRIGGER verktyg_produkter_personal
  AFTER UPDATE OF products ON organizations
  FOR EACH ROW EXECUTE FUNCTION verktyg__produkter_personal();


-- ------------------------------------------------------------
-- 7. Befintliga konton i företag med verktygsregistret.
-- ------------------------------------------------------------
SELECT verktyg__synka_person(m.user_id, m.organization_id)
  FROM organization_members m
  JOIN organizations o ON o.id = m.organization_id
 WHERE 'verktyg' = ANY (o.products);


-- ------------------------------------------------------------
-- 8. Kontroll: konton och kopplade personer per företag.
--    "saknar_person" ska vara 0.
-- ------------------------------------------------------------
SELECT o.name AS foretag,
       count(*) FILTER (WHERE NOT COALESCE(pr.is_super_admin, FALSE)) AS konton,
       count(p.id) AS kopplade_personer,
       count(*) FILTER (WHERE NOT COALESCE(pr.is_super_admin, FALSE) AND p.id IS NULL) AS saknar_person
  FROM organizations o
  JOIN organization_members m ON m.organization_id = o.id
  LEFT JOIN profiles pr ON pr.id = m.user_id
  LEFT JOIN tool_people p ON p.organization_id = o.id AND p.user_id = m.user_id
 WHERE 'verktyg' = ANY (o.products)
 GROUP BY o.name
 ORDER BY o.name;
