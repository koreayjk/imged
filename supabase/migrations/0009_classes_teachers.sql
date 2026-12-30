-- 0009: 반(학급) · 담임 선생님 · 이메일 없는 학생 계정
--
-- 지금까지는 학생이 혼자 쓰는 구조에 전체를 보는 관리자 화면 하나뿐이었다.
-- 교실에서 쓰려면 선생님이 자기 반 학생만 보고, 이메일이 없는 아이들에게
-- 아이디와 비밀번호를 만들어 줄 수 있어야 한다.
--
--   · 역할에 teacher 추가 (관리자가 지정)
--   · classes 테이블 — 선생님 한 명이 반 하나를 맡는다
--   · 선생님은 자기 반 학생의 프로필·학습 기록만 읽는다 (RLS)
--   · 학생 계정 일괄 생성: 아이디 = 반 코드 + 번호 (예: mango07), 비밀번호 = 숫자 6자리
--   · 선생님의 설정 변경(과정·레벨·시작일·선별 재응시)은 profiles.teacher_set에 남기고,
--     학생 앱이 다음 접속 때 반영한다 (학생 쪽 저장과 서로 덮어쓰지 않게 하기 위함)
--
-- Supabase SQL Editor에 통째로 붙여 실행한다. 여러 번 실행해도 안전하다.

create extension if not exists pgcrypto with schema extensions;

-- ─────────────────────────────────────────────── 역할
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('student', 'teacher', 'admin'));

-- ─────────────────────────────────────────────── 반
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  -- 학생 아이디의 앞부분이 된다. 소문자만 쓰는 이유: 숫자가 섞이면 '반 코드 + 번호'가 다른 반과 겹칠 수 있다.
  code text not null unique check (code ~ '^[a-z]{2,8}$'),
  teacher_id uuid references public.profiles on delete set null,
  next_seat int not null default 1,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists class_id uuid references public.classes on delete set null,
  add column if not exists login_id text unique,          -- 선생님이 만든 계정의 아이디 (이메일 가입자는 null)
  add column if not exists teacher_set jsonb,             -- {키: {v: 값, at: 시각}} — 선생님이 바꾼 설정
  add column if not exists teacher_note text;             -- 선생님 메모 (학생 화면에는 보이지 않는다)

create index if not exists profiles_class_idx on public.profiles (class_id);
create index if not exists classes_teacher_idx on public.classes (teacher_id);

-- ─────────────────────────────────────────────── 권한 판정 함수
-- 정책 안에서 profiles ↔ classes를 서로 조회하면 RLS가 무한히 되물리므로 security definer로 뺀다.
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role in ('teacher', 'admin')) $$;

-- 이 학생이 내가 맡은 반의 학생인가 (선생님 자격이 유지되고 있을 때만)
create or replace function public.teaches(student uuid) returns boolean
language sql stable security definer set search_path = '' as
$$
  select exists (
    select 1
    from public.profiles s
    join public.classes c on c.id = s.class_id
    join public.profiles t on t.id = c.teacher_id
    where s.id = student and c.teacher_id = auth.uid() and t.role in ('teacher', 'admin')
  )
$$;

create or replace function public.my_class_id() returns uuid
language sql stable security definer set search_path = '' as
$$ select class_id from public.profiles where id = auth.uid() $$;

-- ─────────────────────────────────────────────── RLS
alter table public.classes enable row level security;

drop policy if exists "read classes" on public.classes;
create policy "read classes" on public.classes for select
  using (teacher_id = auth.uid() or public.is_admin() or id = public.my_class_id());

drop policy if exists "staff update classes" on public.classes;
create policy "staff update classes" on public.classes for update
  using (public.is_admin() or (teacher_id = auth.uid() and public.is_staff()))
  with check (public.is_admin() or (teacher_id = auth.uid() and public.is_staff()));

drop policy if exists "staff delete classes" on public.classes;
create policy "staff delete classes" on public.classes for delete
  using (public.is_admin() or (teacher_id = auth.uid() and public.is_staff()));
-- 반 만들기는 create_class()로만 한다 (insert 정책 없음).

