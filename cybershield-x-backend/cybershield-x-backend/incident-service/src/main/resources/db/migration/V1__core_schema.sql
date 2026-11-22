create table platform_user (
    id uuid primary key,
    login varchar(64) not null unique,
    password_hash varchar(100) not null,
    role varchar(16) not null,
    enabled boolean not null
);

create table detection_rule (
    id varchar(4) primary key,
    name varchar(100) not null,
    version int not null,
    enabled boolean not null,
    event_type varchar(16) not null,
    threshold int not null,
    window_seconds int not null,
    base_score int not null
);

insert into detection_rule (id, name, version, enabled, event_type, threshold, window_seconds, base_score) values
  ('R1', 'Tentatives répétées de connexion', 1, true, 'AUTH_FAILURE', 20, 60, 50),
  ('R2', 'Volume anormal de requêtes', 1, true, 'REQUEST', 100, 10, 40),
  ('R3', 'Accès refusés à une ressource sensible', 1, true, 'ACCESS_DENIED', 10, 60, 50);

create table simulation_run (
    id uuid primary key,
    scenario varchar(16) not null,
    seed bigint not null,
    duration_seconds int not null,
    status varchar(16) not null,
    rules_snapshot text not null,
    asset_snapshot text not null,
    requested_by uuid not null,
    started_at timestamptz not null,
    ended_at timestamptz,
    stream_cursor bigint not null default 0
);

create table security_event (
    id bigserial primary key,
    event_id uuid not null unique,
    simulation_id uuid not null references simulation_run(id),
    sequence bigint not null,
    occurred_at timestamptz not null,
    received_at timestamptz not null,
    type varchar(16) not null,
    source_ip varchar(45) not null,
    account_id uuid,
    asset_id uuid not null,
    outcome varchar(16) not null,
    unique (simulation_id, sequence)
);
create index idx_security_event_window on security_event(simulation_id, type, received_at);

create table incident (
    id uuid primary key,
    simulation_id uuid not null references simulation_run(id),
    rule_id varchar(4) not null references detection_rule(id),
    rule_version int not null,
    rule_snapshot text not null,
    grouping_key varchar(200) not null,
    base_score int not null,
    score int not null,
    severity varchar(16) not null,
    status varchar(16) not null,
    context_status varchar(16) not null,
    critical_resource boolean,
    privileged_account boolean,
    account_id uuid,
    asset_id uuid not null,
    source_ip varchar(45) not null,
    assigned_to uuid,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    version bigint not null default 0
);
-- At most one active incident per simulation, rule and grouping key.
create unique index uq_incident_active on incident(simulation_id, rule_id, grouping_key)
    where status in ('NOUVEAU', 'EN_ANALYSE');

create table incident_evidence (
    id bigserial primary key,
    incident_id uuid not null references incident(id),
    event_id uuid not null,
    unique (incident_id, event_id)
);

create table response_action (
    id uuid primary key,
    incident_id uuid not null references incident(id),
    operation_id uuid not null unique,
    type varchar(24) not null,
    target_id varchar(64) not null,
    status varchar(16) not null,
    approved_by uuid,
    previous_state boolean,
    target_version bigint,
    result varchar(255),
    last_error varchar(500),
    revert_operation_id uuid,
    revert_status varchar(16),
    created_at timestamptz not null,
    updated_at timestamptz not null
);

create table audit_entry (
    id uuid primary key,
    actor_id varchar(64) not null,
    action varchar(64) not null,
    entity_id varchar(64) not null,
    correlation_id varchar(64) not null,
    recorded_at timestamptz not null,
    result varchar(500) not null
);
create index idx_audit_entity on audit_entry(entity_id);
