CREATE TABLE saved_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id),
  nickname varchar NOT NULL CHECK (btrim(nickname) <> ''),
  bank varchar CHECK (bank IS NULL OR btrim(bank) <> ''),
  brand varchar CHECK (brand IS NULL OR btrim(brand) <> ''),
  kind varchar NOT NULL CHECK (kind IN ('credit', 'debit')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by_user_id uuid REFERENCES users(id),
  deleted_at timestamptz,
  deleted_by_user_id uuid REFERENCES users(id),
  CONSTRAINT uq_saved_cards_business_id UNIQUE (business_id, id)
);
CREATE UNIQUE INDEX uq_saved_cards_live_nickname
  ON saved_cards (business_id, app.normalize_name(nickname))
  WHERE deleted_at IS NULL;

ALTER TABLE ledger_entry_payments
  ADD COLUMN saved_card_id uuid,
  ADD CONSTRAINT fk_ledger_entry_payments_saved_card
    FOREIGN KEY (business_id, saved_card_id) REFERENCES saved_cards(business_id, id),
  ADD CONSTRAINT chk_ledger_entry_payments_card_or_fee CHECK (
    saved_card_id IS NULL OR card_fee_table_id IS NULL
  );

ALTER TABLE saved_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_cards FORCE ROW LEVEL SECURITY;

CREATE POLICY saved_cards_member_read ON saved_cards FOR SELECT
USING (business_id = app.current_business_id() AND app.member_role() IS NOT NULL);
CREATE POLICY saved_cards_owner_insert ON saved_cards FOR INSERT
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');
CREATE POLICY saved_cards_owner_update ON saved_cards FOR UPDATE
USING (business_id = app.current_business_id() AND app.member_role() = 'owner')
WITH CHECK (business_id = app.current_business_id() AND app.member_role() = 'owner');

GRANT SELECT, INSERT, UPDATE ON saved_cards TO app_user;
