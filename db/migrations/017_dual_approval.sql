ALTER TABLE approval_policy ADD COLUMN second_from bigint CHECK(second_from BETWEEN 1 AND maximum);
ALTER TABLE demo_documents ADD COLUMN first_checker_id bigint REFERENCES app_users(id);
