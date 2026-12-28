-- ============================================================
-- FleetOS Verktyg – teknikern hanterar bara sina egna verktyg
-- Kör i Supabase SQL Editor (Dashboard → SQL Editor → New query).
-- Säkert att köra flera gånger (CREATE OR REPLACE).
--
-- Samma regler i mobilen och på datorn. Ledning och förråd (admin,
-- forrad) registrerar åt vem som helst. En tekniker:
--   * tar ut verktyg och förbrukning till sig själv
--   * tar över ett verktyg från en kollega
--   * lämnar över, byter projekt och lämnar tillbaka det som står på hen
--   * lämnar tillbaka eller tar ett verktyg som var saknat och är hittat
--   * lägger verktyg som står inne eller på hen i sin egen bil, och
--     flyttar verktyg från sin egen bil till förrådet
--   * rapporterar skador på alla verktyg
-- Allt annat (utlämning och retur åt andra, markera som saknad,
-- service, stänga skador, lagersaldon) gör ledning och förråd.
--
-- Funktionerna är desamma som i verktyg_migration.sql, med reglerna
-- tillagda. Inga data ändras.
--
-- Körs den här om: kör verktyg_forrad_behorigheter_migration.sql efteråt,
-- annars slutar företagens egna val för förrådet att gälla.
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
