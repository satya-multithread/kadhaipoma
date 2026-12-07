-- Who may do what (services/permissions.ts, PLAN.md §1). Helpers are security definer so policies stay short and
-- don't recurse. RLS is on for every table; anything not granted here is refused.

-- On the profile: the bride/groom, or an active linked family member or well-wisher.
create function public.is_member_of(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = p and candidate_user_id = auth.uid())
      or exists (select 1 from public.family_links where profile_id = p and guardian_user_id = auth.uid() and status = 'active');
$$;

-- On the profile and not a friend/well-wisher: may edit, invite, chat, change settings.
create function public.is_family_of(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = p and candidate_user_id = auth.uid())
      or exists (select 1 from public.family_links
                 where profile_id = p and guardian_user_id = auth.uid() and status = 'active' and relationship <> 'other');
$$;

-- Sends and answers invites: the bride/groom if on the app, otherwise their family (not well-wishers).
create function public.can_decide_for(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles pr
    where pr.id = p
      and (pr.candidate_user_id = auth.uid()
           or (pr.candidate_user_id is null and exists (
                 select 1 from public.family_links
                 where profile_id = p and guardian_user_id = auth.uid() and status = 'active' and relationship <> 'other')))
  );
$$;

create function public.accepted_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.interests
                 where status = 'accepted'
                   and ((from_profile_id = a and to_profile_id = b) or (from_profile_id = b and to_profile_id = a)));
$$;

