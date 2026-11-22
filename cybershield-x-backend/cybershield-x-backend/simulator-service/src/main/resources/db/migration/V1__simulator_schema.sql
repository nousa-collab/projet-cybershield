create table simulation (
    id uuid primary key,
    scenario varchar(16) not null,
    seed bigint not null,
    duration_seconds int not null,
    status varchar(16) not null,
    started_at timestamptz not null,
    ended_at timestamptz,
    interval_ms int not null
);

create table generated_event (
    id bigserial primary key,
    simulation_id uuid not null references simulation(id),
    sequence bigint not null,
    event_id uuid not null unique,
    occurred_at timestamptz not null,
    type varchar(16) not null,
    source_ip varchar(45) not null,
    account_id uuid,
    asset_id uuid not null,
    outcome varchar(16) not null,
    generated_at timestamptz not null,
    unique (simulation_id, sequence)
);
create index idx_generated_event_ready on generated_event(simulation_id, sequence);

-- Last confirmed SOAP context (single row). Used when resource-service is unavailable (marked stale).
create table context_snapshot (
    id int primary key,
    payload text not null,
    fetched_at timestamptz not null
);
