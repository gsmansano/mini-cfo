ALTER TABLE financial_categories ADD COLUMN expense_type varchar;

UPDATE financial_categories
SET expense_type = CASE WHEN macro_group = 'Despesas Fixas' THEN 'fixed' ELSE 'variable' END
WHERE direction = 'outflow';

ALTER TABLE financial_categories
  ADD CONSTRAINT financial_categories_direction_check
    CHECK (direction IN ('inflow', 'outflow')),
  ADD CONSTRAINT financial_categories_expense_type_check
    CHECK (
      (direction = 'inflow' AND expense_type IS NULL)
      OR (direction = 'outflow' AND expense_type IS NOT NULL AND expense_type IN ('fixed', 'variable', 'exceptional'))
    );

ALTER TABLE ledger_entries ADD COLUMN expense_type varchar;

UPDATE ledger_entries e
SET expense_type = c.expense_type
FROM financial_categories c
WHERE c.id = e.category_id AND e.entry_type = 'outflow';

ALTER TABLE ledger_entries
  ADD CONSTRAINT ledger_entries_expense_type_check
    CHECK (
      (entry_type = 'inflow' AND expense_type IS NULL)
      OR (entry_type = 'outflow' AND expense_type IS NOT NULL AND expense_type IN ('fixed', 'variable', 'exceptional'))
    );