drop policy if exists "teacher reads class students" on public.profiles;
create policy "teacher reads class students" on public.profiles for select
  using (public.teaches(id));

drop policy if exists "teacher reads class state" on public.student_state;
create policy "teacher reads class state" on public.student_state for select
  using (public.teaches(user_id));

-- ─────────────────────────────────────────────── 권한 관련 열 보호
-- 기존 "self update profile" 정책은 본인 행 전체를 고칠 수 있어, 학생이 API로 자기 role을
-- admin으로 바꿀 수 있었다. 앱에서 직접 들어온 수정은 아래 열을 건드리지 못하게 막는다.
-- (선생님·관리자용 함수는 security definer라 current_user가 달라 이 제한을 받지 않는다.)
create or replace function public.protect_profile_columns() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    new.role := old.role;
    new.class_id := old.class_id;
    new.login_id := old.login_id;
    new.teacher_set := old.teacher_set;
    new.teacher_note := old.teacher_note;
  end if;
  return new;
end $$;

drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ─────────────────────────────────────────────── 반 만들기
create or replace function public.create_class(p_name text, p_code text)
returns public.classes
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := lower(btrim(coalesce(p_code, '')));
  v_name text := btrim(coalesce(p_name, ''));
  v_row public.classes;
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if v_name = '' or char_length(v_name) > 60 then raise exception 'BAD_NAME'; end if;
  if v_code !~ '^[a-z]{2,8}$' then raise exception 'BAD_CODE'; end if;
  if exists (select 1 from public.classes where code = v_code) then raise exception 'CODE_TAKEN'; end if;
  insert into public.classes (name, code, teacher_id) values (v_name, v_code, auth.uid())
  returning * into v_row;
  return v_row;
end $$;

-- ─────────────────────────────────────────────── 학생 계정 일괄 생성 (이메일 없이)
-- Supabase 로그인은 이메일이 필요하므로, 실제로는 '아이디@students.imged.invalid'라는
-- 받을 수 없는 주소로 계정을 만든다 (.invalid는 메일이 절대 가지 않는 예약 도메인).
-- 학생은 아이디와 비밀번호만 입력하고, 앱이 뒤에 도메인을 붙여 로그인한다.
-- 비밀번호는 한 번만 돌려준다. 저장하지 않으므로 잊으면 재설정한다.
create or replace function public.create_students(p_class uuid, p_names text[], p_native_lang text default 'my')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_class public.classes;
  v_name text;
  v_login text;
  v_email text;
  v_pw text;
  v_uid uuid;
  v_seat int;
  v_out jsonb := '[]'::jsonb;
begin
  select * into v_class from public.classes where id = p_class for update;
  if v_class.id is null then raise exception 'CLASS_NOT_FOUND'; end if;
  if not (public.is_admin() or (v_class.teacher_id = auth.uid() and public.is_staff())) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_native_lang is null or p_native_lang not in ('en', 'ko', 'zh', 'th', 'my') then raise exception 'BAD_LANG'; end if;
  if coalesce(array_length(p_names, 1), 0) = 0 then raise exception 'NO_NAMES'; end if;
  if array_length(p_names, 1) > 60 then raise exception 'TOO_MANY'; end if;

  v_seat := v_class.next_seat;
  foreach v_name in array p_names loop
    v_name := left(btrim(coalesce(v_name, '')), 60);
    continue when v_name = '';

    loop   -- 이미 쓰인 번호는 건너뛴다
      v_login := v_class.code || lpad(v_seat::text, 2, '0');
      v_email := v_login || '@students.imged.invalid';
      v_seat := v_seat + 1;
      exit when not exists (select 1 from auth.users u where u.email = v_email)
            and not exists (select 1 from public.profiles p where p.login_id = v_login);
    end loop;

    v_pw := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
    v_uid := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
      extensions.crypt(v_pw, extensions.gen_salt('bf', 10)), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('name', v_name, 'native_lang', p_native_lang),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      v_uid::text, v_uid,
      jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
      'email', now(), now(), now()
    );

    -- 가입 트리거(handle_new_user)가 profiles 행을 만든다. 트리거가 없는 환경에서도 되도록 한 번 더 넣는다.
    insert into public.profiles (id, name, native_lang, role)
    values (v_uid, v_name, p_native_lang, 'student')
    on conflict (id) do nothing;
    update public.profiles
      set name = v_name, native_lang = p_native_lang, class_id = p_class, login_id = v_login
      where id = v_uid;

    v_out := v_out || jsonb_build_object('id', v_uid, 'name', v_name, 'login_id', v_login, 'password', v_pw);
  end loop;

  update public.classes set next_seat = v_seat where id = p_class;
  return v_out;
