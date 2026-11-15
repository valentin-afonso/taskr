-- D-42 (O-06): a user who loses access to a project is unassigned from its tasks, with an `assigned` event
-- (actor NULL = system). Done in triggers so that it holds whatever the path (Better Auth remove-member, leave,
-- update-member-role, project member removal, cascades) and in the same transaction as the change: neon-http has
-- no interactive transaction to do it from the application.
-- Access rule (D-09, BR-003/004): workspace owner / admin, or a project_member row.
CREATE FUNCTION unassign_tasks_without_access(p_workspace_id text, p_user_id text) RETURNS void
LANGUAGE sql
SET search_path = public
AS $$
  WITH unassigned AS (
    UPDATE task t
    SET assignee_id = NULL, updated_at = now()
    FROM project p
    WHERE p.id = t.project_id
      AND p.workspace_id = p_workspace_id
      AND t.assignee_id = p_user_id
      AND NOT EXISTS (
        SELECT 1
        FROM member m
        WHERE m.organization_id = p_workspace_id
          AND m.user_id = p_user_id
          AND (
            m.role IN ('owner', 'admin')
            OR EXISTS (
              SELECT 1 FROM project_member pm WHERE pm.project_id = p.id AND pm.member_id = m.id
            )
          )
      )
    RETURNING t.id, t.project_id
  )
  INSERT INTO task_event (project_id, task_id, actor_id, type, payload)
  SELECT project_id, id, NULL, 'assigned', jsonb_build_object('field', 'assignee', 'from', p_user_id, 'to', NULL)
  FROM unassigned;
$$;
--> statement-breakpoint
-- Workspace membership removed (remove-member, leave, account deleted) or role changed (admin → member).
CREATE FUNCTION member_access_changed() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  PERFORM unassign_tasks_without_access(OLD.organization_id, OLD.user_id);
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER member_unassign_after_delete
AFTER DELETE ON member
FOR EACH ROW EXECUTE FUNCTION member_access_changed();
--> statement-breakpoint
CREATE TRIGGER member_unassign_after_role_update
AFTER UPDATE OF role ON member
FOR EACH ROW WHEN (OLD.role IS DISTINCT FROM NEW.role)
EXECUTE FUNCTION member_access_changed();
--> statement-breakpoint
-- Project role removed. When the removal comes from the workspace membership cascade, the member row is already
-- gone and member_access_changed() handles it.
CREATE FUNCTION project_member_removed() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_workspace_id text;
  v_user_id text;
BEGIN
  SELECT m.organization_id, m.user_id INTO v_workspace_id, v_user_id
  FROM member m
  WHERE m.id = OLD.member_id;
  IF FOUND THEN
    PERFORM unassign_tasks_without_access(v_workspace_id, v_user_id);
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER project_member_unassign_after_delete
AFTER DELETE ON project_member
FOR EACH ROW EXECUTE FUNCTION project_member_removed();
