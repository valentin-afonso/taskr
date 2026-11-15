-- D-62 (P-14): demo sandboxes. `pnpm db:seed-template` writes a hidden template workspace (demo_template);
-- clone_demo_workspace() copies it for a visitor in one round trip, so the Worker spends almost no CPU on it (H-01).
-- Ids are remapped with md5(new workspace id || old id): deterministic within a clone, no mapping table needed.
-- The template placeholder user (demo_template.visitor_id) becomes the visitor; the bots stay shared (D-24).
-- Timestamps move by now() - anchored_at, calendar dates by the same number of UTC days.

CREATE FUNCTION demo_uuid(p_salt text, p_id uuid) RETURNS uuid
LANGUAGE sql IMMUTABLE PARALLEL SAFE
AS $$ SELECT md5(p_salt || p_id::text)::uuid $$;
--> statement-breakpoint
CREATE FUNCTION demo_user(p_id text, p_visitor text, p_user text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE
AS $$ SELECT CASE WHEN p_id = p_visitor THEN p_user ELSE p_id END $$;
--> statement-breakpoint
-- One value (from / to) of a task_event payload: ids of columns, versions and tags are remapped, the visitor is
-- replaced, dates are shifted. Titles, types and other texts are copied as they are.
CREATE FUNCTION demo_payload_value(
  p_field text, p_value jsonb, p_salt text, p_visitor text, p_user text, p_days integer
) RETURNS jsonb
LANGUAGE sql IMMUTABLE PARALLEL SAFE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_value IS NULL OR jsonb_typeof(p_value) = 'null' THEN p_value
    WHEN p_field IN ('status', 'version') AND jsonb_typeof(p_value) = 'string'
      THEN to_jsonb(demo_uuid(p_salt, (p_value #>> '{}')::uuid)::text)
    WHEN p_field = 'tags' AND jsonb_typeof(p_value) = 'array'
      THEN (
        SELECT coalesce(jsonb_agg(to_jsonb(demo_uuid(p_salt, (e #>> '{}')::uuid)::text) ORDER BY o), '[]'::jsonb)
        FROM jsonb_array_elements(p_value) WITH ORDINALITY AS a(e, o)
      )
    WHEN p_field = 'assignee' AND jsonb_typeof(p_value) = 'string'
      THEN to_jsonb(demo_user(p_value #>> '{}', p_visitor, p_user))
    WHEN p_field IN ('start_date', 'due_date') AND jsonb_typeof(p_value) = 'string'
      THEN to_jsonb(((p_value #>> '{}')::date + p_days)::text)
    ELSE p_value
  END
$$;
--> statement-breakpoint
CREATE FUNCTION demo_payload(
  p_payload jsonb, p_salt text, p_visitor text, p_user text, p_days integer
) RETURNS jsonb
LANGUAGE sql IMMUTABLE PARALLEL SAFE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN p_payload
    ELSE p_payload || jsonb_build_object(
      'from', demo_payload_value(p_payload ->> 'field', p_payload -> 'from', p_salt, p_visitor, p_user, p_days),
      'to', demo_payload_value(p_payload ->> 'field', p_payload -> 'to', p_salt, p_visitor, p_user, p_days)
    )
  END
$$;
--> statement-breakpoint
-- Creates the sandbox of a visitor (BR-200) and returns where to send them. Applies the cap first (D-30, BR-203):
-- the oldest visitors beyond p_max_sandboxes - 1 are deleted, and the trigger below deletes their sandboxes.
CREATE FUNCTION clone_demo_workspace(p_user_id text, p_max_sandboxes integer)
RETURNS TABLE (workspace_slug text, project_key text)
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_template demo_template%ROWTYPE;
  v_ws text := replace(gen_random_uuid()::text, '-', '');
  v_visitor text;
  v_slug text;
  v_shift interval;
  v_days integer;
BEGIN
  SELECT * INTO v_template FROM demo_template;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The demo template is missing: run pnpm db:seed-template' USING ERRCODE = 'no_data_found';
  END IF;
  v_visitor := v_template.visitor_id;
  v_slug := 'demo-' || substr(v_ws, 1, 12);
  v_shift := now() - v_template.anchored_at;
  v_days := (now() AT TIME ZONE 'UTC')::date - (v_template.anchored_at AT TIME ZONE 'UTC')::date;

  DELETE FROM "user" u
  WHERE u.id IN (
    SELECT s.user_id FROM demo_sandbox s
    ORDER BY s.created_at DESC, s.workspace_id
    OFFSET greatest(p_max_sandboxes - 1, 0)
  );

  INSERT INTO organization (id, name, slug, logo, metadata, created_at)
  SELECT v_ws, o.name, v_slug, o.logo, o.metadata, now()
  FROM organization o
  WHERE o.id = v_template.workspace_id;

  INSERT INTO member (id, organization_id, user_id, role, created_at)
  SELECT md5(v_ws || m.id), v_ws, demo_user(m.user_id, v_visitor, p_user_id), m.role, m.created_at + v_shift
  FROM member m
  WHERE m.organization_id = v_template.workspace_id;

  INSERT INTO project (
    id, workspace_id, key, name, description, task_seq, changelog_public, created_by, created_at, updated_at
  )
  SELECT demo_uuid(v_ws, p.id), v_ws, p.key, p.name, p.description, p.task_seq, p.changelog_public,
    demo_user(p.created_by, v_visitor, p_user_id), p.created_at + v_shift, p.updated_at + v_shift
  FROM project p
  WHERE p.workspace_id = v_template.workspace_id;

  INSERT INTO project_member (project_id, member_id, role, created_at)
  SELECT demo_uuid(v_ws, pm.project_id), md5(v_ws || pm.member_id), pm.role, pm.created_at + v_shift
  FROM project_member pm
  JOIN project p ON p.id = pm.project_id
  WHERE p.workspace_id = v_template.workspace_id;

  INSERT INTO task_status (id, project_id, name, color, category, position, created_at)
  SELECT demo_uuid(v_ws, s.id), demo_uuid(v_ws, s.project_id), s.name, s.color, s.category, s.position,
    s.created_at + v_shift
  FROM task_status s
  JOIN project p ON p.id = s.project_id
  WHERE p.workspace_id = v_template.workspace_id;

  INSERT INTO version (
    id, project_id, major, minor, patch, status, released_at, notes, target_date, created_at, updated_at
  )
  SELECT demo_uuid(v_ws, v.id), demo_uuid(v_ws, v.project_id), v.major, v.minor, v.patch, v.status,
    v.released_at + v_shift, v.notes, v.target_date + v_days, v.created_at + v_shift, v.updated_at + v_shift
  FROM version v
  JOIN project p ON p.id = v.project_id
  WHERE p.workspace_id = v_template.workspace_id;

  INSERT INTO tag (id, project_id, name, color, created_at)
  SELECT demo_uuid(v_ws, g.id), demo_uuid(v_ws, g.project_id), g.name, g.color, g.created_at + v_shift
  FROM tag g
  JOIN project p ON p.id = g.project_id
  WHERE p.workspace_id = v_template.workspace_id;

  INSERT INTO task (
    id, project_id, number, title, description, type, status_id, position, version_id, assignee_id, created_by,
    start_date, due_date, completed_at, deleted_at, created_at, updated_at
  )
  SELECT demo_uuid(v_ws, t.id), demo_uuid(v_ws, t.project_id), t.number, t.title, t.description, t.type,
    demo_uuid(v_ws, t.status_id), t.position, demo_uuid(v_ws, t.version_id),
    demo_user(t.assignee_id, v_visitor, p_user_id), demo_user(t.created_by, v_visitor, p_user_id),
    t.start_date + v_days, t.due_date + v_days, t.completed_at + v_shift, t.deleted_at + v_shift,
    t.created_at + v_shift, t.updated_at + v_shift
  FROM task t
  JOIN project p ON p.id = t.project_id
  WHERE p.workspace_id = v_template.workspace_id;

  INSERT INTO task_tag (task_id, tag_id)
  SELECT demo_uuid(v_ws, tt.task_id), demo_uuid(v_ws, tt.tag_id)
  FROM task_tag tt
  JOIN task t ON t.id = tt.task_id
  JOIN project p ON p.id = t.project_id
  WHERE p.workspace_id = v_template.workspace_id;

  INSERT INTO subtask (id, task_id, title, done, position, created_at)
  SELECT demo_uuid(v_ws, st.id), demo_uuid(v_ws, st.task_id), st.title, st.done, st.position,
    st.created_at + v_shift
  FROM subtask st
  JOIN task t ON t.id = st.task_id
  JOIN project p ON p.id = t.project_id
  WHERE p.workspace_id = v_template.workspace_id;

  INSERT INTO comment (id, task_id, author_id, body, created_at)
  SELECT demo_uuid(v_ws, c.id), demo_uuid(v_ws, c.task_id), demo_user(c.author_id, v_visitor, p_user_id), c.body,
    c.created_at + v_shift
  FROM comment c
  JOIN task t ON t.id = c.task_id
  JOIN project p ON p.id = t.project_id
  WHERE p.workspace_id = v_template.workspace_id;

  -- In id order, so that the new identity values keep the chronological order of the history.
  INSERT INTO task_event (project_id, task_id, actor_id, type, credited_user_id, payload, created_at)
  SELECT demo_uuid(v_ws, e.project_id), demo_uuid(v_ws, e.task_id), demo_user(e.actor_id, v_visitor, p_user_id),
    e.type, demo_user(e.credited_user_id, v_visitor, p_user_id),
    demo_payload(e.payload, v_ws, v_visitor, p_user_id, v_days), e.created_at + v_shift
  FROM task_event e
  JOIN project p ON p.id = e.project_id
  WHERE p.workspace_id = v_template.workspace_id
  ORDER BY e.id;

  INSERT INTO demo_sandbox (workspace_id, user_id) VALUES (v_ws, p_user_id);

  RETURN QUERY
  SELECT v_slug, (
    SELECT p.key FROM project p WHERE p.workspace_id = v_ws ORDER BY p.created_at, p.key LIMIT 1
  );
END;
$$;
--> statement-breakpoint
-- A sandbox lives as long as its visitor (BR-201): whatever deletes the visitor (24 h purge, cap, sign-up from the
-- demo, "End demo") deletes the sandbox. Projects go first, so that the workspace cascade removes the members with
-- no task left for the unassignment triggers (D-42) to rewrite.
CREATE FUNCTION delete_demo_sandboxes() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  DELETE FROM project WHERE workspace_id IN (SELECT workspace_id FROM demo_sandbox WHERE user_id = OLD.id);
  DELETE FROM organization WHERE id IN (SELECT workspace_id FROM demo_sandbox WHERE user_id = OLD.id);
  RETURN OLD;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER user_delete_demo_sandboxes
BEFORE DELETE ON "user"
FOR EACH ROW EXECUTE FUNCTION delete_demo_sandboxes();
