import { useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { Page } from '../components/layout/Page';
import { Sheet } from '../components/ui/Sheet';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { CategoryIcon } from '../constants/icons';
import { useStore } from '../store/useStore';
import { useUIStore } from '../store/useUIStore';
import { accountBalances } from '../utils/balance';
import { isReimbursedAdvance } from '../utils/advance';
import { formatMoney } from '../utils/format';
import { ACCOUNT_PRESETS } from '../constants/categories';
import type { Account } from '../types';

/** 账户页：总资产、账户列表（点击编辑）、新增账户、发起转账 */
export function AccountsPage() {
  const accounts = useStore((s) => s.accounts);
  const transactions = useStore((s) => s.transactions);
  const currency = useStore((s) => s.settings.currency);
  const openAdd = useUIStore((s) => s.openAdd);

  const [editing, setEditing] = useState<Account | null>(null);
  const [creating, setCreating] = useState(false);

  const balances = useMemo(
    () => accountBalances(transactions, accounts),
    [transactions, accounts],
  );
  const total = useMemo(
    () => Math.round(accounts.reduce((sum, a) => sum + (balances[a.id] ?? 0), 0) * 100) / 100,
    [accounts, balances],
  );

  return (
    <Page
      title="账户"
      large
      back
      right={
        <button
          className="flex h-9 w-9 items-center justify-center rounded-full text-ios-blue active:scale-95 active:opacity-50"
          onClick={() => setCreating(true)}
          aria-label="新增账户"
        >
          <Plus className="h-5 w-5" strokeWidth={2.3} />
        </button>
      }
    >
      <div className="space-y-3.5 px-4">
        {/* 净资产 */}
        <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#22243A] via-[#252A4A] to-[#0B2C6B] p-5 text-white shadow-hero">
          <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-white/[0.08]" />
          <div className="pointer-events-none absolute -bottom-16 -left-8 h-36 w-36 rounded-full bg-white/[0.05]" />
          <div className="relative">
            <p className="text-[12px] text-white/65">净资产 · 所有账户余额合计</p>
            <p className="mt-1.5 text-[32px] font-bold leading-none tracking-[-0.03em] tabular-nums">
              {formatMoney(total, currency)}
            </p>
            <div className="mt-3 flex gap-1.5">
              <span className="rounded-full bg-white/[0.12] px-2.5 py-1 text-[10px] text-white/80">
                {accounts.length} 个账户
              </span>
              <span className="rounded-full bg-white/[0.12] px-2.5 py-1 text-[10px] text-white/80">
                余额实时计算
              </span>
            </div>
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="flex gap-2.5">
          <button
            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-btn bg-gradient-to-br from-[#3898FF] to-[#0067E0] text-[14px] font-semibold text-white shadow-[0_8px_18px_-10px_rgba(0,100,230,0.9)] transition active:scale-[0.98]"
            onClick={() => openAdd({ presetType: 'transfer' })}
          >
            <ArrowLeftRight className="h-4 w-4" /> 转账
          </button>
          <button
            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-btn bg-white text-[14px] font-semibold text-ios-label shadow-card transition active:scale-[0.98] dark:bg-ios-darkcard dark:text-white"
            onClick={() => setCreating(true)}
          >
            <Plus className="h-4 w-4" /> 新增账户
          </button>
        </div>

        {/* 账户列表 */}
        {accounts.length === 0 ? (
          <div className="rounded-card bg-white shadow-card dark:bg-ios-darkcard">
            <EmptyState
              icon={Plus}
              title="还没有账户"
              subtitle="添加现金、银行卡等账户开始记账"
              action={{ label: '新增账户', onClick: () => setCreating(true) }}
            />
          </div>
        ) : (
          <div className="overflow-hidden rounded-card bg-white shadow-card dark:bg-ios-darkcard">
            {accounts.map((a) => {
              const balance = balances[a.id] ?? 0;
              return (
                <button
                  key={a.id}
                  className="flex w-full items-center gap-3 border-b-[0.5px] border-ios-separator px-4 py-3.5 text-left last:border-0 active:bg-black/[0.025] dark:border-white/[0.12] dark:active:bg-white/[0.04]"
                  onClick={() => setEditing(a)}
                >
                  <span
                    className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: a.color }}
                  >
                    <CategoryIcon
                      name={a.icon}
                      className="h-[19px] w-[19px] text-white"
                      strokeWidth={2.1}
                    />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[16px] font-medium text-ios-label dark:text-white">
                    {a.name}
                  </span>
                  <span
                    className={`shrink-0 text-[16px] font-semibold tabular-nums ${
                      balance < 0 ? 'text-ios-red' : 'text-ios-label dark:text-white'
                    }`}
                  >
                    {formatMoney(balance, currency)}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-ios-tertiary" />
                </button>
              );
            })}
          </div>
        )}

        <p className="px-2 text-[11px] leading-5 text-ios-secondary">
          账户余额由初始余额与全部交易流水实时计算。点击账户可修改名称、图标与初始余额；删除账户会同时删除其相关交易。
        </p>
      </div>

      {/* 新增 / 编辑账户弹窗 */}
      <AccountFormSheet
        open={creating || editing !== null}
        account={editing}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
      />
    </Page>
  );
}

