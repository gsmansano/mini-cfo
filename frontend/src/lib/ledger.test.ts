import { describe, expect, it } from 'vitest';
import { formatDateTime } from './format';
import {
  activeFilterCount,
  auditTrail,
  EMPTY_FILTERS,
  filterError,
  hasFilters,
  ledgerQuery,
  readPageSize,
  pageSummary,
  type AuditedEntryView,
} from './ledger';

const CREATED = '2026-03-10T12:00:00.000Z';
const APPROVED = '2026-03-11T09:30:00.000Z';
const EDITED = '2026-03-15T18:45:00.000Z';
const DELETED = '2026-03-20T08:00:00.000Z';

const base: AuditedEntryView = {
  entry_group_id: 'g1',
  business_id: 'b1',
  description: 'Marmita',
  total: '20.00',
  items: [{ id: 'e1', category_id: 'c1', category_name: 'Vendas', amount: '20.00' }],
  payments: [{ id: 'p1', payment_method: 'Pix', amount: '20.00' }],
  entry_type: 'inflow',
  competence_date: '2026-03-10',
  payment_date: null,
  approval_status: 'pending',
  created_by_user_id: 'u-staff',
  created_at: CREATED,
  updated_at: CREATED,
  created_by_name: 'Balcão',
  updated_by_user_id: null,
  updated_by_name: null,
  approved_by_user_id: null,
  approved_by_name: null,
  approved_at: null,
  deleted_at: null,
  deleted_by_user_id: null,
  deleted_by_name: null,
};

const texts = (entry: AuditedEntryView) => auditTrail(entry).map((event) => event.text);

describe('formatDateTime', () => {
  it('formats a timestamp in the device time zone as dd/mm/aaaa às hh:mm', () => {
    expect(formatDateTime(CREATED)).toMatch(/^\d{2}\/\d{2}\/2026 às \d{2}:\d{2}$/);
  });

  it('shows a dash for bad input', () => {
    expect(formatDateTime('not a date')).toBe('—');
  });
});

describe('auditTrail', () => {
  it('shows only the creation for an untouched entry', () => {
    expect(texts(base)).toEqual([`Criado por Balcão em ${formatDateTime(CREATED)}`]);
  });

  it('shows the review without repeating it as a change', () => {
    const approved = {
      ...base,
      approval_status: 'approved' as const,
      approved_by_user_id: 'u-owner',
      approved_by_name: 'Dona',
      approved_at: APPROVED,
      updated_by_user_id: 'u-owner',
      updated_by_name: 'Dona',
      updated_at: APPROVED,
    };
    expect(texts(approved)).toEqual([
      `Criado por Balcão em ${formatDateTime(CREATED)}`,
      `Aprovado por Dona em ${formatDateTime(APPROVED)}`,
    ]);
    expect(texts({ ...approved, approval_status: 'rejected' })[1]).toBe(`Recusado por Dona em ${formatDateTime(APPROVED)}`);
  });

  it('shows a later edit by who made it', () => {
    const edited = {
      ...base,
      approval_status: 'approved' as const,
      approved_by_user_id: 'u-owner',
      approved_by_name: 'Dona',
      approved_at: APPROVED,
      updated_by_user_id: 'u-owner',
      updated_by_name: 'Dona',
      updated_at: EDITED,
    };
    expect(texts(edited)[2]).toBe(`Alterado por Dona em ${formatDateTime(EDITED)}`);
  });

  it('skips the approval line for owner entries approved on creation', () => {
    expect(texts({ ...base, approval_status: 'approved' })).toHaveLength(1);
  });

  it('shows the deletion last without repeating it as a change', () => {
    const deleted = {
      ...base,
      updated_by_user_id: 'u-owner',
      updated_by_name: 'Dona',
      updated_at: DELETED,
      deleted_at: DELETED,
      deleted_by_user_id: 'u-owner',
      deleted_by_name: 'Dona',
    };
    expect(texts(deleted)).toEqual([
      `Criado por Balcão em ${formatDateTime(CREATED)}`,
      `Excluído por Dona em ${formatDateTime(DELETED)}`,
    ]);
  });

  it('names an unknown person when the name is missing', () => {
    expect(texts({ ...base, created_by_name: null })[0]).toContain('pessoa desconhecida');
  });
});

describe('readPageSize', () => {
  it('keeps a saved size from the list', () => {
    expect(readPageSize('50')).toBe(50);
  });

  it('falls back to the default for anything else', () => {
    expect(readPageSize(null)).toBe(20);
    expect(readPageSize('37')).toBe(20);
    expect(readPageSize('1000')).toBe(20);
  });
});

describe('ledgerQuery', () => {
  it('sends only the page with no filters', () => {
    expect(ledgerQuery(EMPTY_FILTERS, 0, false)).toBe('/ledgers?limit=20&offset=0');
  });

  it('asks for open entries, oldest first, in the open view', () => {
    expect(ledgerQuery(EMPTY_FILTERS, 0, false, true)).toBe('/ledgers?limit=20&offset=0&payment=open&order=oldest');
  });

  it('sends every filter, trims the search and asks for deleted entries in the detail view', () => {
    const query = ledgerQuery(
      { q: '  pão & leite ', from: '2026-03-01', to: '2026-03-31', categoryId: 'c1', entryType: 'outflow', status: 'approved' },
      50,
      true,
      false,
      50,
    );
    const params = new URLSearchParams(query.split('?')[1]);
    expect(Object.fromEntries(params)).toEqual({
      limit: '50',
      offset: '50',
      q: 'pão & leite',
      from: '2026-03-01',
      to: '2026-03-31',
      category_id: 'c1',
      entry_type: 'outflow',
      status: 'approved',
      include_deleted: 'true',
    });
  });
});

describe('filterError', () => {
  it('accepts empty filters and a single day', () => {
    expect(filterError(EMPTY_FILTERS)).toBeNull();
    expect(filterError({ ...EMPTY_FILTERS, from: '2026-03-05', to: '2026-03-05' })).toBeNull();
  });

  it('rejects a reversed range, bad dates and a long search', () => {
    expect(filterError({ ...EMPTY_FILTERS, from: '2026-03-06', to: '2026-03-05' })).toBe('A data inicial vem depois da final.');
    expect(filterError({ ...EMPTY_FILTERS, from: '2026-02-30' })).toBe('Data inicial inválida.');
    expect(filterError({ ...EMPTY_FILTERS, q: 'a'.repeat(101) })).toBe('A busca aceita até 100 caracteres.');
  });

  it('knows when any filter is set', () => {
    expect(hasFilters(EMPTY_FILTERS)).toBe(false);
    expect(hasFilters({ ...EMPTY_FILTERS, status: 'pending' })).toBe(true);
    expect(hasFilters({ ...EMPTY_FILTERS, q: '   ' })).toBe(false);
  });

  it('counts a date range as one filter for the collapsed title', () => {
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0);
    expect(activeFilterCount({ ...EMPTY_FILTERS, from: '2026-03-01', to: '2026-03-31', q: 'pão' })).toBe(2);
    expect(activeFilterCount({ ...EMPTY_FILTERS, to: '2026-03-31', status: 'pending', entryType: 'inflow' })).toBe(3);
  });
});

describe('pageSummary', () => {
  it('describes the visible range', () => {
    expect(pageSummary({ total: 137, offset: 50 }, 50)).toBe('51–100 de 137 lançamentos');
    expect(pageSummary({ total: 1, offset: 0 }, 1)).toBe('1–1 de 1 lançamento');
    expect(pageSummary({ total: 0, offset: 0 }, 0)).toBe('Nenhum lançamento.');
  });
});
