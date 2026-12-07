ALTER TABLE businesses ADD COLUMN is_demo boolean NOT NULL DEFAULT false;

CREATE TABLE user_credentials (
  user_id uuid PRIMARY KEY REFERENCES users(id),
  username varchar(40) NOT NULL,
  password_hash text NOT NULL,
  session_version integer NOT NULL DEFAULT 1,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_credentials_username_format CHECK (username ~ '^[a-z0-9._-]{3,40}$'),
  CONSTRAINT user_credentials_username_key UNIQUE (username)
);

ALTER TABLE user_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_credentials FORCE ROW LEVEL SECURITY;

CREATE FUNCTION app.login_credentials(p_username text)
RETURNS TABLE (user_id uuid, password_hash text, session_version integer, locked_until timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT c.user_id, c.password_hash, c.session_version, c.locked_until
  FROM public.user_credentials c
  WHERE c.username = lower(p_username)
$$;

CREATE FUNCTION app.record_login(p_user_id uuid, p_success boolean)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  UPDATE public.user_credentials
  SET failed_attempts = CASE
        WHEN p_success OR failed_attempts + 1 >= 5 THEN 0
        ELSE failed_attempts + 1
      END,
      locked_until = CASE
        WHEN p_success THEN NULL
        WHEN failed_attempts + 1 >= 5 THEN now() + interval '15 minutes'
        ELSE locked_until
      END,
      updated_at = now()
  WHERE user_id = p_user_id
$$;

CREATE FUNCTION app.session_memberships(p_user_id uuid, p_session_version integer)
RETURNS TABLE (
  business_id uuid,
  business_name text,
  role text,
  is_demo boolean,
  demo_staff_user_id uuid,
  full_name text,
  username text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    b.id,
    b.name,
    m.role,
    b.is_demo,
    CASE WHEN b.is_demo AND m.role = 'owner' THEN (
      SELECT s.user_id FROM public.memberships s
      WHERE s.business_id = b.id AND s.role = 'staff'
      ORDER BY s.created_at, s.user_id
      LIMIT 1
    ) END,
    u.full_name,
    c.username
  FROM public.user_credentials c
  JOIN public.users u ON u.id = c.user_id
  JOIN public.memberships m ON m.user_id = c.user_id
  JOIN public.businesses b ON b.id = m.business_id
  WHERE c.user_id = p_user_id
  AND c.session_version = p_session_version
  AND b.is_active IS NOT FALSE
  ORDER BY b.name, b.id
$$;

CREATE FUNCTION app.business_logins()
RETURNS TABLE (user_id uuid, username text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT c.user_id, c.username
  FROM public.user_credentials c
  JOIN public.memberships m ON m.user_id = c.user_id
  WHERE m.business_id = app.current_business_id()
  AND app.member_role() = 'owner'
$$;

REVOKE ALL ON FUNCTION app.login_credentials(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_login(uuid, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.session_memberships(uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.business_logins() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.login_credentials(text) TO app_user;
GRANT EXECUTE ON FUNCTION app.record_login(uuid, boolean) TO app_user;
GRANT EXECUTE ON FUNCTION app.session_memberships(uuid, integer) TO app_user;
GRANT EXECUTE ON FUNCTION app.business_logins() TO app_user;

CREATE POLICY memberships_owner_reads_business ON memberships FOR SELECT
USING (business_id = app.current_business_id() AND app.member_role() = 'owner');
