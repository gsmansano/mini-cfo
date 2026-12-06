import { describe, expect, it } from 'vitest';
import { filterGroups, searchKey } from './search';

const groups = [
  { label: 'Contas da casa', options: [{ value: '1', label: 'Água' }, { value: '2', label: 'Luz' }] },
  { label: 'Pessoal', options: [{ value: '3', label: 'Salário' }, { value: '4', label: 'Vale-transporte' }] },
];

describe('searchKey', () => {
  it('ignores case, accents and extra spaces', () => {
    expect(searchKey('  SALÁRIO   do mês ')).toBe('salario do mes');
  });
});

describe('filterGroups', () => {
  it('returns every group for an empty query', () => {
    expect(filterGroups(groups, '  ')).toBe(groups);
  });

  it('keeps only matching options, without accents', () => {
    expect(filterGroups(groups, 'agua')).toEqual([{ label: 'Contas da casa', options: [{ value: '1', label: 'Água' }] }]);
  });

  it('keeps a whole group when its name matches', () => {
    expect(filterGroups(groups, 'pessoal')).toEqual([groups[1]]);
  });

  it('returns nothing when nothing matches', () => {
    expect(filterGroups(groups, 'aluguel')).toEqual([]);
  });
});
