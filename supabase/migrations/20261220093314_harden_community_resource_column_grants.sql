revoke insert on public.community_resources from authenticated;
grant insert (user_id, kind, title, description, city, location_text, organization, external_url, starts_at, expires_at)
  on public.community_resources to authenticated;
