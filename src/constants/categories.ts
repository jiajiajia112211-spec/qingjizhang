import type { Account, Category } from '../types';

/** 预置支出 / 收入分类（颜色使用 iOS 系统色） */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'food', name: '餐饮', type: 'expense', color: '#FF9500', icon: 'food' },
  { id: 'transport', name: '交通', type: 'expense', color: '#007AFF', icon: 'transport' },
  { id: 'trip-taxi', name: '出差打车', type: 'expense', color: '#FF9500', icon: 'taxi' },
  { id: 'trip-hotel', name: '出差住宿', type: 'expense', color: '#5E5CE6', icon: 'hotel' },
  { id: 'trip-train', name: '出差高铁', type: 'expense', color: '#30B0C7', icon: 'train' },
  { id: 'shopping', name: '购物', type: 'expense', color: '#FF2D55', icon: 'shopping' },
  { id: 'housing', name: '居住', type: 'expense', color: '#5856D6', icon: 'housing' },
  { id: 'fun', name: '娱乐', type: 'expense', color: '#AF52DE', icon: 'fun' },
  { id: 'medical', name: '医疗', type: 'expense', color: '#30B0C7', icon: 'medical' },
  { id: 'education', name: '教育', type: 'expense', color: '#00C7BE', icon: 'education' },
  { id: 'telecom', name: '通讯', type: 'expense', color: '#32ADE6', icon: 'telecom' },
  { id: 'other-exp', name: '其他', type: 'expense', color: '#8E8E93', icon: 'other' },
  { id: 'salary', name: '工资', type: 'income', color: '#34C759', icon: 'salary' },
  { id: 'bonus', name: '奖金', type: 'income', color: '#FF9500', icon: 'bonus' },
  { id: 'invest', name: '投资', type: 'income', color: '#007AFF', icon: 'invest' },
  { id: 'parttime', name: '兼职', type: 'income', color: '#5856D6', icon: 'parttime' },
  { id: 'other-inc', name: '其他收入', type: 'income', color: '#8E8E93', icon: 'other' },
];

/**
 * 合并预置分类：补齐新版本新增的预置分类（出差打车 / 住宿 / 高铁），
 * 并按预置顺序排列，用于旧版本地数据与旧备份导入的兼容。
 */
export function mergeDefaultCategories(list: Category[]): Category[] {
  const map = new Map(list.map((c) => [c.id, c]));
  for (const d of DEFAULT_CATEGORIES) {
    if (!map.has(d.id)) map.set(d.id, d);
  }
  const order = DEFAULT_CATEGORIES.map((c) => c.id);
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...map.values()].sort((a, b) => rank(a.id) - rank(b.id));
}

/** 预置账户：现金、银行卡、支付宝、微信、信用卡 */
export const DEFAULT_ACCOUNTS: Account[] = [
  { id: 'cash', name: '现金', icon: 'cash', color: '#34C759', initialBalance: 0 },
  { id: 'bank', name: '银行卡', icon: 'bank', color: '#5856D6', initialBalance: 0 },
  { id: 'alipay', name: '支付宝', icon: 'alipay', color: '#1677FF', initialBalance: 0 },
  { id: 'wechat', name: '微信', icon: 'wechat', color: '#07C160', initialBalance: 0 },
  { id: 'credit', name: '信用卡', icon: 'credit', color: '#FF9500', initialBalance: 0 },
];

/** 新建账户时可选的图标预设 */
export const ACCOUNT_PRESETS: Array<Pick<Account, 'icon' | 'color'>> = [
  { icon: 'cash', color: '#34C759' },
  { icon: 'bank', color: '#5856D6' },
  { icon: 'alipay', color: '#1677FF' },
  { icon: 'wechat', color: '#07C160' },
  { icon: 'credit', color: '#FF9500' },
];

/** 设置页可选货币 */
export const CURRENCIES: Array<{ code: string; symbol: string; label: string }> = [
  { code: 'CNY', symbol: '¥', label: '人民币 CNY' },
  { code: 'USD', symbol: '$', label: '美元 USD' },
  { code: 'EUR', symbol: '€', label: '欧元 EUR' },
  { code: 'GBP', symbol: '£', label: '英镑 GBP' },
  { code: 'JPY', symbol: '￥', label: '日元 JPY' },
];
