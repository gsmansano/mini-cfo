import type { Direction } from './categories';
import { evaluateMetric, type MetricFacts } from './metric_engine';
import type { Period } from './periods';

export const PERSONAL_GROUP_NAME = 'Pessoal';

export function normalizeName(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function isPersonalGroup(group: { name: string; direction: Direction | string }): boolean {
  return group.direction === 'outflow' && normalizeName(group.name) === normalizeName(PERSONAL_GROUP_NAME);
}

export function mixesPersonal(personalFlags: boolean[]): boolean {
  return personalFlags.some((flag) => flag) && personalFlags.some((flag) => !flag);
}

export function personalEntryGroups(facts: MetricFacts): Set<string> {
  const personal = new Set<string>();
  const business = new Set<string>();
  for (const item of facts.items) {
    (item.personal ? personal : business).add(item.entryGroupId);
  }
  return new Set([...personal].filter((id) => !business.has(id)));
}

export function splitPersonal(facts: MetricFacts): { business: MetricFacts; personal: MetricFacts } {
  const personalGroups = personalEntryGroups(facts);
  return {
    business: {
      items: facts.items.filter((item) => !item.personal),
      payments: facts.payments.filter((payment) => !personalGroups.has(payment.entryGroupId)),
    },
    personal: {
      items: facts.items.filter((item) => item.personal),
      payments: facts.payments.filter((payment) => personalGroups.has(payment.entryGroupId)),
    },
  };
}

export function personalOutflow(facts: MetricFacts, period: Period): number {
  return evaluateMetric({ measure: 'total', flow: 'outflow' }, splitPersonal(facts).personal, period);
}
