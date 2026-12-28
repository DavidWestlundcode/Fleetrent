-- ============================================================
-- FleetOS Verktyg – verktygshantering, andra produkten i FleetOS
-- Kör i Supabase SQL Editor (Dashboard → SQL Editor → New query).
-- Säkert att köra flera gånger (IF NOT EXISTS / CREATE OR REPLACE).
--
-- Rör inga befintliga tabeller eller policyer. Enda ändringen i en
-- befintlig tabell är den nya kolumnen organizations.products, som
-- styr vilka produkter (uthyrning, verktyg) ett företag ser i appen.
-- Alla befintliga företag får '{uthyrning}', alltså samma som idag.
--
-- Behörigheter:
--   * Alla i företaget får LÄSA allt (alla ska se vem som har vad).
--   * Ledning och förråd (roll admin/forrad) får ändra registret:
--     verktyg, personal, projekt, platser, förbrukningsartiklar.
--   * Händelser och lagerrörelser skrivs BARA via funktionerna längst
--     ned (verktyg_registrera, forbrukning_*). De kan inte ändras eller
--     raderas i efterhand, så historiken går att lita på.
--
-- Körs den här om: kör verktyg_forrad_behorigheter_migration.sql efteråt,
-- annars slutar företagens egna val för förrådet att gälla.
-- ============================================================


-- ============================================================
-- 1. Produkter per företag
-- ============================================================
ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS products TEXT[] NOT NULL DEFAULT '{uthyrning}';


-- ============================================================
-- 2. Hjälpfunktion: får inloggad användare ändra registret?
-- ============================================================
CREATE OR REPLACE FUNCTION verktyg_kan_hantera()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role IN ('admin', 'forrad') OR COALESCE(is_super_admin, FALSE)
       FROM profiles WHERE id = auth.uid()),
    FALSE
  );
$$;


-- ============================================================
-- 3. Tabeller
-- ============================================================

