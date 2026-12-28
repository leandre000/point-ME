-- The same test people as on the test site, for a server that lives as long as one check. Runs after the seed.
UPDATE users SET name = 'Aline (test)' WHERE "loginEmail" = 'client@pointme.test';
UPDATE users SET name = 'Jean (test)' WHERE "loginEmail" = 'worker@pointme.test';
UPDATE users SET name = 'Eric (test)' WHERE "loginEmail" = 'worker2@pointme.test';
-- Both plumbers live near the place the phone reports.
UPDATE worker_profiles SET skills = '{plumbing}', lat = -1.9366, lng = 30.1301 WHERE "userId" IN (SELECT id FROM users WHERE "loginEmail" IN ('worker@pointme.test', 'worker2@pointme.test'));
-- The journeys post their own jobs.
DELETE FROM jobs;
