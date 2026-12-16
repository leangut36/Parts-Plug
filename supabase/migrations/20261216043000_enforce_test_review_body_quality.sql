-- Keep review quality rules authoritative in Postgres, not only in the mobile client.
-- Existing rows were checked before applying this constraint; none were below the minimum.
alter table public.test_order_reviews
  add constraint test_order_reviews_body_quality_check
  check (body is not null and char_length(btrim(body)) between 5 and 1000);
