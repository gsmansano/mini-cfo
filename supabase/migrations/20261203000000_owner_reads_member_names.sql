CREATE FUNCTION app.is_business_member(target_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.memberships
    WHERE user_id = target_user_id
    AND business_id = app.current_business_id()
  )
$$;

REVOKE ALL ON FUNCTION app.is_business_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.is_business_member(uuid) TO app_user;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;

CREATE POLICY users_owner_reads_members ON users FOR SELECT
USING (app.member_role() = 'owner' AND app.is_business_member(id));

GRANT SELECT (id, full_name) ON users TO app_user;
