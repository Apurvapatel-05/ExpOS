create table public.businesses(
 id uuid primary key references auth.users, role text not null check(role in ('buyer','supplier','admin')),
 company text not null check(length(trim(company)) between 1 and 150),
 country text not null check(length(trim(country)) between 1 and 100),
 bio text default '', verified boolean not null default false, seen timestamptz);
create table public.documents(id uuid primary key references businesses, path text not null, state text default 'pending');
create table public.products(
 id uuid primary key default gen_random_uuid(), supplier uuid not null references businesses,
 name text not null, category text not null, hs text not null check(hs ~ '^[0-9]{6,10}$'),
 description text not null, images text[] not null, specifications text not null, origin text not null,
 price numeric(16,4) not null check(price>0 and price<'Infinity'), currency text not null check(currency ~ '^[A-Z]{3}$'),
 moq int not null check(moq>0), unit text not null, stock int not null check(stock>=0),
 capacity text not null, certifications text, lead_days int not null check(lead_days>=0),
 revision bigint default 1, published boolean not null default true, version bigint default 1);
create table public.basket(id uuid primary key default gen_random_uuid(), buyer uuid references businesses,
 product uuid references products, saved boolean default false, quantity int default 0 check(quantity>=0), unique(buyer,product));
create table public.threads(id uuid primary key default gen_random_uuid(), product uuid references products,
 buyer uuid references businesses,supplier uuid references businesses,unique(product,buyer));
create table public.requests(id uuid primary key default gen_random_uuid(), thread uuid references threads,
 quantity int not null check(quantity>0), destination text not null,specifications text not null,delivery text not null,
 state text default 'open', created timestamptz default now());
create table public.offers(listing_revision bigint not null,id uuid primary key default gen_random_uuid(), request uuid references requests,
 price numeric(16,4) not null check(price>0 and price<'Infinity'),currency text not null check(currency ~ '^[A-Z]{3}$'),
 terms text not null check(terms in ('FOB','CIF','EXW')), delivery date not null, validity date not null,
 state text default 'open',created timestamptz default now());
create table public.messages(id uuid primary key default gen_random_uuid(),thread uuid references threads,
 sender uuid references businesses,body text, attachment text,offer uuid references offers,
 created timestamptz default clock_timestamp(),read_at timestamptz);
create table public.orders(id uuid primary key default gen_random_uuid(),buyer uuid references businesses,supplier uuid references businesses,
 product uuid references products,request uuid unique references requests,token uuid not null,unique(buyer,token),
 quantity int not null check(quantity>0),total numeric not null,currency text not null,snapshot jsonb not null,
 status text default 'pending',created timestamptz default now());
