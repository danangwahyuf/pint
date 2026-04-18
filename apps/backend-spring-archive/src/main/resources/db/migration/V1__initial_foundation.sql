create table tenants (
    id bigserial primary key,
    code varchar(100) not null unique,
    name varchar(200) not null,
    status varchar(30) not null,
    timezone varchar(60) not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table services (
    id bigserial primary key,
    tenant_id bigint not null references tenants(id),
    code varchar(120) not null,
    name varchar(200) not null,
    service_type varchar(30) not null,
    queue_prefix varchar(10) not null,
    queue_number_padding integer not null,
    daily_quota integer not null,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint uk_services_tenant_code unique (tenant_id, code)
);

create table counters (
    id bigserial primary key,
    tenant_id bigint not null references tenants(id),
    code varchar(120) not null,
    name varchar(200) not null,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint uk_counters_tenant_code unique (tenant_id, code)
);

create table booking_slots (
    id bigserial primary key,
    tenant_id bigint not null references tenants(id),
    service_id bigint not null references services(id),
    slot_date date not null,
    start_time time not null,
    end_time time not null,
    quota integer not null,
    reserved_count integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table bookings (
    id bigserial primary key,
    tenant_id bigint not null references tenants(id),
    booking_slot_id bigint not null references booking_slots(id),
    service_id bigint not null references services(id),
    booking_code varchar(60) not null,
    visitor_name varchar(200) not null,
    visitor_phone varchar(40),
    checked_in_at timestamptz,
    status varchar(30) not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint uk_bookings_tenant_code unique (tenant_id, booking_code)
);

create table queue_tickets (
    id bigserial primary key,
    tenant_id bigint not null references tenants(id),
    service_id bigint not null references services(id),
    booking_id bigint references bookings(id),
    current_counter_id bigint references counters(id),
    queue_date date not null,
    queue_number integer not null,
    queue_code varchar(30) not null,
    channel varchar(30) not null,
    status varchar(30) not null,
    visitor_name varchar(200) not null,
    booked_at timestamptz,
    checked_in_at timestamptz,
    waiting_at timestamptz,
    called_at timestamptz,
    serving_started_at timestamptz,
    completed_at timestamptz,
    skipped_at timestamptz,
    cancelled_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint uk_queue_ticket_daily unique (tenant_id, service_id, queue_date, queue_number),
    constraint uk_queue_ticket_code unique (tenant_id, service_id, queue_date, queue_code)
);

create table queue_events (
    id bigserial primary key,
    tenant_id bigint not null references tenants(id),
    queue_ticket_id bigint not null references queue_tickets(id),
    event_type varchar(50) not null,
    from_status varchar(30),
    to_status varchar(30),
    actor_type varchar(30),
    actor_id bigint,
    notes varchar(500),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table queue_transfers (
    id bigserial primary key,
    tenant_id bigint not null references tenants(id),
    queue_ticket_id bigint not null references queue_tickets(id),
    from_service_id bigint not null references services(id),
    to_service_id bigint not null references services(id),
    from_counter_id bigint references counters(id),
    to_counter_id bigint references counters(id),
    reason varchar(300),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index idx_services_tenant_id on services (tenant_id);
create index idx_counters_tenant_id on counters (tenant_id);
create index idx_booking_slots_tenant_service on booking_slots (tenant_id, service_id, slot_date);
create index idx_bookings_tenant_service on bookings (tenant_id, service_id);
create index idx_queue_tickets_tenant_status on queue_tickets (tenant_id, status, queue_date);
create index idx_queue_tickets_tenant_counter on queue_tickets (tenant_id, current_counter_id, queue_date);
create index idx_queue_events_tenant_ticket on queue_events (tenant_id, queue_ticket_id);
create index idx_queue_transfers_tenant_ticket on queue_transfers (tenant_id, queue_ticket_id);

insert into tenants (id, code, name, status, timezone)
values (1, 'demo-city', 'Demo City Service Center', 'ACTIVE', 'Asia/Jakarta');

insert into services (tenant_id, code, name, service_type, queue_prefix, queue_number_padding, daily_quota, active)
values (1, 'ADM', 'Administrasi Kependudukan', 'HYBRID', 'A', 3, 150, true);

insert into counters (tenant_id, code, name, active)
values (1, 'LKT-1', 'Loket 1', true);
