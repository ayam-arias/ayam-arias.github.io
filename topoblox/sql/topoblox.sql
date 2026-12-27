-- =====================================================================
-- TOPOBLOX by GeoIAN · Base de datos Supabase (PostgreSQL)
-- Jugadores con apodo + PIN, partidas guardadas, puntajes por faena
-- y ranking semanal (semana lunes-domingo, hora America/Santiago).
--
-- Uso: Supabase → SQL Editor → New query → pegar TODO → Run.
-- Seguridad: las tablas tienen RLS activado y SIN políticas públicas;
-- el navegador solo puede llamar a las funciones tb_* (security definer).
-- El PIN se guarda cifrado con bcrypt (pgcrypto), nunca en texto plano.
-- Autor: Ian Arias Carrasco (GeoIAN) · Licencia MIT
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Tablas ----------
create table if not exists public.tb_jugadores (
  id          uuid primary key default gen_random_uuid(),
  apodo       text not null,
  apodo_norm  text not null unique,            -- apodo en minúsculas, para evitar duplicados
  pin_hash    text not null,
  curso       text,                            -- ej. TPO101-AIEP, CTI00335-ST
  intentos    int  not null default 0,         -- intentos fallidos de PIN
  bloqueo_hasta timestamptz,
  creado      timestamptz not null default now()
);

create table if not exists public.tb_sesiones (
  token       uuid primary key default gen_random_uuid(),
  jugador_id  uuid not null references public.tb_jugadores(id) on delete cascade,
  creado      timestamptz not null default now(),
  expira      timestamptz not null default now() + interval '60 days'
);

create table if not exists public.tb_partidas (
  jugador_id  uuid primary key references public.tb_jugadores(id) on delete cascade,
  estado      jsonb not null default '{}'::jsonb,   -- progreso, puntos por faena, libreta, avatar, EPP
  actualizado timestamptz not null default now()
);

create table if not exists public.tb_puntajes (
  id          bigint generated always as identity primary key,
  jugador_id  uuid not null references public.tb_jugadores(id) on delete cascade,
  faena       text not null,                     -- id de la misión/faena
  puntos      int  not null check (puntos between 0 and 100000),
  completada  boolean not null default true,
  semana      date not null,                     -- lunes de la semana (America/Santiago)
  creado      timestamptz not null default now()
);
create index if not exists tb_puntajes_semana_idx on public.tb_puntajes (semana, jugador_id);

alter table public.tb_jugadores enable row level security;
alter table public.tb_sesiones  enable row level security;
alter table public.tb_partidas  enable row level security;
alter table public.tb_puntajes  enable row level security;
revoke all on public.tb_jugadores, public.tb_sesiones, public.tb_partidas, public.tb_puntajes from anon, authenticated;

-- ---------- Utilidades ----------
create or replace function public.tb_semana_actual()
returns date language sql stable set search_path = public as $$
  select date_trunc('week', now() at time zone 'America/Santiago')::date
$$;

