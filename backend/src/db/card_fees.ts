import { db } from './client';
import type { GroupPaymentInput } from './entry_groups';
import { centsToDecimal } from '../core/finance/entry_group';
import {
  NO_FEE,
  resolveCardFees,
  type CardFee,
  type CreditRate,
  type FeeConfig,
  type FeeMode,
  type FeeTable,
} from '../core/finance/card_fees';

export type PlannedPayment = {
  paymentMethod: string;
  amount: string;
  cardInstallments?: number | null;
  cardFeeTableId?: string | null;
  savedCardId?: string | null;
};

export function pricedPayments(payments: PlannedPayment[], fees: CardFee[]): GroupPaymentInput[] {
  return payments.map((payment, index) => {
    const fee = fees[index] ?? NO_FEE;
    return {
      paymentMethod: payment.paymentMethod,
      amount: payment.amount,
      cardInstallments: fee.card_installments,
      cardFeeTableId: fee.card_fee_table_id,
      cardFeeRate: fee.card_fee_rate,
      cardFeeAmount: fee.card_fee_cents === null ? null : centsToDecimal(fee.card_fee_cents),
      cardFeeEstimated: fee.card_fee_estimated,
      savedCardId: payment.savedCardId ?? null,
    };
  });
}

export function priceGeneratedPayments(
  entryType: 'inflow' | 'outflow',
  payments: PlannedPayment[],
  config: FeeConfig | null
): GroupPaymentInput[] {
  if (entryType === 'outflow') {
    return pricedPayments(payments, []);
  }
  const resolution = resolveCardFees(
    payments.map((payment) => ({
      payment_method: payment.paymentMethod,
      amount: Number(payment.amount),
      card_installments: payment.cardInstallments,
      card_fee_table_id: payment.cardFeeTableId,
    })),
    config,
    [],
    { fallbackToDefault: true }
  );
  return pricedPayments(payments, resolution.ok ? resolution.fees : []);
}

export type FeeSettingsRow = {
  mode: FeeMode;
  default_fee_table_id: string | null;
  updated_at: Date;
};

export type FeeTableView = FeeTable & {
  name: string;
  updated_at: Date;
};

export async function fetchFeeSettings(businessId: string): Promise<FeeSettingsRow | null> {
  const result = await db().query<FeeSettingsRow>(
    `SELECT mode, default_fee_table_id, updated_at FROM card_fee_settings WHERE business_id = $1`,
    [businessId]
  );
  return result.rows[0] ?? null;
}

export async function fetchLiveFeeTables(businessId: string): Promise<FeeTableView[]> {
  const result = await db().query<FeeTableView>(
    `SELECT t.id, t.name, t.kind, t.debit_rate::float8 AS debit_rate, t.updated_at,
       coalesce(
         (SELECT jsonb_agg(jsonb_build_object(
             'installments', r.installments, 'rate', r.rate::float8, 'is_estimate', r.is_estimate
           ) ORDER BY r.installments)
          FROM card_fee_rates r WHERE r.business_id = t.business_id AND r.table_id = t.id),
         '[]'::jsonb
       ) AS credit_rates
     FROM card_fee_tables t
     WHERE t.business_id = $1 AND t.deleted_at IS NULL
     ORDER BY t.kind DESC, t.created_at, t.id`,
    [businessId]
  );
  return result.rows;
}

export async function fetchFeeConfig(businessId: string): Promise<FeeConfig | null> {
  const settings = await fetchFeeSettings(businessId);
  if (!settings || settings.mode === 'off') {
    return null;
  }
  return {
    mode: settings.mode,
    defaultTableId: settings.default_fee_table_id,
    tables: await fetchLiveFeeTables(businessId),
  };
}

export async function feeModeAt(at: Date): Promise<FeeMode> {
  const result = await db().query<{ mode: FeeMode | null }>(`SELECT app.card_fee_mode_at($1) AS mode`, [at]);
  return result.rows[0]?.mode ?? 'off';
}

export async function saveFeeSettings(
  businessId: string,
  userId: string,
  mode: FeeMode,
  defaultTableId: string | null
): Promise<void> {
  await db().query(
    `INSERT INTO card_fee_settings (business_id, mode, default_fee_table_id, created_by_user_id)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (business_id) DO UPDATE
     SET mode = EXCLUDED.mode, default_fee_table_id = EXCLUDED.default_fee_table_id,
         updated_by_user_id = $4, updated_at = NOW()
     WHERE card_fee_settings.mode IS DISTINCT FROM EXCLUDED.mode
        OR card_fee_settings.default_fee_table_id IS DISTINCT FROM EXCLUDED.default_fee_table_id`,
    [businessId, mode, defaultTableId, userId]
  );
}

