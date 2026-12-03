CREATE TABLE document_create_requests (
  maker_id bigint NOT NULL REFERENCES app_users(id),
  request_key uuid NOT NULL,
  payload jsonb NOT NULL,
  document_id bigint REFERENCES demo_documents(id),
  PRIMARY KEY (maker_id, request_key)
);