-- Whether the signed-in user may see profile p's photos: their own profile; photos open to everyone on an active
-- profile; or an accepted invite between p and a profile they're on.
create function public.can_see_photos(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_member_of(p)
      or exists (select 1 from public.profiles where id = p and status = 'active' and photo_visibility = 'everyone')
      or exists (
        select 1 from public.interests i
        where i.status = 'accepted'
          and ((i.from_profile_id = p and public.is_member_of(i.to_profile_id))
            or (i.to_profile_id = p and public.is_member_of(i.from_profile_id))));
$$;

-- Two accounts share a profile (for showing family members' names to each other).
create function public.shares_profile_with(account uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles pr
    where (pr.candidate_user_id = account or exists (
             select 1 from public.family_links l where l.profile_id = pr.id and l.guardian_user_id = account and l.status = 'active'))
      and public.is_member_of(pr.id));
$$;

-- ───────────── Row level security ─────────────

alter table public.accounts               enable row level security;
alter table public.profiles               enable row level security;  -- no policies: read/write via RPCs only
alter table public.profile_private        enable row level security;
alter table public.family_links           enable row level security;
alter table public.family_invites         enable row level security;
alter table public.birth_details          enable row level security;
alter table public.horoscopes             enable row level security;
alter table public.interest_tags          enable row level security;
alter table public.profile_interests      enable row level security;
alter table public.shortlists             enable row level security;
alter table public.hidden_profiles        enable row level security;
alter table public.interests              enable row level security;
alter table public.profile_contacts       enable row level security;
alter table public.conversation_messages  enable row level security;
alter table public.notifications_seen     enable row level security;
alter table public.profile_photos         enable row level security;
alter table public.saved_reports          enable row level security;

-- Nothing for signed-out visitors.
revoke all on all tables in schema public from anon;

-- accounts: own row, and names of people on the same profile. Created by RPCs; own name/settings editable.
create policy accounts_read on public.accounts for select to authenticated
  using (id = auth.uid() or public.shares_profile_with(id));
create policy accounts_update on public.accounts for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.accounts from authenticated;
grant update (onboarding_step, notify_invites) on public.accounts to authenticated;

-- profiles: no direct access at all.
revoke all on public.profiles from authenticated;

create policy private_rw on public.profile_private for all to authenticated
  using (public.is_family_of(profile_id)) with check (public.is_family_of(profile_id));

-- family_links: people on the profile see who else is on it. Joining happens through RPCs.
create policy links_read on public.family_links for select to authenticated using (public.is_member_of(profile_id));
revoke insert, update, delete on public.family_links from authenticated;

-- family_invites: the profile's family sees and cancels its invites. Created/redeemed through RPCs.
create policy invites_read on public.family_invites for select to authenticated using (public.is_family_of(profile_id));
create policy invites_cancel on public.family_invites for update to authenticated
  using (public.is_family_of(profile_id)) with check (public.is_family_of(profile_id) and status = 'cancelled');
revoke insert, update, delete on public.family_invites from authenticated;
grant update (status) on public.family_invites to authenticated;

-- birth details: only people on the profile; written by its family.
create policy birth_read on public.birth_details for select to authenticated using (public.is_member_of(profile_id));
create policy birth_write on public.birth_details for insert to authenticated with check (public.is_family_of(profile_id));
create policy birth_update on public.birth_details for update to authenticated
  using (public.is_family_of(profile_id)) with check (public.is_family_of(profile_id));

-- horoscopes: own profile only. Other families get rasi/star through the feed RPC, never the porutham key.
create policy horo_read on public.horoscopes for select to authenticated using (public.is_member_of(profile_id));
create policy horo_write on public.horoscopes for insert to authenticated with check (public.is_family_of(profile_id));
create policy horo_update on public.horoscopes for update to authenticated
  using (public.is_family_of(profile_id)) with check (public.is_family_of(profile_id));

-- interest catalogue: approved tags and your own "Other" entries; you may add unapproved ones.
create policy tags_read on public.interest_tags for select to authenticated using (approved or created_by = auth.uid());
create policy tags_add on public.interest_tags for insert to authenticated
  with check (not approved and created_by = auth.uid());
revoke update, delete on public.interest_tags from authenticated;

create policy pint_read on public.profile_interests for select to authenticated using (public.is_member_of(profile_id));
create policy pint_add on public.profile_interests for insert to authenticated with check (public.is_family_of(profile_id));
create policy pint_del on public.profile_interests for delete to authenticated using (public.is_family_of(profile_id));

-- favourites: shared by everyone on the profile (well-wishers recommend this way).
create policy sl_read on public.shortlists for select to authenticated using (public.is_member_of(for_profile_id));
create policy sl_add on public.shortlists for insert to authenticated
  with check (public.is_member_of(for_profile_id) and added_by = auth.uid()
              and (suggested_by is null or suggested_by = auth.uid()));
create policy sl_update on public.shortlists for update to authenticated
  using (public.is_member_of(for_profile_id)) with check (public.is_member_of(for_profile_id) and (suggested_by is null or suggested_by = auth.uid()));
create policy sl_del on public.shortlists for delete to authenticated using (public.is_member_of(for_profile_id));

-- "Don't show": per person.
create policy hidden_rw on public.hidden_profiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- invites between families: people on either profile read them. Sent/answered only through RPCs.
create policy interests_read on public.interests for select to authenticated
  using (public.is_member_of(from_profile_id) or public.is_member_of(to_profile_id));
revoke insert, update, delete on public.interests from authenticated;

-- contacts: own family only; other families go through contact_card() (masked until accepted).
create policy contacts_rw on public.profile_contacts for all to authenticated
  using (public.is_family_of(profile_id)) with check (public.is_family_of(profile_id));

-- conversations: family (not well-wishers) of either side, only while the invite stays accepted.
create policy convo_read on public.conversation_messages for select to authenticated
  using ((public.is_family_of(profile_a) or public.is_family_of(profile_b)) and public.accepted_between(profile_a, profile_b));
revoke insert, update, delete on public.conversation_messages from authenticated;

create policy seen_rw on public.notifications_seen for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- photo rows: same rule as the images themselves.
create policy photos_read on public.profile_photos for select to authenticated using (public.can_see_photos(profile_id));
create policy photos_add on public.profile_photos for insert to authenticated with check (public.is_family_of(profile_id));
create policy photos_update on public.profile_photos for update to authenticated
  using (public.is_family_of(profile_id)) with check (public.is_family_of(profile_id));
create policy photos_del on public.profile_photos for delete to authenticated using (public.is_family_of(profile_id));

-- paid reports: kept with the profile that bought them.
create policy reports_read on public.saved_reports for select to authenticated using (public.is_member_of(profile_id));
create policy reports_add on public.saved_reports for insert to authenticated with check (public.is_family_of(profile_id));
create policy reports_del on public.saved_reports for delete to authenticated using (public.is_family_of(profile_id));

grant select, insert, update, delete on
  public.profile_private, public.birth_details, public.horoscopes, public.profile_interests, public.shortlists,
  public.hidden_profiles, public.profile_contacts, public.notifications_seen, public.profile_photos, public.saved_reports
  to authenticated;
grant select on public.accounts, public.family_links, public.family_invites, public.interests, public.conversation_messages to authenticated;
grant select, insert on public.interest_tags to authenticated;
