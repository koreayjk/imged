-- 0010: 선생님 이메일 미리 등록
--
-- 0009까지는 선생님이 먼저 가입해야 관리자가 지정할 수 있었다. 그래서 선생님이 처음
-- 가입하면 학생으로 취급되어 영어 선별 테스트 화면부터 나왔다.
-- 이제 관리자가 이메일을 미리 넣어 두면, 그 이메일로 가입하는 순간 선생님이 되어
-- 테스트 없이 바로 반 관리 화면으로 들어간다.
--
-- Supabase SQL Editor에 통째로 붙여 실행한다. 여러 번 실행해도 안전하다. (0009 다음에 실행)

create table if not exists public.teacher_invites (
  email text primary key check (email = lower(email)),
  invited_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);

alter table public.teacher_invites enable row level security;

drop policy if exists "admin reads teacher_invites" on public.teacher_invites;
create policy "admin reads teacher_invites" on public.teacher_invites for select
  using (public.is_admin());
-- 넣고 지우는 것은 set_teacher()로만 한다 (insert·delete 정책 없음).
grant select on public.teacher_invites to authenticated;

-- ─────────────────────────────────────────────── 가입할 때 등록된 이메일이면 선생님으로
-- 가입 트리거(handle_new_user)가 profiles 행을 넣는 순간에 끼어든다.
create or replace function public.apply_teacher_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
begin
  if new.role = 'student' then
    select lower(u.email) into v_email from auth.users u where u.id = new.id;
    if v_email is not null and exists (select 1 from public.teacher_invites i where i.email = v_email) then
      new.role := 'teacher';
      delete from public.teacher_invites where email = v_email;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists apply_teacher_invite on public.profiles;
create trigger apply_teacher_invite
  before insert on public.profiles
  for each row execute function public.apply_teacher_invite();

-- ─────────────────────────────────────────────── 선생님 지정 (관리자)
-- 이미 가입한 이메일이면 바로 선생님으로 바꾸고, 아직 가입 전이면 등록해 둔다.
-- p_on = false 는 선생님 자격 해제 또는 등록 취소.
create or replace function public.set_teacher(p_email text, p_on boolean)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_uid uuid;
  v_p public.profiles;
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  select u.id into v_uid from auth.users u where lower(u.email) = v_email;

  if v_uid is null then
    if p_on then
      -- 학생용 가짜 주소는 등록할 수 없다 (다음에 만들 학생 계정이 선생님이 되어 버린다)
      if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or v_email like '%@students.imged.invalid' then
        raise exception 'BAD_EMAIL';
      end if;
      insert into public.teacher_invites (email, invited_by) values (v_email, auth.uid())
      on conflict (email) do nothing;
      return jsonb_build_object('pending', true, 'email', v_email);
    end if;
    delete from public.teacher_invites where email = v_email;
    if not found then raise exception 'USER_NOT_FOUND'; end if;
    return jsonb_build_object('pending', false, 'email', v_email, 'removed', true);
  end if;

  select * into v_p from public.profiles where id = v_uid;
  if v_p.id is null then raise exception 'USER_NOT_FOUND'; end if;
  if v_p.role = 'admin' then raise exception 'IS_ADMIN'; end if;
  update public.profiles set role = case when p_on then 'teacher' else 'student' end where id = v_uid;
  delete from public.teacher_invites where email = v_email;
  return jsonb_build_object('pending', false, 'id', v_uid, 'name', v_p.name,
                            'role', case when p_on then 'teacher' else 'student' end);
end $$;

revoke all on function public.set_teacher(text, boolean) from public, anon;
grant execute on function public.set_teacher(text, boolean) to authenticated;
revoke all on function public.apply_teacher_invite() from public, anon, authenticated;

notify pgrst, 'reload schema';