create table public.payments(id uuid primary key references orders, amount numeric,currency text,mode text default 'sandbox' check(mode='sandbox'), created timestamptz default now());
create table public.shipments(id uuid primary key references orders,provider text,tracking text,created timestamptz default now());
create table public.audit(id bigint generated always as identity primary key,actor uuid,action text,target uuid,created timestamptz default clock_timestamp());
create index on audit(actor,created);
create index on messages(thread,created);
do $$
declare t text;
begin
 foreach t in array array['businesses','documents','products','basket','threads','requests','offers','messages','orders','payments','shipments','audit'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated,public',t);
 execute format('grant select on public.%I to authenticated',t);
 if t <> 'audit' then execute format('alter publication supabase_realtime add table public.%I',t); end if;
 end loop;
end $$;
create policy directory on businesses for select to authenticated using(true);
create policy reviews on documents for select using(id=auth.uid() or exists(select from businesses where id=auth.uid() and role='admin'));
create policy catalog on products for select using(published or supplier=auth.uid());
create policy personal on basket for select using(buyer=auth.uid());
create policy participants on threads for select using(auth.uid() in (buyer,supplier));
create policy chat on messages for select using(thread in(select id from threads));
create policy rfq on requests for select using(thread in(select id from threads));
create policy quotes on offers for select using(request in(select id from requests));
create policy parties on orders for select using(auth.uid() in (buyer,supplier));
create policy receipts on payments for select using(id in(select id from orders));
create policy tracking on shipments for select using(id in(select id from orders));
create policy history on audit for select using(exists(select from businesses where id=auth.uid() and role='admin'));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('catalog','catalog',true,5242880,array['image/jpeg','image/png','image/webp']),
('private','private',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf']);
create policy uploads on storage.objects for insert to authenticated with check(
 split_part(name,'/',1)=auth.uid()::text and
 ((bucket_id='catalog' and exists(select from businesses where id=auth.uid() and role='supplier'))
 or (bucket_id='private' and (split_part(name,'/',2)='documents' or exists(select from threads where id::text=split_part(name,'/',2))))));
create policy downloads on storage.objects for select to authenticated using(bucket_id='private' and
 (split_part(name,'/',1)=auth.uid()::text or exists(select from threads where id::text=split_part(name,'/',2))
 or exists(select from documents where path=name)));

create function public.trade(action text,d jsonb default '{}') returns uuid
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 u uuid:=auth.uid(); k uuid:=(d->>'id')::uuid; a businesses; p products; t threads; r requests; q offers; o orders;
 n int:=(d->>'quantity')::int; f text:=d->>'path'; s text:=d->>'state'; pics text[]; cost numeric; cur text; dest text; term text;
begin
 if u is null or not exists(select from auth.users where id=u and email_confirmed_at is not null) then raise exception 'Confirm your email first'; end if;
 if length(d::text)>30000 or exists(select from jsonb_each_text(d) where length(trim(value))=0) then raise exception 'Check required fields'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 if (select count(*) from audit where actor=u and created>now()-interval '1 minute')>=90 then raise exception 'Please slow down'; end if;
 select * into a from businesses where id=u;
 if action='join' and d->>'role' in ('supplier','buyer') then
 insert into businesses(id,role,company,country) values(u,d->>'role',d->>'company',d->>'country'); k:=u;
 elsif a.id is null then raise exception 'Complete business registration';
 elsif action='online' then update businesses set seen=now() where id=u; k:=u;
 elsif action='profile' then
 update businesses set company=d->>'company',country=d->>'country',bio=coalesce(d->>'bio',''),verified=false where id=u;
 update documents set state='outdated' where id=u; k:=u;
 elsif action='document' and starts_with(f,u||'/documents/') then
 insert into documents(id,path) values(u,f) on conflict(id) do update set path=f,state='pending';
 update businesses set verified=false where id=u; k:=u;
 elsif action='review' and a.role='admin' and s in ('approved','rejected') then
 update businesses set verified=(s='approved') where id=k and id<>u;
 update documents set state=s where id=k and path=f and state='pending' and id<>u;
 if not found then raise exception 'Review expired'; end if;
 elsif action='publish' and a.role='supplier' then
 pics:=array(select jsonb_array_elements_text(d->'images'));
 if cardinality(pics)>8 or exists(select from unnest(pics) x where x is null or not starts_with(x,u||'/')) then raise exception 'Invalid images'; end if;
 if k is null then k:=gen_random_uuid();
 else
 select * into strict p from products where id=k and supplier=u for update;
 if p.version is distinct from (d->>'version')::bigint then raise exception 'Inventory changed. Reopen the editor'; end if;
 end if;
 insert into products(id,supplier,name,category,hs,description,images,specifications,origin,price,currency,moq,unit,stock,capacity,certifications,lead_days)
 values(k,u,d->>'name',d->>'category',d->>'hs',d->>'description',pics,d->>'specifications',d->>'origin',(d->>'price')::numeric,d->>'currency',(d->>'moq')::int,d->>'unit',(d->>'stock')::int,d->>'capacity',d->>'certifications',(d->>'lead_days')::int)
 on conflict(id) do update set name=excluded.name,category=excluded.category,hs=excluded.hs,description=excluded.description,images=excluded.images,specifications=excluded.specifications,origin=excluded.origin,price=excluded.price,currency=excluded.currency,moq=excluded.moq,unit=excluded.unit,stock=excluded.stock,capacity=excluded.capacity,certifications=excluded.certifications,lead_days=excluded.lead_days,published=true,revision=products.revision+1,version=products.version+1;
 elsif action='archive' and a.role='supplier' then
 update products set published=false,version=version+1 where id=k and supplier=u;
 if not found then raise exception 'Access denied'; end if;
 elsif action in ('save','cart','contact','rfq','buy','accept') and a.role='buyer' then
 if action='accept' then
 select * into strict q from offers where id=k;
 select * into strict t from threads where buyer=u and id=(select thread from requests where id=q.request);
 select * into strict r from requests where id=q.request for update;
 update offers set state='accepted' where id=k and state='open' and validity>=current_date and delivery>=current_date;
 if not found or r.state<>'open' then raise exception 'Offer unavailable'; end if;
 update requests set state='accepted' where id=r.id;
 k:=t.product;n:=r.quantity;
 end if;
 select * into strict p from products where id=k and published for update;
 if action in ('cart','buy','accept','rfq') and n is null then raise exception 'Quantity required'; end if;
 if action in ('cart','buy','accept','rfq') and not (action='cart' and n=0) and (n<p.moq or (action<>'rfq' and n>p.stock)) then raise exception 'Check minimum quantity and available stock'; end if;
 if action='save' then insert into basket(buyer,product,saved) values(u,k,true) on conflict(buyer,product) do update set saved=not basket.saved;
 elsif action='cart' then insert into basket(buyer,product,quantity) values(u,k,n) on conflict(buyer,product) do update set quantity=n;
 elsif action in ('contact','rfq') then
 insert into threads(product,buyer,supplier) values(k,u,p.supplier) on conflict(product,buyer) do update set product=excluded.product returning * into t;
 k:=t.id;
 if action='rfq' then
 insert into requests(thread,quantity,destination,specifications,delivery) values(k,n,d->>'destination',d->>'specifications',d->>'delivery');
 insert into messages(thread,sender,body) values(k,u,'Quotation requested for '||n||' '||p.unit);
 end if;
 else
 if action='accept' and p.revision<>q.listing_revision then raise exception 'Product edited. Request a revised quotation'; end if;
 if action='buy' and p.version is distinct from (d->>'version')::bigint then raise exception 'Listing changed. Refresh before ordering'; end if;
 cost:=coalesce(q.price,p.price);cur:=coalesce(q.currency,p.currency);dest:=coalesce(r.destination,d->>'destination');term:=coalesce(q.terms,d->>'terms');
 if dest is null or term is null or term not in ('CIF','EXW','FOB') then raise exception 'Destination and terms required'; end if;
 update products set stock=stock-n,version=version+1 where id=p.id;
 insert into orders(buyer,supplier,product,request,token,quantity,total,currency,snapshot)
 values(u,p.supplier,p.id,r.id,(d->>'token')::uuid,n,n*cost,cur,jsonb_build_object('product',p,'offer',q,'request',r,'unit_price',cost,'terms',term,'destination',dest)) returning id into k;
 update basket set quantity=0 where buyer=u and product=p.id;
 end if;

 elsif action in ('read','send','quote','reject') then
 if action='reject' then select * into strict q from offers where id=k; k:=q.request; end if;
 if action in ('quote','reject') then select * into strict r from requests where id=k and state='open' for update; k:=r.thread; end if;
 select * into strict t from threads where id=k and u in (buyer,supplier);
 if action='read' then update messages set read_at=now() where thread=k and sender<>u and read_at is null;
 elsif action='send' and (d->>'body' is not null or f is not null) and (f is null or starts_with(f,u||'/'||k||'/')) then
 insert into messages(thread,sender,body,attachment) values(k,u,d->>'body',f);
 elsif action='quote' and t.supplier=u and (d->>'validity')::date>=current_date and (d->>'delivery')::date>=current_date then
 update offers set state='revised' where request=r.id and state='open';
 select * into strict p from products where id=t.product and published for share;
 insert into offers(listing_revision,request,price,currency,terms,delivery,validity) values(p.revision,r.id,(d->>'price')::numeric,d->>'currency',d->>'terms',(d->>'delivery')::date,(d->>'validity')::date) returning * into q;
 insert into messages(thread,sender,body,offer) values(k,u,'Quotation · '||q.currency||' '||q.price||' · '||q.terms,q.id);
 elsif action='reject' and t.buyer=u then
 update offers set state='rejected' where id=q.id and state='open';
 if not found then raise exception 'Offer no longer open'; end if;
 insert into messages(thread,sender,body) values(k,u,'Quotation declined');
 else raise exception 'Invalid message, permissions or dates'; end if;
 elsif action in ('pay','advance') then
 select * into strict o from orders where id=k and u in (buyer,supplier) for update;
 if action='pay' and u=o.buyer and o.status in ('confirmed','processing','shipped','delivered') then
 insert into payments(id,amount,currency) values(k,o.total,o.currency);
 elsif action='advance' and ((u=o.supplier and (o.status,s) in (('pending','confirmed'),('pending','cancelled'),('confirmed','processing'),('processing','shipped'),('shipped','delivered')))
 or (u=o.buyer and (o.status,s) in (('pending','cancelled'),('delivered','completed')))) then
 if s='cancelled' then update products set stock=stock+o.quantity,version=version+1 where id=o.product;
 elsif s='shipped' then
 if d->>'provider' is null or d->>'tracking' is null then raise exception 'Shipping details required'; end if;
 insert into shipments(id,provider,tracking) values(k,d->>'provider',d->>'tracking');
 end if;
 update orders set status=s where id=k;
 else raise exception 'Invalid order action'; end if;
 else raise exception 'Access denied'; end if;
 insert into audit(actor,action,target) values(u,action,k);
 return k;
end $$;
revoke execute on function public.trade(text,jsonb) from public,anon;
grant execute on function public.trade(text,jsonb) to authenticated;