end $$;

-- ─────────────────────────────────────────────── 비밀번호 재설정
-- 선생님이 만든 계정만 대상이다. 이메일로 직접 가입한 사람의 계정을 선생님이 가져갈 수 없게 한다.
create or replace function public.reset_student_password(p_student uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.profiles;
  v_pw text;
begin
  select * into v_p from public.profiles where id = p_student;
  if v_p.id is null or v_p.role <> 'student' or v_p.login_id is null then raise exception 'NOT_FOUND'; end if;
  if not (public.is_admin() or public.teaches(p_student)) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  v_pw := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  update auth.users
    set encrypted_password = extensions.crypt(v_pw, extensions.gen_salt('bf', 10)), updated_at = now()
    where id = p_student;
  return v_pw;
end $$;

-- ─────────────────────────────────────────────── 학생 정보·설정 변경
-- p_patch 키: name, note, class_id, settings
-- settings 키: duration, levelMath, levelEnglish, startedAt, rescreen
--   각 키를 {v, at}으로 teacher_set에 쌓는다. 학생 앱은 마지막으로 반영한 시각보다
--   새로운 키만 적용하므로, 예전에 내린 설정이 뒤늦게 다시 적용되는 일이 없다.
create or replace function public.teacher_update_student(p_student uuid, p_patch jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.profiles;
  v_s jsonb := coalesce(p_patch -> 'settings', '{}'::jsonb);
  v_add jsonb := '{}'::jsonb;
  v_at text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"');
  v_txt text;
  v_class uuid;
begin
  select * into v_p from public.profiles where id = p_student;
  if v_p.id is null or v_p.role <> 'student' then raise exception 'NOT_FOUND'; end if;
  if not (public.is_admin() or public.teaches(p_student)) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;

  if p_patch ? 'name' then
    v_txt := btrim(coalesce(p_patch ->> 'name', ''));
    if v_txt = '' or char_length(v_txt) > 60 then raise exception 'BAD_NAME'; end if;
    update public.profiles set name = v_txt where id = p_student;
  end if;

  if p_patch ? 'note' then
    update public.profiles set teacher_note = nullif(left(coalesce(p_patch ->> 'note', ''), 2000), '') where id = p_student;
  end if;

  if p_patch ? 'class_id' then
    if p_patch ->> 'class_id' is null then
      update public.profiles set class_id = null where id = p_student;      -- 반에서 내보내기
    else
      v_class := (p_patch ->> 'class_id')::uuid;
      if not exists (
        select 1 from public.classes c
        where c.id = v_class and (public.is_admin() or (c.teacher_id = auth.uid() and public.is_staff()))
      ) then raise exception 'CLASS_NOT_FOUND'; end if;
      update public.profiles set class_id = v_class where id = p_student;
    end if;
  end if;

  if v_s ? 'duration' then
    v_txt := v_s ->> 'duration';
    if v_txt not in ('f1', 'f2', 'f3', '6m', '1y') then raise exception 'BAD_DURATION'; end if;
    v_add := v_add || jsonb_build_object('duration', jsonb_build_object('v', v_txt, 'at', v_at));
  end if;
  if v_s ? 'levelMath' then
    v_txt := v_s ->> 'levelMath';
    if v_txt not in ('basic', 'inter', 'adv') then raise exception 'BAD_LEVEL'; end if;
    v_add := v_add || jsonb_build_object('levelMath', jsonb_build_object('v', v_txt, 'at', v_at));
  end if;
  if v_s ? 'levelEnglish' then
    v_txt := v_s ->> 'levelEnglish';
    if v_txt not in ('basic', 'inter', 'adv') then raise exception 'BAD_LEVEL'; end if;
    v_add := v_add || jsonb_build_object('levelEnglish', jsonb_build_object('v', v_txt, 'at', v_at));
  end if;
  if v_s ? 'startedAt' then
    v_txt := v_s ->> 'startedAt';
    if v_txt !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'BAD_DATE'; end if;
    perform v_txt::date;
    v_add := v_add || jsonb_build_object('startedAt', jsonb_build_object('v', v_txt, 'at', v_at));
  end if;
  if coalesce((v_s ->> 'rescreen')::boolean, false) then
    v_add := v_add || jsonb_build_object('rescreen', jsonb_build_object('v', true, 'at', v_at));
  end if;

  if v_add <> '{}'::jsonb then
    update public.profiles set teacher_set = coalesce(teacher_set, '{}'::jsonb) || v_add where id = p_student;
  end if;
end $$;

-- ─────────────────────────────────────────────── 학생 계정 삭제
-- 학습 기록까지 모두 지워진다. 선생님은 자기가 만든(아이디 로그인) 계정만 지울 수 있다.
create or replace function public.delete_student(p_student uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.profiles;
begin
  select * into v_p from public.profiles where id = p_student;
  if v_p.id is null or v_p.role <> 'student' then raise exception 'NOT_FOUND'; end if;
  if not (public.is_admin() or (public.teaches(p_student) and v_p.login_id is not null)) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  delete from auth.users where id = p_student;      -- profiles · student_state 등은 연쇄 삭제
end $$;

-- ─────────────────────────────────────────────── 선생님 지정 (관리자)
create or replace function public.set_teacher(p_email text, p_on boolean)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid;
  v_p public.profiles;
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  select u.id into v_uid from auth.users u where lower(u.email) = lower(btrim(coalesce(p_email, '')));
  if v_uid is null then raise exception 'USER_NOT_FOUND'; end if;
  select * into v_p from public.profiles where id = v_uid;
  if v_p.id is null then raise exception 'USER_NOT_FOUND'; end if;
  if v_p.role = 'admin' then raise exception 'IS_ADMIN'; end if;
  update public.profiles set role = case when p_on then 'teacher' else 'student' end where id = v_uid;
  return jsonb_build_object('id', v_uid, 'name', v_p.name, 'role', case when p_on then 'teacher' else 'student' end);
end $$;

-- 선생님 자격 회수 (관리자). 맡았던 반과 학생 계정은 그대로 남고, 관리자만 볼 수 있게 된다.
create or replace function public.revoke_teacher(p_user uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  update public.profiles set role = 'student' where id = p_user and role = 'teacher';
  if not found then raise exception 'USER_NOT_FOUND'; end if;
end $$;

-- ─────────────────────────────────────────────── 반 코드로 들어가기 (이메일로 가입한 학생)
create or replace function public.join_class(p_code text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_class public.classes;
begin
  if auth.uid() is null then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  select * into v_class from public.classes where code = lower(btrim(coalesce(p_code, '')));
  if v_class.id is null then raise exception 'CLASS_NOT_FOUND'; end if;
  -- 이미 반이 있는 학생은 스스로 옮길 수 없다 (옮기는 것은 선생님이 한다)
  update public.profiles set class_id = v_class.id
    where id = auth.uid() and role = 'student' and class_id is null;
  if not found then raise exception 'ALREADY_IN_CLASS'; end if;
  return v_class.name;
end $$;

-- ─────────────────────────────────────────────── 실행 권한: 로그인 사용자만
do $$
declare f text;
begin
  foreach f in array array[
    'public.create_class(text, text)',
    'public.create_students(uuid, text[], text)',
    'public.reset_student_password(uuid)',
    'public.teacher_update_student(uuid, jsonb)',
    'public.delete_student(uuid)',
    'public.set_teacher(text, boolean)',
    'public.revoke_teacher(uuid)',
    'public.join_class(text)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

grant select, update, delete on public.classes to authenticated;

-- API가 새 테이블·함수를 바로 알아보게 한다
notify pgrst, 'reload schema';
