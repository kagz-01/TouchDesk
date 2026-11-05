-- Passkey / WebAuthn credentials table for Better Auth passkey plugin.
-- Users register fingerprint, Face ID, or hardware key authenticators here.

create table if not exists "passkey" (
  "id" text not null primary key,
  "name" text,
  "publicKey" text not null,
  "userId" text not null references "user" ("id") on delete cascade,
  "webauthnUserID" text not null,
  "counter" integer not null default 0,
  "deviceType" text not null,
  "backedUp" boolean not null default false,
  "transports" text,
  "createdAt" timestamptz default CURRENT_TIMESTAMP
);

create index if not exists "passkey_userId_idx" on "passkey" ("userId");

