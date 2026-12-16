ALTER TABLE entry_series ADD COLUMN amount_varies boolean NOT NULL DEFAULT false;

ALTER TABLE entry_series ADD CONSTRAINT chk_entry_series_amount_varies
  CHECK (NOT amount_varies OR kind = 'recurring');
