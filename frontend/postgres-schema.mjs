import { readFileSync } from "node:fs";
export async function setup(db) {
  await db.exec(`create role authenticated; create role anon;create schema auth;create schema storage;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth,storage to authenticated;
create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;
grant select,insert on storage.objects to authenticated;
create publication supabase_realtime;`);
  await db.exec(
    readFileSync("../supabase/migrations/202612290001_market.sql", "utf8"),
  );
}
