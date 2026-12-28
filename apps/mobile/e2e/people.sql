-- The same test people as on the test site, for a server that lives as long as one check. Runs after the seed.
UPDATE users SET name = 'Aline (test)' WHERE "loginEmail" = 'client@pointme.test';
UPDATE users SET name = 'Jean (test)' WHERE "loginEmail" = 'worker@pointme.test';
UPDATE users SET name = 'Eric (test)' WHERE "loginEmail" = 'worker2@pointme.test';
-- Both plumbers live near the place the phone reports.
UPDATE worker_profiles SET skills = '{plumbing}', lat = -1.9366, lng = 30.1301 WHERE "userId" IN (SELECT id FROM users WHERE "loginEmail" IN ('worker@pointme.test', 'worker2@pointme.test'));
-- The journeys post their own jobs.
DELETE FROM jobs;
-- Finished jobs of two other people, so the app has prices to suggest from, as on the test site.
INSERT INTO jobs ("clientId", "workerId", category, title, "suggestedPrice", "agreedPrice", urgency, status, area, lat, lng, "matchedAt", "clientDoneAt", "workerDoneAt", "completedAt", "expiresAt", "createdAt")
  SELECT c.id, w.id, 'plumbing', 'Test job', 7000 + n * 200, 7000 + n * 200, 'today', 'completed', 'Kimironko', -1.9366, 30.1301, at, at, at, at, at, at
  FROM users c, users w, generate_series(1, 12) n, LATERAL (SELECT now() - interval '40 days' AS at) x
  WHERE c."loginEmail" = 'staff@pointme.test' AND w."loginEmail" = 'worker2@pointme.test';
-- Invites are off everywhere until the owner agrees. Here they are on, so the screen is tried.
INSERT INTO invite_rules ("on", "pointsPerInvite", "pointsForDays", "freeDays", "monthlyLimit") VALUES (true, 100, 300, 7, 10);
