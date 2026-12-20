create index if not exists push_delivery_events_push_subscription_id_idx
  on public.push_delivery_events (push_subscription_id);
