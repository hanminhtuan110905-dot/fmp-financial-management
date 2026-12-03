BEGIN;
CREATE TABLE IF NOT EXISTS demo_documents (
 id bigint generated always as identity primary key,
 branch_id bigint not null references branches,
 maker_id bigint not null references app_users,
 checker_id bigint references app_users,
 kind text not null check(kind in ('receipt','expense','transfer')),
 amount bigint not null check(amount between 1 and 10000000),
 memo text not null check(length(trim(memo)) between 1 and 300),
 entry_date date not null,
 state text not null default 'draft' check(state in ('draft','pending','posted','rejected')),
 check(maker_id <> checker_id)
);
COMMIT;
