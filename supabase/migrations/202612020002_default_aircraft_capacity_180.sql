-- Separate the physical cabin size from the seats offered for sale.
-- seats_total / seats_available continue to represent the sellable inventory;
-- cabin_capacity controls how many physical seats are drawn on the seat map.
alter table public.flight_instances
  add column if not exists cabin_capacity integer not null default 180
  check (cabin_capacity between 6 and 600);

update public.flight_instances
   set cabin_capacity = 180
 where cabin_capacity <> 180;
