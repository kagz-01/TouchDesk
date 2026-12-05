UPDATE "session"
SET "expiresAt" = "createdAt" + interval '12 hours'
WHERE "expiresAt" > "createdAt" + interval '12 hours';
