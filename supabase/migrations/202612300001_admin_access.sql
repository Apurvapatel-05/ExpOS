-- Administrative privileges are independent of marketplace roles.
create table public.admin_access (
  user_id uuid primary key references auth.users on delete cascade,
  granted_at timestamptz not null default now()
);
create table public.admin_invitations (
  email text primary key check (email = lower(trim(email))),
  code uuid unique not null default gen_random_uuid(),
  expires_at timestamptz not null default now()+interval '24 hours'
);
alter table public.admin_access enable row level security;
alter table public.admin_invitations enable row level security;
revoke all on public.admin_access, public.admin_invitations from public, anon, authenticated;

create function public.is_reviewer() returns boolean language sql stable security definer
set search_path=pg_catalog,pg_temp as $$
  select exists(select from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null and
    (exists(select from public.admin_access a where a.user_id=u.id)
     or exists(select from public.businesses b where b.id=u.id and b.role='admin')))
$$;

-- Only a matching, unexpired invitation can start administrator registration.
create function public.check_admin_invite(address text, invitation uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select exists(select from public.admin_invitations where email=lower(trim(address))
    and code=invitation and expires_at>now())
$$;

-- The mailbox must have been verified by Auth. No client-provided role or email is trusted.
create function public.claim_admin_invite() returns boolean language plpgsql security definer
set search_path=pg_catalog,pg_temp as $$
declare actor_id uuid:=auth.uid();
begin
  if public.is_reviewer() then return true; end if;
  delete from public.admin_invitations i using auth.users u
    where u.id=actor_id and u.email_confirmed_at is not null
    and lower(u.email)=i.email and i.expires_at>now();
  if not found then return false; end if;
  insert into public.admin_access(user_id) values(actor_id);
  insert into public.audit(actor,action,target) values(actor_id,'admin_invite_claimed',actor_id);
  return true;
end $$;

create policy reviewer_documents on public.documents for select to authenticated using ((select public.is_reviewer()));
create function public.review_document(subject uuid, file_path text, decision text)
returns uuid language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare reviewer uuid:=auth.uid();
begin
  if not public.is_reviewer() or subject=reviewer or decision is null or decision not in ('approved','rejected')
    then raise exception 'Access denied'; end if;
  perform pg_advisory_xact_lock(hashtextextended(reviewer::text,0));
  if (select count(*) from public.audit where actor=reviewer and created>now()-interval '1 minute')>=90
    then raise exception 'Please slow down'; end if;
  update public.businesses set verified=(decision='approved') where id=subject and role in ('buyer','supplier');
  if not found then raise exception 'Invalid business'; end if;
  update public.documents set state=decision where id=subject and path=file_path and state='pending';
  if not found then raise exception 'Review expired'; end if;
  insert into public.audit(actor,action,target) values(reviewer,'verification_'||decision,subject);
  return subject;
end $$;
revoke all on function public.is_reviewer(),public.claim_admin_invite(),public.check_admin_invite(text,uuid),public.review_document(uuid,text,text) from public,anon,authenticated;
grant execute on function public.check_admin_invite(text,uuid) to anon,authenticated;
grant execute on function public.is_reviewer(),public.claim_admin_invite(),public.review_document(uuid,text,text) to authenticated;
notify pgrst, 'reload schema';
