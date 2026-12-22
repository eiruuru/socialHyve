import { supabase } from './supabase';
import { DEFAULT_IN_APP_PREFS } from './notifications/notificationTypes';

export async function getProfile() {
  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error('Not signed in');

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();
  if (error) throw error;
  return data;
}

export async function updateProfile({ fullName }) {
  const trimmed = fullName.trim();
  if (!trimmed) throw new Error('Name is required');

  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error('Not signed in');

  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: trimmed, updated_at: new Date().toISOString() })
    .eq('id', user.id)
    .select()
    .single();
  if (error) throw error;

  const { error: metaErr } = await supabase.auth.updateUser({
    data: { full_name: trimmed },
  });
  if (metaErr) throw metaErr;

  return data;
}

export async function updateEmail(newEmail) {
  const trimmed = newEmail.trim();
  if (!trimmed) throw new Error('Email is required');

  const { data, error } = await supabase.auth.updateUser({ email: trimmed });
  if (error) throw error;
  return data;
}

export async function updatePassword({ currentPassword, newPassword }) {
  if (!currentPassword) throw new Error('Current password is required');
  if (!newPassword || newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters');
  }

  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user?.email) throw new Error('Not signed in');

  const { error: signInErr } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });
  if (signInErr) throw new Error('Current password is incorrect');

  const { data, error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
  return data;
}

const DEFAULT_NOTIFICATION_PREFERENCES = {
  submitted_for_review: true,
  approved: true,
  changes_requested: true,
  publish_failed: true,
  meta_reconnect_required: true,
};

export async function updateNotificationPreferences({
  emailNotificationsEnabled,
  notificationPreferences,
}) {
  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error('Not signed in');

  const payload = { updated_at: new Date().toISOString() };
  if (emailNotificationsEnabled != null) {
    payload.email_notifications_enabled = emailNotificationsEnabled;
  }
  if (notificationPreferences != null) {
    payload.notification_preferences = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      ...notificationPreferences,
    };
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', user.id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function notifyWorkflowEvent({ event, postId, recipientUserIds = [], postTitle, href }) {
  const unique = [...new Set(recipientUserIds.filter(Boolean))];
  if (!unique.length) return null;
  const { invokeFunction } = await import('./supabaseFunctions');
  const { notifyWorkflowInApp } = await import('./notifications/notificationWriters');

  invokeFunction('sendWorkflowEmail', { event, postId, recipientUserIds: unique }).catch(() => {});
  return notifyWorkflowInApp({
    event,
    postId,
    recipientUserIds: unique,
    postTitle,
    href,
  });
}

export async function updateInAppNotificationPreferences({
  inAppNotificationsEnabled,
  inAppNotificationPreferences,
}) {
  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error('Not signed in');

  const payload = { updated_at: new Date().toISOString() };
  if (inAppNotificationsEnabled != null) {
    payload.in_app_notifications_enabled = inAppNotificationsEnabled;
  }
  if (inAppNotificationPreferences != null) {
    payload.in_app_notification_preferences = {
      ...DEFAULT_IN_APP_PREFS,
      ...inAppNotificationPreferences,
    };
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', user.id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

/** Who hears about an answer: the writer, or everyone who approves when the writer is unknown. */
export async function listPostAuthorUserIds(post) {
  const author = post?.created_by || post?.assigned_to;
  if (author) return [author];
  const { listWorkflowApproverUserIds } = await import('./organization');
  return listWorkflowApproverUserIds();
}