/** 新增 / 编辑账户表单弹窗 */
function AccountFormSheet({
  open,
  account,
  onClose,
}: {
  open: boolean;
  account: Account | null;
  onClose: () => void;
}) {
  const transactions = useStore((s) => s.transactions);
  const accountCount = useStore((s) => s.accounts.length);
  const [name, setName] = useState('');
  const [presetIdx, setPresetIdx] = useState(0);
  const [initial, setInitial] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const showToast = useUIStore((s) => s.showToast);

  // 打开时按账户初始化
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setName(account?.name ?? '');
    setPresetIdx(
      Math.max(
        ACCOUNT_PRESETS.findIndex((p) => p.icon === (account?.icon ?? 'cash')),
        0,
      ),
    );
    setInitial(account && account.initialBalance !== 0 ? String(account.initialBalance) : '');
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const preset = ACCOUNT_PRESETS[presetIdx];

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('请输入账户名称', { type: 'warn' });
      return;
    }
    const init = initial.trim() === '' ? 0 : Number(initial);
    if (Number.isNaN(init) || Math.abs(init) > 99999999) {
      showToast('初始余额格式不正确', { type: 'warn' });
      return;
    }
    const s = useStore.getState();
    if (account) {
      s.updateAccount(account.id, {
        name: trimmed,
        icon: preset.icon,
        color: preset.color,
        initialBalance: init,
      });
      showToast('账户已更新');
    } else {
      s.addAccount({
        name: trimmed,
        icon: preset.icon,
        color: preset.color,
        initialBalance: init,
      });
      showToast('账户已创建');
    }
    onClose();
  };

  const relatedCount = account
    ? transactions.filter(
        (t) => t.accountId === account.id || t.toAccountId === account.id,
      ).length
    : 0;
  // 仅作为「到账账户」关联的已到账垫付：删除账户后回到待报销，不删除记录
  const receivedCount = account
    ? transactions.filter(
        (t) =>
          isReimbursedAdvance(t) &&
          t.advance.receiveAccountId === account.id &&
          t.accountId !== account.id &&
          t.toAccountId !== account.id,
      ).length
    : 0;

  return (
    <>
      <Sheet open={open} onClose={onClose} className="max-h-[var(--sheet-max-h-tall)]">
        <div className="flex max-h-[var(--sheet-max-h-tall)] flex-col">
          <div className="relative flex items-center justify-center px-4 pb-3">
            <h3 className="text-[17px] font-semibold text-ios-label dark:text-white">
              {account ? '编辑账户' : '新增账户'}
            </h3>
            <button
              className="absolute right-4 flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-ios-secondary active:opacity-60 dark:bg-white/[0.12]"
              onClick={onClose}
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="scroll-contain min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-2">
            {/* 图标选择 */}
            <div className="flex justify-between gap-2 rounded-card bg-ios-bg p-3 dark:bg-ios-darkcard2">
              {ACCOUNT_PRESETS.map((p, i) => (
                <button
                  key={p.icon}
                  aria-label={`选择${p.icon}图标`}
                  className={`flex h-11 w-11 items-center justify-center rounded-full transition active:scale-95 ${
                    i === presetIdx
                      ? 'ring-2 ring-ios-blue ring-offset-2 ring-offset-white dark:ring-offset-ios-darkcard2'
                      : 'opacity-60'
                  }`}
                  style={{ backgroundColor: p.color }}
                  onClick={() => setPresetIdx(i)}
                >
                  <CategoryIcon name={p.icon} className="h-5 w-5 text-white" />
                </button>
              ))}
            </div>

            {/* 名称 */}
            <div className="flex items-center gap-3 rounded-[14px] bg-ios-bg px-4 dark:bg-ios-darkcard2">
              <span className="shrink-0 text-[14px] text-ios-secondary">名称</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="如：招行储蓄卡"
                maxLength={12}
                className="min-h-[48px] w-full bg-transparent text-right text-[16px] text-ios-label outline-none placeholder:text-ios-tertiary dark:text-white"
              />
            </div>

            {/* 初始余额 */}
            <div className="flex items-center gap-3 rounded-[14px] bg-ios-bg px-4 dark:bg-ios-darkcard2">
              <span className="shrink-0 text-[14px] text-ios-secondary">初始余额</span>
              <input
                type="number"
                inputMode="decimal"
                value={initial}
                onChange={(e) => setInitial(e.target.value)}
                placeholder="0.00"
                className="min-h-[48px] w-full bg-transparent text-right text-[16px] tabular-nums text-ios-label outline-none placeholder:text-ios-tertiary dark:text-white"
              />
            </div>

            {account && (
              <button
                className="flex h-11 w-full items-center justify-center gap-1.5 rounded-btn bg-ios-red/10 text-[14px] font-semibold text-ios-red transition active:opacity-60 disabled:opacity-40"
                disabled={accountCount <= 1}
                onClick={() => {
                  if (accountCount <= 1) {
                    showToast('至少保留一个账户', { type: 'warn' });
                    return;
                  }
                  setConfirmDelete(true);
                }}
              >
                <Trash2 className="h-4 w-4" />
                {accountCount <= 1 ? '至少保留一个账户' : '删除该账户'}
              </button>
            )}
          </div>

          <div className="flex gap-3 px-4 pb-[calc(16px+var(--safe-bottom))] pt-3">
            <button
              className="h-11 flex-1 rounded-btn bg-black/[0.06] text-[16px] font-semibold text-ios-label active:opacity-60 dark:bg-white/[0.1] dark:text-white"
              onClick={onClose}
            >
              取消
            </button>
            <button
              className="h-11 flex-[2] rounded-btn bg-gradient-to-br from-[#3898FF] to-[#0067E0] text-[16px] font-semibold text-white shadow-[0_8px_18px_-10px_rgba(0,100,230,0.9)] active:opacity-90"
              onClick={save}
            >
              {account ? '保存' : '创建'}
            </button>
          </div>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmDelete}
        title={`删除「${account?.name ?? ''}」？`}
        message={
          relatedCount > 0 || receivedCount > 0
            ? [
                relatedCount > 0
                  ? `该账户下的 ${relatedCount} 笔交易将一并删除，且无法撤销。`
                  : '',
                receivedCount > 0
                  ? `${relatedCount > 0 ? '另外' : '有'} ${receivedCount} 笔已到账垫付以该账户作为到账账户，删除后将回到「待报销」。`
                  : '',
              ]
                .filter(Boolean)
                .join(' ')
            : '删除后无法撤销。'
        }
        confirmText="删除"
        destructive
        onConfirm={() => {
          if (account) useStore.getState().deleteAccount(account.id);
          showToast('账户已删除');
          onClose();
        }}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}
