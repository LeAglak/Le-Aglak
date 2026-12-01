-- Le'Aglak v4: email verification + password reset.
-- Run AFTER schema_v3.sql (Supabase > SQL Editor > New query > Run). Safe to run twice.

-- Existing users count as verified (they signed up before this feature). New sign-ups start at 0.
alter table users add column if not exists email_verified int not null default 1;
alter table users alter column email_verified set default 0;
alter table users drop constraint if exists users_email_verified_check;
alter table users add constraint users_email_verified_check check (email_verified in (0,1));

-- One-time links. Only the SHA-256 of the token is stored, so a database leak cannot be used to reset passwords.
create table if not exists email_tokens (
  token_hash text primary key,
  user_id bigint not null references users(id) on delete cascade,
  purpose text not null check (purpose in ('verify','reset')),
  expires bigint not null,
  created bigint not null
);
create index if not exists email_tokens_user_idx on email_tokens (user_id, purpose);
alter table email_tokens enable row level security;
