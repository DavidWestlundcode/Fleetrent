-- ============================================================
-- FleetOS Verktyg – lägg upp Strandcon AB
-- Kör EFTER verktyg_migration.sql. Säkert att köra flera gånger.
--
-- Skapar företaget Strandcon AB med produkten Verktyg (ingen
-- uthyrning), ett första förråd och inställningsraden, och ger
-- kontot david@fleetos.se åtkomst som admin. Kontot måste finnas
-- (Authentication → Users → Add user). Har kontot redan ett annat
-- företag: byt till Strandcon AB med "Byt bolag" i menyn.
-- ============================================================
DO $$
DECLARE
  v_org  UUID;
  v_user UUID;
BEGIN
  SELECT id INTO v_org FROM organizations WHERE name = 'Strandcon AB' ORDER BY created_at LIMIT 1;
  IF v_org IS NULL THEN
    INSERT INTO organizations (name, products) VALUES ('Strandcon AB', '{verktyg}') RETURNING id INTO v_org;
  ELSE
    UPDATE organizations SET products = '{verktyg}' WHERE id = v_org;
  END IF;

  -- Anställda loggar in i mobilen, så gränsen på 5 användare räcker inte.
  -- Priset sätts per företag eller antal verktyg, inte per användare.
  UPDATE organizations SET max_users = GREATEST(COALESCE(max_users, 0), 100) WHERE id = v_org;

  INSERT INTO tool_settings (organization_id) VALUES (v_org) ON CONFLICT (organization_id) DO NOTHING;

  INSERT INTO tool_locations (organization_id, kind, name)
  SELECT v_org, 'forrad', 'Förrådet'
  WHERE NOT EXISTS (SELECT 1 FROM tool_locations WHERE organization_id = v_org AND kind = 'forrad');

  SELECT id INTO v_user FROM auth.users WHERE lower(email) = 'david@fleetos.se' LIMIT 1;
  IF v_user IS NULL THEN
    RAISE NOTICE 'Hittade inget konto för david@fleetos.se. Skapa det under Authentication → Users → Add user och kör filen igen.';
  ELSE
    INSERT INTO organization_members (user_id, organization_id)
    VALUES (v_user, v_org)
    ON CONFLICT (user_id, organization_id) DO NOTHING;

    -- profiles.role och organization_id skyddas av protect_profile_fields: bara
    -- service_role får ändra dem. Det här skriptet körs av databasägaren i SQL
    -- Editor och agerar som service_role, bara i den här transaktionen.
    PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
    PERFORM set_config('request.jwt.claim.role', 'service_role', true);

    INSERT INTO profiles (id, organization_id, role) VALUES (v_user, v_org, 'admin')
    ON CONFLICT (id) DO NOTHING;
    -- Ett nytt konto har inget aktivt företag än: gör Strandcon till det, annars
    -- skapar appen ett tomt företag åt kontot vid första inloggningen.
    UPDATE profiles SET organization_id = v_org WHERE id = v_user AND organization_id IS NULL;
    -- admin behövs för att lägga upp inloggningar åt de anställda. Rollen gäller
    -- kontot i alla företag, så den sätts bara om kontot inte finns i något annat.
    UPDATE profiles SET role = 'admin'
     WHERE id = v_user AND role IS DISTINCT FROM 'admin' AND NOT COALESCE(is_super_admin, FALSE)
       AND NOT EXISTS (SELECT 1 FROM organization_members WHERE user_id = v_user AND organization_id <> v_org);
    IF EXISTS (SELECT 1 FROM profiles WHERE id = v_user AND role IS DISTINCT FROM 'admin' AND NOT COALESCE(is_super_admin, FALSE)) THEN
      RAISE NOTICE 'david@fleetos.se finns i ett annat företag och är inte admin. Rollen ändrades inte.';
    END IF;
  END IF;
END $$;

-- VERIFIERING: ska visa Strandcon AB med products = {verktyg} och members = 1 (eller fler)
SELECT o.id, o.name, o.products, o.max_users,
       (SELECT COUNT(*) FROM organization_members m WHERE m.organization_id = o.id) AS members,
       (SELECT string_agg(u.email || ' (' || COALESCE(p.role, '?') || CASE WHEN p.is_super_admin THEN ', superadmin' ELSE '' END || ')', ', ')
          FROM organization_members m
          JOIN auth.users u ON u.id = m.user_id
          LEFT JOIN profiles p ON p.id = m.user_id
         WHERE m.organization_id = o.id) AS member_emails
FROM organizations o
WHERE o.name = 'Strandcon AB';
