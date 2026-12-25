-- Made-up rows for the drill only. Never run this on a database with real people in it.
DO $$ BEGIN IF (SELECT count(*) FROM users) > 20 THEN RAISE EXCEPTION 'This database already has people in it.'; END IF; END $$;
INSERT INTO users (phone, name) SELECT '+25070' || lpad(n::text, 7, '0'), 'Drill person ' || n FROM generate_series(1, 5000) n;
INSERT INTO worker_profiles ("userId", headline, skills, lat, lng, "idVerifiedAt")
  SELECT id, 'Drill worker', ARRAY['plumbing'], -1.95 + random() * 0.1, 30.05 + random() * 0.1, now() FROM users WHERE phone LIKE '+25070%' ORDER BY phone LIMIT 1000;
INSERT INTO jobs ("clientId", category, title, "suggestedPrice", urgency, status, area, lat, lng, "expiresAt")
  SELECT u.id, 'plumbing', 'Drill job', 8000, 'flexible', CASE WHEN g < 0.1 THEN 'open' ELSE 'expired' END, 'Kimironko', -1.95 + random() * 0.1, 30.05 + random() * 0.1, now() + interval '2 days'
  FROM (SELECT id, random() g FROM users WHERE phone LIKE '+25070%') u, generate_series(1, 2);
ANALYZE;
