import type { Account, Transaction } from '../types';

/**
 * 一次性算出所有账户余额（O(交易数 + 账户数)）。
 * 账户余额 = 初始余额 ± 流水；余额实时推导而非落库，保证增删改后永不失同步。
 */
export function accountBalances(
  txns: Transaction[],
  accounts: Account[],
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const a of accounts) map[a.id] = a.initialBalance;

  for (const t of txns) {
    if (t.type === 'expense') {
      map[t.accountId] = (map[t.accountId] ?? 0) - t.amount;
    } else if (t.type === 'income') {
      map[t.accountId] = (map[t.accountId] ?? 0) + t.amount;
    } else {
      map[t.accountId] = (map[t.accountId] ?? 0) - t.amount;
      if (t.toAccountId) map[t.toAccountId] = (map[t.toAccountId] ?? 0) + t.amount;
    }
  }

  for (const id of Object.keys(map)) {
    map[id] = Math.round(map[id] * 100) / 100;
  }
  return map;
}

/** 单个账户余额（保留该 API，供单点查询使用） */
export function accountBalance(txns: Transaction[], account: Account): number {
  let balance = account.initialBalance;
  for (const t of txns) {
    if (t.type === 'expense' && t.accountId === account.id) {
      balance -= t.amount;
    } else if (t.type === 'income' && t.accountId === account.id) {
      balance += t.amount;
    } else if (t.type === 'transfer') {
      if (t.accountId === account.id) balance -= t.amount;
      if (t.toAccountId === account.id) balance += t.amount;
    }
  }
  return Math.round(balance * 100) / 100;
}

/** 所有账户余额合计（总资产） */
export function totalBalance(txns: Transaction[], accounts: Account[]): number {
  return Math.round(
    accounts.reduce((sum, a) => sum + accountBalance(txns, a), 0) * 100,
  ) / 100;
}
