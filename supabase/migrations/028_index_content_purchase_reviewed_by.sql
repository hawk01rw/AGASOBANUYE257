-- Cover the reviewed_by foreign key to keep admin review/delete operations efficient.
create index if not exists content_purchase_requests_reviewed_by_idx
  on public.content_purchase_requests (reviewed_by);
