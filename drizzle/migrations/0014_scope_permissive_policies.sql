DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('pirate_collection_events','auth read collection events'),
    ('player_relations','auth read player relations'),
    ('alliance_relations','auth read alliance relations'),
    ('highscore_target_status','auth read hs target status'),
    ('ikariam_accounts','auth read accounts'),
    ('pirate_regions','auth read regions'),
    ('pirate_rounds','auth read rounds'),
    ('pirate_region_items','auth read region items'),
    ('pirate_target_status','auth read target status'),
    ('pirate_region_players','region players readable by authenticated'),
    ('pirate_player_assignments','Authenticated can read player assignments'),
    ('pirate_missions','auth read missions'),
    ('user_roles','auth read roles'),
    ('audit_logs','auth read audit'),
    ('highscore_submissions','auth read submissions')
  ) AS t(tbl, pol) LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I USING (alliance_id = public.current_alliance_id())', r.pol, r.tbl);
  END LOOP;
END $$;

ALTER POLICY "auth read profiles" ON public.profiles
  USING ((id = auth.uid()) OR public.is_system_admin(auth.uid()) OR public.is_alliance_member(id, public.current_alliance_id()));

ALTER POLICY "auth read settings" ON public.app_settings
  USING (public.has_role(auth.uid(), 'admin'::app_role));

ALTER POLICY "auth insert hs target status" ON public.highscore_target_status WITH CHECK (alliance_id = public.current_alliance_id());
ALTER POLICY "auth update hs target status" ON public.highscore_target_status USING (alliance_id = public.current_alliance_id());
ALTER POLICY "auth insert cluster status" ON public.pirate_cluster_status WITH CHECK (alliance_id = public.current_alliance_id());
ALTER POLICY "auth update cluster status" ON public.pirate_cluster_status USING (alliance_id = public.current_alliance_id());
ALTER POLICY "auth insert target status" ON public.pirate_target_status WITH CHECK (alliance_id = public.current_alliance_id());
ALTER POLICY "auth update target status" ON public.pirate_target_status USING (alliance_id = public.current_alliance_id());