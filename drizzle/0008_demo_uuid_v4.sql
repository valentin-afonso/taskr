-- Fix of 0007 (D-62): demo_uuid() returned md5(...)::uuid, whose version and variant digits are arbitrary. The
-- server function validators use z.uuid() (Zod 4, RFC 9562 format), which rejected about 7 ids out of 8 of a
-- sandbox: most tasks, columns, tags and versions could not be changed, and the filters on them were dropped.
-- The remapped ids are now version 4 UUIDs (version digit 4, variant 8-b), still deterministic within a clone.
CREATE OR REPLACE FUNCTION demo_uuid(p_salt text, p_id uuid) RETURNS uuid
LANGUAGE sql IMMUTABLE PARALLEL SAFE
AS $$
  SELECT overlay(
    overlay(h PLACING '4' FROM 13)
    PLACING substr('89ab', (get_byte(decode(h, 'hex'), 8) & 3) + 1, 1) FROM 17
  )::uuid
  FROM (SELECT md5(p_salt || p_id::text) AS h) AS digest
$$;
--> statement-breakpoint
-- Sandboxes cloned before this fix keep their invalid ids: end them now (the trigger on "user" deletes them, and
-- the visitor's sessions go with the visitor). A demo lasts 24 h at most, so nothing else is lost.
DELETE FROM "user" WHERE is_anonymous;
