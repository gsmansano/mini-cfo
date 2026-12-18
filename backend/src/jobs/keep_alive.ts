import { withIdentity } from '../db/client';
import { insertEntryGroup, type EntryGroupView } from '../db/entry_groups';
import { ensureKeepAliveCategory, fetchKeepAliveTarget } from '../db/keep_alive';

export const KEEP_ALIVE_SOURCE = 'keepalive';
export const KEEP_ALIVE_CATEGORY = 'Teste automático';
export const KEEP_ALIVE_DESCRIPTION = 'Venda automática diária';
export const KEEP_ALIVE_AMOUNT = '1.00';

export type KeepAliveConfig = { businessId: string; userId: string };

export function keepAliveConfig(env: NodeJS.ProcessEnv = process.env): KeepAliveConfig {
  const businessId = env.KEEPALIVE_BUSINESS_ID?.trim();
  const userId = env.KEEPALIVE_USER_ID?.trim();
  if (!businessId || !userId) {
    throw new Error('KEEPALIVE_BUSINESS_ID and KEEPALIVE_USER_ID must be set');
  }
  return { businessId, userId };
}

export async function runKeepAlive(config: KeepAliveConfig, today: string): Promise<EntryGroupView> {
  return withIdentity(config, async () => {
    const target = await fetchKeepAliveTarget(config.businessId, config.userId);
    if (!target || target.role !== 'owner' || !target.isDemo) {
      throw new Error('The keep-alive writes only to a demo business, as its owner');
    }
    const categoryId = await ensureKeepAliveCategory(config.businessId, config.userId, KEEP_ALIVE_CATEGORY);
    return insertEntryGroup({
      businessId: config.businessId,
      userId: config.userId,
      approvalStatus: 'approved',
      source: KEEP_ALIVE_SOURCE,
      fields: {
        description: KEEP_ALIVE_DESCRIPTION,
        entryType: 'inflow',
        competenceDate: today,
        paymentDate: today,
        itemPaymentMethod: 'Pix',
      },
      items: [{ categoryId, amount: KEEP_ALIVE_AMOUNT, expenseType: null }],
      payments: [{ paymentMethod: 'Pix', amount: KEEP_ALIVE_AMOUNT }],
    });
  });
}
