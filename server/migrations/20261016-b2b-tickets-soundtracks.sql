-- Additive PostgreSQL migration. Apply before deploying the new server code.
BEGIN;
ALTER TABLE events ADD COLUMN IF NOT EXISTS "organizerName" VARCHAR(200);
ALTER TABLE events ADD COLUMN IF NOT EXISTS "organizerContact" VARCHAR(200);
ALTER TABLE events ADD COLUMN IF NOT EXISTS "paymentInstructions" TEXT;
ALTER TABLE event_registrations ADD COLUMN IF NOT EXISTS "ticketToken" VARCHAR(64);
CREATE UNIQUE INDEX IF NOT EXISTS event_registrations_ticket_token_unique ON event_registrations ("ticketToken");
ALTER TABLE event_registrations ADD COLUMN IF NOT EXISTS "unitPrice" INTEGER;
ALTER TABLE event_registrations ADD COLUMN IF NOT EXISTS "paymentReference" VARCHAR(200);
ALTER TABLE event_registrations ADD COLUMN IF NOT EXISTS "paymentConfirmedBy" UUID;
ALTER TABLE event_registrations ADD COLUMN IF NOT EXISTS "checkedInAt" TIMESTAMPTZ;
ALTER TABLE event_registrations ADD COLUMN IF NOT EXISTS "checkedInBy" UUID;
ALTER TABLE animes ADD COLUMN IF NOT EXISTS themes JSONB DEFAULT '[]'::jsonb;
ALTER TABLE animes ADD COLUMN IF NOT EXISTS "themesSyncedAt" TIMESTAMPTZ;
ALTER TABLE animes ADD COLUMN IF NOT EXISTS "themesAttemptedAt" TIMESTAMPTZ;
ALTER TABLE animes ADD COLUMN IF NOT EXISTS "themesLocked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE animes ADD COLUMN IF NOT EXISTS "themesHidden" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE animes ADD COLUMN IF NOT EXISTS "themesError" VARCHAR(500);
COMMIT;
