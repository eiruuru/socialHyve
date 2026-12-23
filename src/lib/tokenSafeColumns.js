// Columns the browser may read. Token columns are readable only by edge
// functions (service role); see migration 053_security_hardening.sql.
export const SOCIAL_ACCOUNT_COLUMNS =
  'id, workspace_id, platform, external_id, name, token_expires_at, page_id, ig_user_id, created_at, updated_at, profile_picture_url, username, meta_session_id';

export const META_SESSION_COLUMNS =
  'id, workspace_id, kind, meta_user_id, meta_user_name, token_expires_at, updated_at, granted_scopes, connection_status, last_refresh_error, last_checked_at';

export const CANVA_CONNECTION_COLUMNS =
  'id, workspace_id, token_expires_at, created_at, updated_at, client_id';