export async function lockFeeSettings(businessId: string, version: string | null): Promise<boolean> {
  const result = await db().query<{ version_matches: boolean }>(
    `SELECT date_trunc('milliseconds', updated_at) = $2::timestamptz AS version_matches
     FROM card_fee_settings
     WHERE business_id = $1
     FOR UPDATE`,
    [businessId, version]
  );
  const row = result.rows[0];
  return row ? row.version_matches === true : version === null;
}

export type FeeTableInput = { name: string; kind: 'simple' | 'full'; debitRate: number; creditRates: CreditRate[] };

async function saveRates(businessId: string, tableId: string, userId: string, rates: CreditRate[]): Promise<number> {
  let changed = 0;
  for (const rate of rates) {
    const result = await db().query(
      `INSERT INTO card_fee_rates (business_id, table_id, installments, rate, is_estimate, created_by_user_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (table_id, installments) DO UPDATE
       SET rate = EXCLUDED.rate, is_estimate = EXCLUDED.is_estimate, updated_by_user_id = $6, updated_at = NOW()
       WHERE card_fee_rates.rate IS DISTINCT FROM EXCLUDED.rate
          OR card_fee_rates.is_estimate IS DISTINCT FROM EXCLUDED.is_estimate`,
      [businessId, tableId, rate.installments, rate.rate, rate.is_estimate, userId]
    );
    changed += result.rowCount ?? 0;
  }
  return changed;
}

export async function insertFeeTable(businessId: string, userId: string, input: FeeTableInput): Promise<string> {
  const result = await db().query<{ id: string }>(
    `INSERT INTO card_fee_tables (business_id, name, kind, debit_rate, created_by_user_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [businessId, input.name, input.kind, input.debitRate, userId]
  );
  const id = result.rows[0].id;
  await saveRates(businessId, id, userId, input.creditRates);
  return id;
}

export async function updateFeeTable(
  businessId: string,
  tableId: string,
  userId: string,
  input: Omit<FeeTableInput, 'kind'>
): Promise<void> {
  const ratesChanged = await saveRates(businessId, tableId, userId, input.creditRates);
  await db().query(
    `UPDATE card_fee_tables
     SET name = $3, debit_rate = $4, updated_by_user_id = $5, updated_at = NOW()
     WHERE business_id = $1 AND id = $2
       AND (name IS DISTINCT FROM $3 OR debit_rate IS DISTINCT FROM $4::numeric OR $6::boolean)`,
    [businessId, tableId, input.name, input.debitRate, userId, ratesChanged > 0]
  );
}

export type LockedFeeTable = {
  row: { id: string; kind: 'simple' | 'full'; deleted_at: Date | null; updated_at: Date };
  versionMatches: boolean;
};

export async function lockFeeTable(businessId: string, tableId: string, version: string): Promise<LockedFeeTable | null> {
  const result = await db().query<LockedFeeTable['row'] & { version_matches: boolean }>(
    `SELECT id, kind, deleted_at, updated_at,
       date_trunc('milliseconds', updated_at) = $3::timestamptz AS version_matches
     FROM card_fee_tables
     WHERE business_id = $1 AND id = $2
     FOR UPDATE`,
    [businessId, tableId, version]
  );
  const row = result.rows[0];
  if (!row) return null;
  const { version_matches, ...table } = row;
  return { row: table, versionMatches: version_matches };
}

export async function softDeleteFeeTable(businessId: string, tableId: string, userId: string): Promise<void> {
  await db().query(
    `UPDATE card_fee_tables
     SET deleted_at = NOW(), deleted_by_user_id = $3, updated_by_user_id = $3, updated_at = NOW()
     WHERE business_id = $1 AND id = $2 AND deleted_at IS NULL`,
    [businessId, tableId, userId]
  );
}

export type FeeChangeView = {
  id: string;
  subject: 'settings' | 'table' | 'rate';
  table_id: string | null;
  table_name: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown>;
  changed_by_user_id: string | null;
  changed_by_name: string | null;
  changed_at: Date;
};

export async function fetchFeeChanges(businessId: string, limit: number): Promise<FeeChangeView[]> {
  const result = await db().query<FeeChangeView>(
    `SELECT c.id, c.subject, c.table_id, t.name AS table_name, c.old_values, c.new_values,
       c.changed_by_user_id, u.full_name AS changed_by_name, c.changed_at
     FROM card_fee_changes c
     LEFT JOIN card_fee_tables t ON t.business_id = c.business_id AND t.id = c.table_id
     LEFT JOIN users u ON u.id = c.changed_by_user_id
     WHERE c.business_id = $1
     ORDER BY c.changed_at DESC, c.id
     LIMIT $2`,
    [businessId, limit]
  );
  return result.rows;
}
