ALTER FUNCTION public.reject_usage_mutation() SET search_path = public, pg_temp;

-- Usage history is append-only, so parent records must be retained for auditability.
ALTER TABLE public.usage_events DROP CONSTRAINT usage_events_room_id_fkey;
ALTER TABLE public.usage_events ADD CONSTRAINT usage_events_room_id_fkey
  FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE RESTRICT;
ALTER TABLE public.usage_events DROP CONSTRAINT usage_events_org_id_fkey;
ALTER TABLE public.usage_events ADD CONSTRAINT usage_events_org_id_fkey
  FOREIGN KEY (org_id) REFERENCES public.organizations(id) ON DELETE RESTRICT;

CREATE INDEX study_materials_org_idx ON public.study_materials(org_id);
CREATE INDEX usage_events_room_idx ON public.usage_events(room_id);