-- Personal. En person kan ha en inloggning (user_id) men behöver inte:
-- förrådet kan registrera åt den som inte har något konto.
CREATE TABLE IF NOT EXISTS tool_people (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT        NOT NULL,
  title           TEXT        NOT NULL DEFAULT '',
  phone           TEXT        NOT NULL DEFAULT '',
  email           TEXT        NOT NULL DEFAULT '',
  user_id         UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  active          BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS tool_people_org_idx ON tool_people (organization_id);
CREATE UNIQUE INDEX IF NOT EXISTS tool_people_org_user_uniq
  ON tool_people (organization_id, user_id) WHERE user_id IS NOT NULL;

-- Projekt, t.ex. "A4 Rivning kontorshus".
CREATE TABLE IF NOT EXISTS tool_projects (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code            TEXT        NOT NULL,
  name            TEXT        NOT NULL DEFAULT '',
  place           TEXT        NOT NULL DEFAULT '',
  active          BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS tool_projects_org_idx ON tool_projects (organization_id);

-- Platser: förråd och servicebilar. En bil har en förare som ansvarar för
-- det som ligger i den. Byts föraren följer verktygen med automatiskt,
-- eftersom verktygen pekar på bilen och inte på personen.
CREATE TABLE IF NOT EXISTS tool_locations (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  kind            TEXT        NOT NULL CHECK (kind IN ('forrad', 'bil')),
  name            TEXT        NOT NULL,
  reg_number      TEXT        NOT NULL DEFAULT '',
  driver_id       UUID        REFERENCES tool_people(id) ON DELETE SET NULL,
  active          BOOLEAN     NOT NULL DEFAULT TRUE,
  sort            INTEGER     NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS tool_locations_org_idx ON tool_locations (organization_id);

-- Verktyg och maskiner. id är det fasta, dolda id som QR-koden pekar på.
-- number är företagets eget internnummer som syns på etiketten; det kan
-- ändras utan att QR-koden slutar fungera.
CREATE TABLE IF NOT EXISTS tools (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  number           TEXT        NOT NULL,
  name             TEXT        NOT NULL,
  category         TEXT        NOT NULL DEFAULT '',
  brand            TEXT        NOT NULL DEFAULT '',
  model            TEXT        NOT NULL DEFAULT '',
  serial           TEXT        NOT NULL DEFAULT '',
  purchase_price   NUMERIC     NOT NULL DEFAULT 0,
  purchase_date    DATE,
  notes            TEXT        NOT NULL DEFAULT '',
  -- Var verktyget hör hemma: förrådet eller en servicebil. Återlämning går hit.
  home_location_id UUID        REFERENCES tool_locations(id) ON DELETE SET NULL,
  -- Nuläge. Ändras bara via verktyg_registrera().
  status           TEXT        NOT NULL DEFAULT 'inne' CHECK (status IN ('inne', 'ute', 'service', 'saknas')),
  location_id      UUID        REFERENCES tool_locations(id) ON DELETE SET NULL,
  holder_id        UUID        REFERENCES tool_people(id) ON DELETE SET NULL,
  project_id       UUID        REFERENCES tool_projects(id) ON DELETE SET NULL,
  since            TIMESTAMPTZ,
  out_since        TIMESTAMPTZ,
  -- Öppen skadeanmälan, tills ledningen markerar den som åtgärdad.
  damage_note      TEXT,
  damage_at        TIMESTAMPTZ,
  archived_at      TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS tools_org_idx ON tools (organization_id);
CREATE UNIQUE INDEX IF NOT EXISTS tools_org_number_uniq
  ON tools (organization_id, lower(btrim(number))) WHERE archived_at IS NULL;

-- Historik: varje uttag, överlämning, retur osv. Med anteckning och bilder.
CREATE TABLE IF NOT EXISTS tool_events (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  tool_id         UUID        NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
  type            TEXT        NOT NULL CHECK (type IN (
                    'uttag', 'overlamning', 'byt_projekt', 'retur', 'flytt',
                    'service', 'saknas', 'skada', 'atgardad')),
  person_id       UUID        REFERENCES tool_people(id) ON DELETE SET NULL,
  project_id      UUID        REFERENCES tool_projects(id) ON DELETE SET NULL,
  from_person_id  UUID        REFERENCES tool_people(id) ON DELETE SET NULL,
  location_id     UUID        REFERENCES tool_locations(id) ON DELETE SET NULL,
  note            TEXT,
  -- Sökvägar i lagringen (bucket machine-photos), t.ex. {org}/verktyg/{verktyg}/{uuid}.jpg
  photos          TEXT[]      NOT NULL DEFAULT '{}',
  by_user_id      UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  by_person_id    UUID        REFERENCES tool_people(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS tool_events_org_created_idx ON tool_events (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS tool_events_tool_idx ON tool_events (tool_id, created_at DESC);

-- Förbrukningsmaterial: sågblad, borrar, kapskivor. Kommer inte tillbaka.
CREATE TABLE IF NOT EXISTS consumables (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT        NOT NULL,
  article_number  TEXT        NOT NULL DEFAULT '',
  unit            TEXT        NOT NULL DEFAULT 'st',
  stock           NUMERIC     NOT NULL DEFAULT 0,
  reorder_level   NUMERIC     NOT NULL DEFAULT 0,
  -- Verktygskategorier där artikeln föreslås vid uttag, t.ex. {Sabelsåg}.
  categories      TEXT[]      NOT NULL DEFAULT '{}',
  supplier        TEXT        NOT NULL DEFAULT '',
  -- Satt när beställningsnotisen skickats; nollställs vid påfyllning.
  notified_at     TIMESTAMPTZ,
  archived_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS consumables_org_idx ON consumables (organization_id);

CREATE TABLE IF NOT EXISTS consumable_movements (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  consumable_id   UUID        NOT NULL REFERENCES consumables(id) ON DELETE CASCADE,
  type            TEXT        NOT NULL CHECK (type IN ('uttag', 'pafyllning', 'justering')),
  -- Negativt vid uttag, positivt vid påfyllning.
  delta           NUMERIC     NOT NULL,
  person_id       UUID        REFERENCES tool_people(id) ON DELETE SET NULL,
  project_id      UUID        REFERENCES tool_projects(id) ON DELETE SET NULL,
  tool_event_id   UUID        REFERENCES tool_events(id) ON DELETE SET NULL,
  note            TEXT,
  by_user_id      UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS consumable_movements_org_created_idx ON consumable_movements (organization_id, created_at DESC);

-- Inställningar per företag.
CREATE TABLE IF NOT EXISTS tool_settings (
  organization_id UUID        PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  -- Vilka som får e-post när en förbrukningsartikel når sin beställningsgräns.
  reorder_emails  TEXT[]      NOT NULL DEFAULT '{}',
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================
-- 4. Row Level Security
-- ============================================================
DO $$
DECLARE t TEXT;
BEGIN
  -- Registret: alla i företaget läser, ledning/förråd skriver.
  FOREACH t IN ARRAY ARRAY['tool_people', 'tool_projects', 'tool_locations', 'tools', 'consumables', 'tool_settings'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT USING (organization_id = get_org_id())', t || '_select', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_write', t);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL USING (organization_id = get_org_id() AND verktyg_kan_hantera()) '
      'WITH CHECK (organization_id = get_org_id() AND verktyg_kan_hantera())', t || '_write', t);
  END LOOP;

  -- Historiken: bara läsning. Skrivs av funktionerna nedan.
  FOREACH t IN ARRAY ARRAY['tool_events', 'consumable_movements'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT USING (organization_id = get_org_id())', t || '_select', t);
  END LOOP;
END $$;


-- ============================================================
-- 5. Intern hjälpfunktion: dra förbrukningsmaterial från lagret.
--    Får inte anropas direkt från appen (tar org som parameter),
--    därför REVOKE längre ned.
-- ============================================================
CREATE OR REPLACE FUNCTION verktyg__dra_forbrukning(
  p_org        UUID,
  p_items      JSONB,
  p_person_id  UUID,
  p_project_id UUID,
  p_event_id   UUID,
  p_note       TEXT
)
RETURNS UUID[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item    JSONB;
  v_qty     NUMERIC;
  v_cons    consumables%ROWTYPE;
  v_touched UUID[] := '{}';
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RETURN v_touched;
  END IF;
  IF jsonb_array_length(p_items) > 30 THEN
    RAISE EXCEPTION 'För många artiklar i samma registrering';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    BEGIN
      v_qty := (v_item->>'quantity')::NUMERIC;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'Ogiltigt antal';
    END;
    IF v_qty IS NULL OR v_qty <= 0 OR v_qty > 100000 THEN
      RAISE EXCEPTION 'Ogiltigt antal';
    END IF;

    SELECT * INTO v_cons FROM consumables
      WHERE id = (v_item->>'id')::UUID AND organization_id = p_org AND archived_at IS NULL
      FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Okänd förbrukningsartikel';
    END IF;

    UPDATE consumables SET stock = stock - v_qty WHERE id = v_cons.id;
    INSERT INTO consumable_movements
      (organization_id, consumable_id, type, delta, person_id, project_id, tool_event_id, note, by_user_id)
    VALUES
      (p_org, v_cons.id, 'uttag', -v_qty, p_person_id, p_project_id, p_event_id, p_note, auth.uid());
    v_touched := v_touched || v_cons.id;
  END LOOP;

  RETURN v_touched;
END;
$$;

REVOKE ALL ON FUNCTION verktyg__dra_forbrukning(UUID, JSONB, UUID, UUID, UUID, TEXT) FROM PUBLIC;
DO $$ BEGIN
  REVOKE ALL ON FUNCTION verktyg__dra_forbrukning(UUID, JSONB, UUID, UUID, UUID, TEXT) FROM anon, authenticated;
EXCEPTION WHEN undefined_object THEN NULL; END $$;


-- Artiklar som nått sin beställningsgräns och ännu inte fått någon notis.
CREATE OR REPLACE FUNCTION verktyg__att_bestalla(p_org UUID, p_ids UUID[])
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(id), '{}') FROM consumables
   WHERE organization_id = p_org AND id = ANY(p_ids) AND archived_at IS NULL
     AND reorder_level > 0 AND stock <= reorder_level AND notified_at IS NULL;
$$;

REVOKE ALL ON FUNCTION verktyg__att_bestalla(UUID, UUID[]) FROM PUBLIC;
DO $$ BEGIN
  REVOKE ALL ON FUNCTION verktyg__att_bestalla(UUID, UUID[]) FROM anon, authenticated;
EXCEPTION WHEN undefined_object THEN NULL; END $$;


-- ============================================================
-- 6. verktyg_registrera: det enda sättet att flytta ett verktyg.
--    Skriver händelsen och uppdaterar verktygets nuläge i samma
--    transaktion, så de aldrig kan glida isär.
--
--    Typer:
--      uttag        person + projekt tar verktyget (från förråd, bil eller hittat)
--      overlamning  ny person tar över ett verktyg som är ute
--      byt_projekt  verktyget flyttas till ett annat projekt
--      retur        tillbaka till hemvisten (förrådet eller bilen det hör till)
--      flytt        läggs i en plats och hör hemma där från och med nu,
--                   t.ex. "Lägg i min bil" eller tillbaka till förrådet
--      service      skickas på service (ledning/förråd)
--      saknas       markeras som saknat
--      skada        skadeanmälan med kommentar, nuläget ändras inte
--      atgardad     skadeanmälan stängs (ledning/förråd)
--
--    Ledning och förråd registrerar åt vem som helst. En tekniker
--    hanterar bara sina egna verktyg, oavsett om det sker i mobilen
--    eller på datorn: tar ut till sig själv, tar över från en kollega,
--    lämnar över, byter projekt och lämnar tillbaka det som står på
--    hen, lägger verktyg i sin egen bil och rapporterar skador.
-- ============================================================
CREATE OR REPLACE FUNCTION verktyg_registrera(
  p_tool_id     UUID,
  p_type        TEXT,
  p_person_id   UUID    DEFAULT NULL,
  p_project_id  UUID    DEFAULT NULL,
  p_location_id UUID    DEFAULT NULL,
  p_note        TEXT    DEFAULT NULL,
  p_photos      TEXT[]  DEFAULT '{}',
  p_consumables JSONB   DEFAULT '[]'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org        UUID := get_org_id();
  v_manager    BOOLEAN := verktyg_kan_hantera();
  v_tool       tools%ROWTYPE;
  v_by_person  UUID;
  v_event_id   UUID := gen_random_uuid();
  v_now        TIMESTAMPTZ := NOW();
  v_note       TEXT := NULLIF(btrim(COALESCE(p_note, '')), '');
  v_photos     TEXT[] := COALESCE(p_photos, '{}');
  v_ev_person  UUID;
  v_ev_project UUID;
  v_ev_from    UUID;
  v_ev_loc     UUID;
  v_loc        UUID;
  v_loc_kind   TEXT;
  v_project    UUID;
  v_touched    UUID[] := '{}';
BEGIN
  IF auth.uid() IS NULL OR v_org IS NULL THEN
    RAISE EXCEPTION 'Du är inte inloggad' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_tool FROM tools
    WHERE id = p_tool_id AND organization_id = v_org AND archived_at IS NULL
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Verktyget finns inte i registret';
  END IF;

  IF p_person_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM tool_people WHERE id = p_person_id AND organization_id = v_org AND active) THEN
    RAISE EXCEPTION 'Okänd person';
  END IF;
  IF p_project_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM tool_projects WHERE id = p_project_id AND organization_id = v_org AND active) THEN
    RAISE EXCEPTION 'Projektet finns inte eller är avslutat';
  END IF;
  IF p_location_id IS NOT NULL THEN
    SELECT kind INTO v_loc_kind FROM tool_locations
      WHERE id = p_location_id AND organization_id = v_org AND active;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Okänd plats';
    END IF;
  END IF;

  IF COALESCE(array_length(v_photos, 1), 0) > 10 THEN
    RAISE EXCEPTION 'Högst 10 bilder per registrering';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(v_photos) ph WHERE ph NOT LIKE v_org::TEXT || '/verktyg/%') THEN
    RAISE EXCEPTION 'Ogiltig bild';
  END IF;
  v_note := left(v_note, 2000);

  SELECT id INTO v_by_person FROM tool_people
    WHERE organization_id = v_org AND user_id = auth.uid() LIMIT 1;

  v_ev_from := v_tool.holder_id;

  -- En tekniker hanterar bara sina egna verktyg. Samma regler som knapparna
  -- i mobilen och på datorn; här stoppas allt annat.
  IF NOT v_manager THEN
    IF v_by_person IS NULL AND p_type <> 'skada' THEN
      RAISE EXCEPTION 'Ditt konto är inte kopplat till någon i personalen. Be en admin koppla det.';
    END IF;
    CASE p_type
      WHEN 'uttag' THEN
        IF p_person_id IS DISTINCT FROM v_by_person THEN
          RAISE EXCEPTION 'Du kan bara ta ut verktyg till dig själv. Förrådet lämnar ut åt andra.';
        END IF;
        IF v_tool.status = 'ute' THEN
          RAISE EXCEPTION 'Verktyget är redan utlämnat. Har du fått det av en kollega: välj "Jag har tagit över den".';
        END IF;
      WHEN 'overlamning' THEN
        IF v_tool.holder_id IS DISTINCT FROM v_by_person AND p_person_id IS DISTINCT FROM v_by_person THEN
          RAISE EXCEPTION 'Du kan bara lämna över verktyg som står på dig, eller ta över ett verktyg själv.';
        END IF;
      WHEN 'byt_projekt' THEN
        IF v_tool.holder_id IS DISTINCT FROM v_by_person THEN
          RAISE EXCEPTION 'Du kan bara byta projekt på verktyg som står på dig.';
        END IF;
      WHEN 'retur' THEN
        IF NOT ((v_tool.status = 'ute' AND v_tool.holder_id = v_by_person) OR v_tool.status = 'saknas') THEN
          RAISE EXCEPTION 'Du kan bara lämna tillbaka verktyg som står på dig. Förrådet registrerar returer åt andra.';
        END IF;
        IF v_loc_kind = 'bil' AND NOT EXISTS (
          SELECT 1 FROM tool_locations WHERE id = p_location_id AND driver_id = v_by_person) THEN
          RAISE EXCEPTION 'Du kan bara lägga verktyg i din egen bil';
        END IF;
      WHEN 'flytt' THEN
        IF v_loc_kind = 'bil' AND NOT (v_tool.status = 'inne' OR (v_tool.status = 'ute' AND v_tool.holder_id = v_by_person)) THEN
          RAISE EXCEPTION 'Verktyget står på någon annan eller är borta. Du kan bara lägga verktyg som står inne eller på dig i bilen.';
        END IF;
        IF v_loc_kind = 'forrad' AND NOT (v_tool.status = 'inne' AND EXISTS (
          SELECT 1 FROM tool_locations WHERE id = v_tool.location_id AND kind = 'bil' AND driver_id = v_by_person)) THEN
          RAISE EXCEPTION 'Du kan bara flytta verktyg från din egen bil till förrådet. Står det på dig: lämna tillbaka det.';
        END IF;
      WHEN 'saknas' THEN
        RAISE EXCEPTION 'Bara ledning och förråd kan markera verktyg som saknade. Rapportera en skada eller hör av dig till förrådet.';
      ELSE
        NULL;
    END CASE;
  END IF;

  CASE p_type
    WHEN 'uttag' THEN
      IF p_person_id IS NULL OR p_project_id IS NULL THEN
        RAISE EXCEPTION 'Välj person och projekt';
      END IF;
      IF v_tool.status = 'service' THEN
        RAISE EXCEPTION 'Verktyget är på service och kan inte lämnas ut';
      END IF;
      UPDATE tools SET
        status = 'ute', holder_id = p_person_id, project_id = p_project_id, location_id = NULL,
        since = v_now,
        out_since = CASE WHEN v_tool.status = 'ute' THEN COALESCE(v_tool.out_since, v_now) ELSE v_now END,
        updated_at = v_now
      WHERE id = v_tool.id;
      v_ev_person := p_person_id; v_ev_project := p_project_id; v_ev_loc := v_tool.location_id;
      IF v_tool.status <> 'ute' THEN v_ev_from := NULL; END IF;

    WHEN 'overlamning' THEN
      IF p_person_id IS NULL THEN
        RAISE EXCEPTION 'Välj vem som tar över verktyget';
      END IF;
      IF v_tool.status <> 'ute' THEN
        RAISE EXCEPTION 'Verktyget är inte utlämnat. Registrera ett uttag i stället.';
      END IF;
      IF p_person_id = v_tool.holder_id THEN
        RAISE EXCEPTION 'Verktyget står redan på den personen';
      END IF;
      v_project := COALESCE(p_project_id, v_tool.project_id);
      IF v_project IS NULL THEN
        RAISE EXCEPTION 'Välj projekt';
      END IF;
      UPDATE tools SET holder_id = p_person_id, project_id = v_project, since = v_now, updated_at = v_now
        WHERE id = v_tool.id;
      v_ev_person := p_person_id; v_ev_project := v_project;

    WHEN 'byt_projekt' THEN
      IF v_tool.status <> 'ute' THEN
        RAISE EXCEPTION 'Verktyget är inte utlämnat';
      END IF;
      IF p_project_id IS NULL OR p_project_id = v_tool.project_id THEN
        RAISE EXCEPTION 'Välj ett annat projekt';
      END IF;
      UPDATE tools SET project_id = p_project_id, updated_at = v_now WHERE id = v_tool.id;
      v_ev_person := v_tool.holder_id; v_ev_project := p_project_id; v_ev_from := NULL;

    WHEN 'retur' THEN
      v_loc := COALESCE(
        p_location_id,
        (SELECT id FROM tool_locations WHERE id = v_tool.home_location_id AND active),
        (SELECT id FROM tool_locations WHERE organization_id = v_org AND kind = 'forrad' AND active
           ORDER BY sort, created_at LIMIT 1));
      UPDATE tools SET
        status = 'inne', location_id = v_loc, holder_id = NULL, project_id = NULL,
        since = v_now, out_since = NULL, updated_at = v_now
      WHERE id = v_tool.id;
      v_ev_project := v_tool.project_id; v_ev_loc := v_loc;

    WHEN 'flytt' THEN
      IF p_location_id IS NULL THEN
        RAISE EXCEPTION 'Välj plats';
      END IF;
      -- Den som inte är ledning/förråd får bara lägga i förrådet eller i en bil hen själv kör.
      IF NOT v_manager AND v_loc_kind = 'bil' AND NOT EXISTS (
        SELECT 1 FROM tool_locations WHERE id = p_location_id AND driver_id = v_by_person) THEN
        RAISE EXCEPTION 'Du kan bara lägga verktyg i din egen bil';
      END IF;
      UPDATE tools SET
        status = 'inne', location_id = p_location_id, home_location_id = p_location_id,
        holder_id = NULL, project_id = NULL, since = v_now, out_since = NULL, updated_at = v_now
      WHERE id = v_tool.id;
      v_ev_project := v_tool.project_id; v_ev_loc := p_location_id;

    WHEN 'service' THEN
      IF NOT v_manager THEN
        RAISE EXCEPTION 'Bara ledning och förråd kan skicka på service. Använd Rapportera skada.';
      END IF;
      UPDATE tools SET
        status = 'service', location_id = NULL, holder_id = NULL, project_id = NULL,
        since = v_now, out_since = NULL, updated_at = v_now
      WHERE id = v_tool.id;
      v_ev_project := v_tool.project_id;

    WHEN 'saknas' THEN
      -- Senast kända person och projekt behålls, så man vet var man ska börja leta.
      UPDATE tools SET status = 'saknas', location_id = NULL, since = v_now, out_since = NULL, updated_at = v_now
        WHERE id = v_tool.id;
      v_ev_project := v_tool.project_id;

    WHEN 'skada' THEN
      IF v_note IS NULL THEN
        RAISE EXCEPTION 'Beskriv skadan';
      END IF;
      UPDATE tools SET damage_note = v_note, damage_at = v_now, updated_at = v_now WHERE id = v_tool.id;
      v_ev_person := v_tool.holder_id; v_ev_project := v_tool.project_id; v_ev_from := NULL;

    WHEN 'atgardad' THEN
      IF NOT v_manager THEN
        RAISE EXCEPTION 'Bara ledning och förråd kan stänga en skadeanmälan';
      END IF;
      UPDATE tools SET damage_note = NULL, damage_at = NULL, updated_at = v_now WHERE id = v_tool.id;
      v_ev_from := NULL;

    ELSE
      RAISE EXCEPTION 'Okänd händelse: %', p_type;
  END CASE;

  INSERT INTO tool_events
    (id, organization_id, tool_id, type, person_id, project_id, from_person_id, location_id,
     note, photos, by_user_id, by_person_id, created_at)
  VALUES
    (v_event_id, v_org, v_tool.id, p_type, v_ev_person, v_ev_project, v_ev_from, v_ev_loc,
     v_note, v_photos, auth.uid(), v_by_person, v_now);

  v_touched := verktyg__dra_forbrukning(
    v_org, p_consumables, COALESCE(v_ev_person, v_by_person), v_ev_project, v_event_id, NULL);

  RETURN jsonb_build_object(
    'event',       (SELECT to_jsonb(e) FROM tool_events e WHERE e.id = v_event_id),
    'tool',        (SELECT to_jsonb(t) FROM tools t WHERE t.id = v_tool.id),
    'consumables', (SELECT COALESCE(jsonb_agg(to_jsonb(c)), '[]'::JSONB) FROM consumables c WHERE c.id = ANY(v_touched)),
    'reorder',     to_jsonb(verktyg__att_bestalla(v_org, v_touched))
  );
END;
$$;


-- ============================================================
-- 7. Förbrukning utan verktyg, påfyllning och inventering
-- ============================================================
CREATE OR REPLACE FUNCTION forbrukning_uttag(
  p_items      JSONB,
  p_person_id  UUID DEFAULT NULL,
  p_project_id UUID DEFAULT NULL,
  p_note       TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org     UUID := get_org_id();
  v_person  UUID := p_person_id;
  v_self    UUID;
  v_touched UUID[];
BEGIN
  IF auth.uid() IS NULL OR v_org IS NULL THEN
    RAISE EXCEPTION 'Du är inte inloggad' USING ERRCODE = '42501';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Välj minst en artikel';
  END IF;
  -- En tekniker tar bara ut till sig själv. Ledning och förråd registrerar åt andra.
  IF NOT verktyg_kan_hantera() THEN
    SELECT id INTO v_self FROM tool_people
     WHERE organization_id = v_org AND user_id = auth.uid() AND active LIMIT 1;
    IF v_self IS NULL THEN
      RAISE EXCEPTION 'Ditt konto är inte kopplat till någon i personalen. Be en admin koppla det.';
    END IF;
    IF v_person IS NOT NULL AND v_person <> v_self THEN
      RAISE EXCEPTION 'Du kan bara ta ut förbrukning till dig själv. Förrådet registrerar åt andra.';
    END IF;
    v_person := v_self;
  END IF;
  IF v_person IS NULL THEN
    SELECT id INTO v_person FROM tool_people WHERE organization_id = v_org AND user_id = auth.uid() LIMIT 1;
  ELSIF NOT EXISTS (SELECT 1 FROM tool_people WHERE id = v_person AND organization_id = v_org AND active) THEN
    RAISE EXCEPTION 'Okänd person';
  END IF;
  IF p_project_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM tool_projects WHERE id = p_project_id AND organization_id = v_org AND active) THEN
    RAISE EXCEPTION 'Projektet finns inte eller är avslutat';
  END IF;

  v_touched := verktyg__dra_forbrukning(
    v_org, p_items, v_person, p_project_id, NULL, left(NULLIF(btrim(COALESCE(p_note, '')), ''), 500));

  RETURN jsonb_build_object(
    'consumables', (SELECT COALESCE(jsonb_agg(to_jsonb(c)), '[]'::JSONB) FROM consumables c WHERE c.id = ANY(v_touched)),
    'reorder',     to_jsonb(verktyg__att_bestalla(v_org, v_touched))
  );
END;
$$;

-- Påfyllning (p_set_stock = FALSE) eller inventering till ett exakt saldo (p_set_stock = TRUE).
CREATE OR REPLACE FUNCTION forbrukning_saldo(
  p_consumable_id UUID,
  p_quantity      NUMERIC,
  p_set_stock     BOOLEAN DEFAULT FALSE,
  p_note          TEXT    DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org   UUID := get_org_id();
  v_cons  consumables%ROWTYPE;
  v_delta NUMERIC;
BEGIN
  IF auth.uid() IS NULL OR v_org IS NULL THEN
    RAISE EXCEPTION 'Du är inte inloggad' USING ERRCODE = '42501';
  END IF;
  IF NOT verktyg_kan_hantera() THEN
    RAISE EXCEPTION 'Bara ledning och förråd kan ändra lagersaldot';
  END IF;
  IF p_quantity IS NULL OR p_quantity < 0 OR p_quantity > 1000000 OR (NOT p_set_stock AND p_quantity = 0) THEN
    RAISE EXCEPTION 'Ogiltigt antal';
  END IF;

  SELECT * INTO v_cons FROM consumables
    WHERE id = p_consumable_id AND organization_id = v_org AND archived_at IS NULL
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Okänd förbrukningsartikel';
  END IF;

  v_delta := CASE WHEN p_set_stock THEN p_quantity - v_cons.stock ELSE p_quantity END;
  IF v_delta = 0 THEN
    RETURN jsonb_build_object('consumable', to_jsonb(v_cons));
  END IF;

  UPDATE consumables SET
    stock = stock + v_delta,
    notified_at = CASE WHEN stock + v_delta > reorder_level THEN NULL ELSE notified_at END
  WHERE id = v_cons.id;

  INSERT INTO consumable_movements (organization_id, consumable_id, type, delta, note, by_user_id)
  VALUES (v_org, v_cons.id, CASE WHEN p_set_stock THEN 'justering' ELSE 'pafyllning' END, v_delta,
          left(NULLIF(btrim(COALESCE(p_note, '')), ''), 500), auth.uid());

  RETURN jsonb_build_object('consumable', (SELECT to_jsonb(c) FROM consumables c WHERE c.id = v_cons.id));
END;
$$;


-- ============================================================
-- 8. Realtime: ledningen ser registreringar direkt
-- ============================================================
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE tools;                EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE tool_events;          EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE tool_people;          EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE tool_projects;        EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE tool_locations;       EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE consumables;          EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE consumable_movements; EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- ============================================================
-- 9. VERIFIERING
-- ============================================================

-- Ska lista 8 tabeller, alla med rls_enabled = true
SELECT tablename, rowsecurity AS rls_enabled FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('tool_people', 'tool_projects', 'tool_locations', 'tools', 'tool_events',
                    'consumables', 'consumable_movements', 'tool_settings')
ORDER BY tablename;