create or replace function public.tb_jugador_de(p_token uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select jugador_id from tb_sesiones where token = p_token and expira > now()
$$;

-- ---------- Registro ----------
create or replace function public.tb_registrar(p_apodo text, p_pin text, p_curso text default null)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare v_apodo text := btrim(p_apodo); v_id uuid; v_tok uuid;
begin
  if v_apodo !~ '^[A-Za-zÁÉÍÓÚÑáéíóúñ0-9_.\- ]{3,20}$' then
    raise exception 'El apodo debe tener entre 3 y 20 caracteres (letras, números, espacio, _ . -)';
  end if;
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'El PIN debe tener 4 a 6 dígitos'; end if;
  if exists (select 1 from tb_jugadores where apodo_norm = lower(v_apodo)) then
    raise exception 'Ese apodo ya existe; elige otro o ingresa con tu PIN';
  end if;
  insert into tb_jugadores (apodo, apodo_norm, pin_hash, curso)
  values (v_apodo, lower(v_apodo), crypt(p_pin, gen_salt('bf', 8)), nullif(btrim(coalesce(p_curso,'')),''))
  returning id into v_id;
  insert into tb_partidas (jugador_id) values (v_id);
  insert into tb_sesiones (jugador_id) values (v_id) returning token into v_tok;
  return json_build_object('token', v_tok, 'apodo', v_apodo, 'curso', p_curso);
end $$;

-- ---------- Ingreso (bloqueo 10 min tras 5 PIN erróneos) ----------
create or replace function public.tb_ingresar(p_apodo text, p_pin text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare j tb_jugadores; v_tok uuid;
begin
  select * into j from tb_jugadores where apodo_norm = lower(btrim(p_apodo));
  if not found then raise exception 'Apodo o PIN incorrecto'; end if;
  if j.bloqueo_hasta is not null and j.bloqueo_hasta > now() then
    raise exception 'Demasiados intentos. Espera unos minutos y vuelve a intentar';
  end if;
  if j.pin_hash <> crypt(p_pin, j.pin_hash) then
    update tb_jugadores set intentos = intentos + 1,
      bloqueo_hasta = case when intentos + 1 >= 5 then now() + interval '10 minutes' end
    where id = j.id;
    raise exception 'Apodo o PIN incorrecto';
  end if;
  update tb_jugadores set intentos = 0, bloqueo_hasta = null where id = j.id;
  delete from tb_sesiones where jugador_id = j.id and expira < now();
  insert into tb_sesiones (jugador_id) values (j.id) returning token into v_tok;
  return json_build_object('token', v_tok, 'apodo', j.apodo, 'curso', j.curso);
end $$;

create or replace function public.tb_salir(p_token uuid)
returns void language sql security definer set search_path = public as $$
  delete from tb_sesiones where token = p_token
$$;

-- ---------- Partida guardada ----------
create or replace function public.tb_guardar_partida(p_token uuid, p_estado jsonb)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_id uuid := tb_jugador_de(p_token); v_t timestamptz := now();
begin
  if v_id is null then raise exception 'Sesión expirada; vuelve a ingresar'; end if;
  if pg_column_size(p_estado) > 200000 then raise exception 'Partida demasiado grande'; end if;
  insert into tb_partidas (jugador_id, estado, actualizado) values (v_id, p_estado, v_t)
  on conflict (jugador_id) do update set estado = excluded.estado, actualizado = v_t;
  return v_t;
end $$;

create or replace function public.tb_cargar_partida(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare v_id uuid := tb_jugador_de(p_token); r tb_partidas;
begin
  if v_id is null then raise exception 'Sesión expirada; vuelve a ingresar'; end if;
  select * into r from tb_partidas where jugador_id = v_id;
  return json_build_object('estado', coalesce(r.estado,'{}'::jsonb), 'actualizado', r.actualizado);
end $$;

-- ---------- Puntaje de una faena completada ----------
create or replace function public.tb_registrar_puntaje(p_token uuid, p_faena text, p_puntos int)
returns json language plpgsql security definer set search_path = public as $$
declare v_id uuid := tb_jugador_de(p_token); v_sem date := tb_semana_actual(); v_ult timestamptz;
begin
  if v_id is null then raise exception 'Sesión expirada; vuelve a ingresar'; end if;
  if p_faena !~ '^[A-Za-z0-9_\-]{1,40}$' then raise exception 'Faena no válida'; end if;
  -- antiabuso básico: máximo un registro cada 20 s por jugador
  select max(creado) into v_ult from tb_puntajes where jugador_id = v_id;
  if v_ult is not null and v_ult > now() - interval '20 seconds' then
    raise exception 'Espera unos segundos antes de registrar otro puntaje';
  end if;
  insert into tb_puntajes (jugador_id, faena, puntos, semana) values (v_id, p_faena, greatest(0, least(p_puntos, 100000)), v_sem);
  return (select json_build_object('semana', v_sem, 'total_semana', coalesce(sum(m),0), 'faenas', count(*))
          from (select max(puntos) m from tb_puntajes where jugador_id = v_id and semana = v_sem group by faena) s);
end $$;

-- ---------- Ranking semanal (mejor puntaje por faena, sumado) ----------
create or replace function public.tb_ranking_semanal(p_semana date default null, p_curso text default null, p_limite int default 50)
returns table (puesto bigint, apodo text, curso text, puntos bigint, faenas bigint)
language sql stable security definer set search_path = public as $$
  with mejor as (
    select jugador_id, faena, max(puntos) m
    from tb_puntajes
    where semana = coalesce(p_semana, tb_semana_actual()) and completada
    group by jugador_id, faena
  ), tot as (
    select jugador_id, sum(m)::bigint puntos, count(*)::bigint faenas from mejor group by jugador_id
  )
  select rank() over (order by t.puntos desc, t.faenas desc), j.apodo, j.curso, t.puntos, t.faenas
  from tot t join tb_jugadores j on j.id = t.jugador_id
  where p_curso is null or j.curso = p_curso
  order by 1, j.apodo
  limit least(greatest(coalesce(p_limite,50),1),200)
$$;

-- Ranking histórico (todas las semanas)
create or replace function public.tb_ranking_historico(p_curso text default null, p_limite int default 50)
returns table (puesto bigint, apodo text, curso text, puntos bigint, faenas bigint)
language sql stable security definer set search_path = public as $$
  with mejor as (select jugador_id, faena, max(puntos) m from tb_puntajes where completada group by jugador_id, faena),
  tot as (select jugador_id, sum(m)::bigint puntos, count(*)::bigint faenas from mejor group by jugador_id)
  select rank() over (order by t.puntos desc, t.faenas desc), j.apodo, j.curso, t.puntos, t.faenas
  from tot t join tb_jugadores j on j.id = t.jugador_id
  where p_curso is null or j.curso = p_curso
  order by 1, j.apodo
  limit least(greatest(coalesce(p_limite,50),1),200)
$$;

-- ---------- Permisos: el navegador (rol anon) solo ejecuta funciones ----------
grant usage on schema public to anon, authenticated;
revoke execute on all functions in schema public from public;
revoke execute on all functions in schema public from anon, authenticated;
grant execute on function
  public.tb_registrar(text,text,text), public.tb_ingresar(text,text), public.tb_salir(uuid),
  public.tb_guardar_partida(uuid,jsonb), public.tb_cargar_partida(uuid),
  public.tb_registrar_puntaje(uuid,text,int),
  public.tb_ranking_semanal(date,text,int), public.tb_ranking_historico(text,int)
to anon, authenticated;

-- ---------- Vista para el docente (solo visible en el panel de Supabase) ----------
create or replace view public.tb_docente_semana with (security_invoker = true) as
  select r.* from public.tb_ranking_semanal(null, null, 200) r;
revoke all on public.tb_docente_semana from anon, authenticated;

-- ---------- Comentarios y contacto (pantalla de inicio) ----------
create table if not exists public.tb_comentarios (
  id        bigint generated always as identity primary key,
  tipo      text not null check (char_length(tipo) <= 30),
  mensaje   text not null check (char_length(mensaje) between 3 and 1000),
  nombre    text check (char_length(nombre) <= 60),
  correo    text check (char_length(correo) <= 120),
  telefono  text check (char_length(telefono) <= 20),
  idioma    text check (char_length(idioma) <= 10),
  creado    timestamptz not null default now()
);
alter table public.tb_comentarios enable row level security;
revoke all on public.tb_comentarios from anon, authenticated;

create or replace function public.tb_comentar(
  p_tipo text, p_mensaje text, p_nombre text default null,
  p_correo text default null, p_telefono text default null, p_idioma text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  -- freno simple contra envíos masivos
  if (select count(*) from tb_comentarios where creado > now() - interval '1 hour') >= 60 then
    raise exception 'Demasiados mensajes, intenta más tarde.';
  end if;
  insert into tb_comentarios (tipo, mensaje, nombre, correo, telefono, idioma)
  values (p_tipo, btrim(p_mensaje), nullif(btrim(p_nombre), ''), nullif(btrim(p_correo), ''),
          nullif(btrim(p_telefono), ''), p_idioma);
end $$;
revoke execute on function public.tb_comentar(text,text,text,text,text,text) from public;
grant execute on function public.tb_comentar(text,text,text,text,text,text) to anon, authenticated;

-- =====================================================================
-- Santiago a Bordo by GeoIAN · se suma a la base de Topoblox (no borra nada).
-- Comentarios con aprobación previa, comuna opcional y ranking de sellos.
-- Para publicar un comentario: Table Editor → tb_comentarios → marcar "publicar".
-- =====================================================================
alter table public.tb_comentarios add column if not exists publicar boolean not null default false;

create or replace function public.tb_santiago_opiniones(p_limite int default 30)
returns table (nombre text, mensaje text, fecha date)
language sql stable security definer set search_path = public as $$
  select coalesce(c.nombre, ''), c.mensaje, (c.creado at time zone 'America/Santiago')::date
  from tb_comentarios c where c.publicar and c.tipo = 'santiago'
  order by c.creado desc limit least(greatest(coalesce(p_limite, 30), 1), 100)
$$;

create table if not exists public.tb_santiago (
  jugador_id  uuid primary key references public.tb_jugadores(id) on delete cascade,
  comuna      text check (char_length(comuna) <= 40),
  sellos      int not null default 0 check (sellos between 0 and 1000),
  museos      int not null default 0 check (museos between 0 and 1000),
  noche       int not null default 0 check (noche between 0 and 1000),
  logrado     timestamptz not null default now()   -- cuándo alcanzó su número actual de sellos
);
alter table public.tb_santiago enable row level security;
revoke all on public.tb_santiago from anon, authenticated;

create or replace function public.tb_santiago_publicar(p_token uuid, p_comuna text, p_sellos int, p_museos int, p_noche int)
returns void language plpgsql security definer set search_path = public as $$
declare v_id uuid := tb_jugador_de(p_token);
begin
  if v_id is null then raise exception 'Sesión expirada; vuelve a ingresar'; end if;
  insert into tb_santiago as s (jugador_id, comuna, sellos, museos, noche)
  values (v_id, nullif(btrim(p_comuna), ''), greatest(0, least(p_sellos, 1000)), greatest(0, least(p_museos, 1000)), greatest(0, least(p_noche, 1000)))
  on conflict (jugador_id) do update set comuna = excluded.comuna, sellos = excluded.sellos, museos = excluded.museos, noche = excluded.noche,
    logrado = case when s.sellos = excluded.sellos then s.logrado else now() end;
end $$;

create or replace function public.tb_santiago_borrar(p_token uuid)
returns void language sql security definer set search_path = public as $$
  delete from tb_santiago where jugador_id = tb_jugador_de(p_token)
$$;

create or replace function public.tb_santiago_ranking(p_limite int default 30)
returns table (puesto bigint, apodo text, sellos int, museos int, noche int)
language sql stable security definer set search_path = public as $$
  select rank() over (order by s.sellos desc, s.logrado), j.apodo, s.sellos, s.museos, s.noche
  from tb_santiago s join tb_jugadores j on j.id = s.jugador_id where s.sellos > 0
  order by 1, j.apodo limit least(greatest(coalesce(p_limite, 30), 1), 100)
$$;

-- por privacidad, una comuna aparece solo cuando participan 3 personas o más
create or replace function public.tb_santiago_comunas()
returns table (comuna text, jugadores bigint, sellos bigint)
language sql stable security definer set search_path = public as $$
  select s.comuna, count(*), sum(s.sellos)::bigint from tb_santiago s where s.comuna is not null
  group by s.comuna having count(*) >= 3 order by 3 desc, 1
$$;

revoke execute on function public.tb_santiago_opiniones(int), public.tb_santiago_publicar(uuid,text,int,int,int),
  public.tb_santiago_borrar(uuid), public.tb_santiago_ranking(int), public.tb_santiago_comunas() from public;
grant execute on function public.tb_santiago_opiniones(int), public.tb_santiago_publicar(uuid,text,int,int,int),
  public.tb_santiago_borrar(uuid), public.tb_santiago_ranking(int), public.tb_santiago_comunas() to anon, authenticated;
