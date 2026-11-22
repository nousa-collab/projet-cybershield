create table monitored_account (
    id uuid primary key,
    name varchar(100) not null,
    email varchar(150) not null,
    privileged boolean not null,
    enabled boolean not null,
    version bigint not null default 0
);

create table asset (
    id uuid primary key,
    name varchar(100) not null,
    resource_name varchar(100) not null,
    criticality varchar(16) not null,
    sensitive boolean not null
);

create table blocked_ip (
    ip varchar(45) primary key,
    blocked boolean not null,
    version bigint not null default 0
);

create table soap_operation (
    operation_id uuid primary key,
    kind varchar(16) not null,
    response_type varchar(32) not null,
    target_id varchar(64) not null,
    original_operation_id uuid,
    expected_version bigint,
    previous_state boolean not null,
    status varchar(16) not null,
    result_version bigint not null,
    message varchar(255) not null,
    created_at timestamptz not null
);
create index idx_soap_operation_original on soap_operation(original_operation_id);

-- Fictional inventory (versioned seed): 10 monitored accounts (2 privileged), 5 assets.
insert into monitored_account (id, name, email, privileged, enabled, version) values
  ('a0000000-0000-4000-8000-000000000001', 'Admin fictif 01', 'admin01@corp.example', true, true, 0),
  ('a0000000-0000-4000-8000-000000000002', 'Admin fictif 02', 'admin02@corp.example', true, true, 0),
  ('a0000000-0000-4000-8000-000000000003', 'Utilisateur fictif 03', 'user03@corp.example', false, true, 0),
  ('a0000000-0000-4000-8000-000000000004', 'Utilisateur fictif 04', 'user04@corp.example', false, true, 0),
  ('a0000000-0000-4000-8000-000000000005', 'Utilisateur fictif 05', 'user05@corp.example', false, true, 0),
  ('a0000000-0000-4000-8000-000000000006', 'Utilisateur fictif 06', 'user06@corp.example', false, true, 0),
  ('a0000000-0000-4000-8000-000000000007', 'Utilisateur fictif 07', 'user07@corp.example', false, true, 0),
  ('a0000000-0000-4000-8000-000000000008', 'Utilisateur fictif 08', 'user08@corp.example', false, true, 0),
  ('a0000000-0000-4000-8000-000000000009', 'Utilisateur fictif 09', 'user09@corp.example', false, true, 0),
  ('a0000000-0000-4000-8000-00000000000a', 'Utilisateur fictif 10', 'user10@corp.example', false, true, 0);

insert into asset (id, name, resource_name, criticality, sensitive) values
  ('b0000000-0000-4000-8000-000000000001', 'Serveur de paie', 'payroll-srv', 'CRITICAL', true),
  ('b0000000-0000-4000-8000-000000000002', 'Base clients', 'crm-db', 'CRITICAL', true),
  ('b0000000-0000-4000-8000-000000000003', 'Portail RH', 'hr-portal', 'HIGH', false),
  ('b0000000-0000-4000-8000-000000000004', 'Intranet', 'intranet', 'STANDARD', false),
  ('b0000000-0000-4000-8000-000000000005', 'Poste de test', 'lab-workstation', 'STANDARD', false);
