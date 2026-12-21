import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import type { Account, AdvanceInfo, Transaction } from '../types';

/** 出差报销常用分类 id（新建垫付时默认选中第一个） */
export const TRIP_CATEGORY_IDS = ['trip-taxi', 'trip-hotel', 'trip-train'] as const;

/** 是否为有效的公司垫付支出 */
export function isAdvanceTx(t: Transaction): t is Transaction & { advance: AdvanceInfo } {
  return (
    t.type === 'expense' &&
    !!t.advance &&
    (t.advance.status === 'pending' || t.advance.status === 'reimbursed')
  );
}

/** 待报销 */
export function isPendingAdvance(t: Transaction): t is Transaction & { advance: AdvanceInfo } {
  return isAdvanceTx(t) && t.advance.status === 'pending';
}

/** 已报销到账 */
export function isReimbursedAdvance(
  t: Transaction,
): t is Transaction & { advance: AdvanceInfo } {
  return isAdvanceTx(t) && t.advance.status === 'reimbursed';
}

/** 个人账本流水：排除所有公司垫付（待报销 + 已到账） */
export function personalTransactions(txns: Transaction[]): Transaction[] {
  return txns.filter((t) => !isAdvanceTx(t));
}

/** 规范化交易上的垫付字段，兜底处理旧数据 / 不完整的备份 */
export function normalizeAdvance(tx: Transaction): Transaction {
  if (!tx.advance) return tx;
  if (tx.type !== 'expense') {
    const { advance: _drop, ...rest } = tx;
    return rest;
  }
  const { status, receivedAt, receiveAccountId, batchId } = tx.advance;
  if (status !== 'pending' && status !== 'reimbursed') {
    const { advance: _drop, ...rest } = tx;
    return rest;
  }
  if (status === 'reimbursed' && (!receivedAt || !receiveAccountId)) {
    // 缺少到账信息的脏数据按待报销处理，避免账户余额加错
    return { ...tx, advance: { status: 'pending' } };
  }
  if (status === 'pending') {
    return { ...tx, advance: { status: 'pending' } };
  }
  return { ...tx, advance: { status, receivedAt, receiveAccountId, batchId } };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface AdvanceSummary {
  pendingCount: number;
  pendingTotal: number;
  /** 本月垫付（按垫付发生日期） */
  monthAdvance: number;
  reimbursedCount: number;
  /** 累计已到账 */
  receivedTotal: number;
}

/** 报销页顶部汇总 */
export function advanceSummary(txns: Transaction[], month: Date = new Date()): AdvanceSummary {
  const prefix = format(month, 'yyyy-MM');
  let pendingCount = 0;
  let pendingTotal = 0;
  let monthAdvance = 0;
  let reimbursedCount = 0;
  let receivedTotal = 0;

  for (const t of txns) {
    if (!isAdvanceTx(t)) continue;
    if (t.advance.status === 'pending') {
      pendingCount++;
      pendingTotal += t.amount;
    } else {
      reimbursedCount++;
      receivedTotal += t.amount;
    }
    if (t.date.startsWith(prefix)) monthAdvance += t.amount;
  }

  return {
    pendingCount,
    pendingTotal: round2(pendingTotal),
    monthAdvance: round2(monthAdvance),
    reimbursedCount,
    receivedTotal: round2(receivedTotal),
  };
}

export interface AdvanceGroup {
  key: string;
  label: string;
  /** 右侧补充说明，如到账账户 */
  meta: string;
  total: number;
  items: Transaction[];
}

/** 待报销列表：按垫付日期倒序分组 */
export function groupPendingAdvances(txns: Transaction[]): AdvanceGroup[] {
  const list = txns
    .filter(isPendingAdvance)
    .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
  const map = new Map<string, AdvanceGroup>();
  const groups: AdvanceGroup[] = [];
  for (const t of list) {
    let g = map.get(t.date);
    if (!g) {
      const d = new Date(t.date + 'T00:00:00');
      g = {
        key: t.date,
        label: `${format(d, 'M月d日')} ${format(d, 'EEE', { locale: zhCN })}`,
        meta: '',
        total: 0,
        items: [],
      };
      map.set(t.date, g);
      groups.push(g);
    }
    g.items.push(t);
    g.total = round2(g.total + t.amount);
  }
  return groups;
}

/** 已到账列表：按「到账日期 + 到账账户」分组倒序 */
export function groupReimbursedAdvances(
  txns: Transaction[],
  accounts: Account[],
): AdvanceGroup[] {
  const accName = new Map(accounts.map((a) => [a.id, a.name]));
  const list = txns.filter(isReimbursedAdvance).sort((a, b) => {
    const da = a.advance.receivedAt ?? '';
    const db = b.advance.receivedAt ?? '';
    if (da !== db) return da < db ? 1 : -1;
    return b.createdAt - a.createdAt;
  });
  const map = new Map<string, AdvanceGroup>();
  const groups: AdvanceGroup[] = [];
  for (const t of list) {
    const receivedAt = t.advance.receivedAt ?? '';
    const receiveAccountId = t.advance.receiveAccountId ?? '';
    const key = `${receivedAt}|${receiveAccountId}`;
    let g = map.get(key);
    if (!g) {
      const d = receivedAt ? new Date(receivedAt + 'T00:00:00') : new Date();
      g = {
        key,
        label: receivedAt
          ? `${format(d, 'M月d日')} ${format(d, 'EEE', { locale: zhCN })} 到账`
          : '已到账',
        meta: accName.get(receiveAccountId) ?? '未知账户',
        total: 0,
        items: [],
      };
      map.set(key, g);
      groups.push(g);
    }
    g.items.push(t);
    g.total = round2(g.total + t.amount);
  }
  return groups;
}