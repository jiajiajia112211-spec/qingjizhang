import { useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  CircleDollarSign,
  Download,
  FileJson,
  FileSpreadsheet,
  HandCoins,
  Info,
  Monitor,
  Moon,
  Sun,
  Target,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import { Page } from '../components/layout/Page';
import { Sheet } from '../components/ui/Sheet';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Switch } from '../components/ui/Switch';
import { PixelToggle } from '../components/ui/PixelToggle/PixelToggle';
import { useStore } from '../store/useStore';
import { useUIStore } from '../store/useUIStore';
import { useSystemDark } from '../hooks/useIsDark';
import { CURRENCIES } from '../constants/categories';
import { exportCSV, exportJSON, parseBackup } from '../utils/backup';
import { advanceSummary } from '../utils/advance';
import type { AppBackup, ThemeMode } from '../types';

const APP_VERSION = '1.2.0';

/** 场景在设置卡片内铺满宽度，圆角与卡片内嵌风格保持一致 */
const PIXEL_TOGGLE_STYLE = { '--pt-radius': '22px' } as CSSProperties;

/** 设置页：外观 / 跟随系统 / 通用 / 记账工具 / 数据与备份 / 危险操作 / 关于 */
export function SettingsPage() {
  const navigate = useNavigate();
  const settings = useStore((s) => s.settings);
  const transactions = useStore((s) => s.transactions);
  const accounts = useStore((s) => s.accounts);
  const categories = useStore((s) => s.categories);
  const budget = useStore((s) => s.budget);
  const showToast = useUIStore((s) => s.showToast);
  const advance = advanceSummary(transactions);
  const totalAdvances = advance.pendingCount + advance.reimbursedCount;

  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<{ backup: AppBackup; fileName: string } | null>(
    null,
  );
  const fileRef = useRef<HTMLInputElement>(null);

  // 外观：PixelToggle 的 checked=true 表示日间；跟随系统独立成组
  const themeMode = settings.theme;
  const systemDark = useSystemDark();
  const effectiveDark = themeMode === 'dark' || (themeMode === 'system' && systemDark);
  const isDay = !effectiveDark;
  const followSystem = themeMode === 'system';
  const setTheme = (mode: ThemeMode) => useStore.getState().updateSettings({ theme: mode });
  const handleDayChange = (day: boolean) => setTheme(day ? 'light' : 'dark');
  const handleFollowSystemChange = (on: boolean) => {
    // 关闭跟随时落到当前生效的外观，避免界面闪跳
    setTheme(on ? 'system' : effectiveDark ? 'dark' : 'light');
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const backup = parseBackup(text);
      // 先解析成功，再请用户确认覆盖，避免误选文件直接清空数据
      setPendingBackup({ backup, fileName: file.name });
    } catch (e) {
      showToast(e instanceof Error ? e.message : '导入失败', { type: 'warn' });
    }
  };

  const advanceMeta =
    advance.pendingCount > 0
      ? `待报销 ${advance.pendingCount} 笔`
      : advance.reimbursedCount > 0
        ? `已到账 ${advance.reimbursedCount} 笔`
        : '未使用';

  return (
    <Page title="设置" large tabPadding>
      <div className="space-y-5 px-4">
        {/* 外观：像素日夜开关（尺寸随卡片宽度等比缩放） */}
        <Section title="外观">
          <div className="flex items-center gap-3 px-4 pb-2 pt-3.5">
            <RowIcon icon={<Moon className="h-[17px] w-[17px] text-white" />} bg="#5856D6" />
            <span className="flex-1 text-[16px] text-ios-label dark:text-white">日间 / 夜间</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                isDay
                  ? 'bg-ios-orange/10 text-ios-orange dark:bg-ios-orange/15'
                  : 'bg-ios-indigo/10 text-ios-indigo dark:bg-ios-indigo/15'
              }`}
            >
              {isDay ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
              {isDay ? '日间' : '夜间'}
            </span>
          </div>
          <div className="px-2.5 pb-1.5">
            <PixelToggle
              checked={isDay}
              onCheckedChange={handleDayChange}
              height={480}
              ariaLabel="切换日间 / 夜间模式"
              className="w-full"
              style={PIXEL_TOGGLE_STYLE}
            />
          </div>
          <p className="px-4 pb-3 pt-1 text-center text-[11px] leading-4 text-ios-secondary">
            {followSystem
              ? '正在跟随系统外观，拖动或轻点滑块可改为手动'
              : '拖动滑块或轻点，切换日间 / 夜间'}
          </p>
        </Section>

        {/* 跟随系统：独立放置，避免与手动切换混在一起 */}
        <Section title="跟随系统">
          <div className="flex items-center gap-3 px-4 py-3">
            <RowIcon icon={<Monitor className="h-[17px] w-[17px] text-white" />} bg="#8E8E93" />
            <div className="min-w-0 flex-1">
              <p className="text-[16px] text-ios-label dark:text-white">自动跟随系统外观</p>
              <p className="mt-0.5 text-[11px] leading-4 text-ios-secondary">
                {followSystem
                  ? systemDark
                    ? '系统当前为深色，已切换为夜间效果'
                    : '系统当前为浅色，已切换为日间效果'
                  : '开启后，日间 / 夜间将随系统外观自动切换'}
              </p>
            </div>
            <Switch
              checked={followSystem}
              onChange={handleFollowSystemChange}
              ariaLabel="跟随系统外观"
            />
          </div>
        </Section>

        {/* 通用 */}
        <Section title="通用">
          <button
            type="button"
            className="flex w-full items-center gap-3 px-4 py-3 active:bg-black/[0.03] dark:active:bg-white/[0.04]"
            onClick={() => setCurrencyOpen(true)}
          >
            <RowIcon
              icon={<CircleDollarSign className="h-[17px] w-[17px] text-white" />}
              bg="#FF9500"
            />
            <span className="flex-1 text-left text-[16px] text-ios-label dark:text-white">
              货币单位
            </span>
            <span className="text-[15px] font-medium text-ios-secondary">{settings.currency}</span>
            <ChevronRight className="h-4 w-4 text-ios-tertiary" />
          </button>
        </Section>

        {/* 记账工具 */}
        <Section title="记账工具">
          <button
            className="flex w-full items-center gap-3 px-4 py-3 active:bg-black/[0.03] dark:active:bg-white/[0.04]"
            onClick={() => navigate('/reimburse')}
          >
            <RowIcon icon={<HandCoins className="h-[17px] w-[17px] text-white" />} bg="#FF9500" />
            <span className="flex-1 text-left text-[16px] text-ios-label dark:text-white">
              垫付与报销
            </span>
            {advance.pendingCount > 0 ? (
              <span className="rounded-full bg-ios-orange/10 px-2 py-0.5 text-[11px] font-medium text-ios-orange dark:bg-ios-orange/15">
                {advanceMeta}
              </span>
            ) : (
              <span className="text-[12px] text-ios-secondary">{advanceMeta}</span>
            )}
            <ChevronRight className="h-4 w-4 text-ios-tertiary" />
          </button>
          <RowDivider />
          <button
            className="flex w-full items-center gap-3 px-4 py-3 active:bg-black/[0.03] dark:active:bg-white/[0.04]"
            onClick={() => navigate('/accounts')}
          >
            <RowIcon icon={<Wallet className="h-[17px] w-[17px] text-white" />} bg="#34C759" />
            <span className="flex-1 text-left text-[16px] text-ios-label dark:text-white">
              账户管理
            </span>
            <span className="text-[12px] text-ios-secondary">{accounts.length} 个账户</span>
            <ChevronRight className="h-4 w-4 text-ios-tertiary" />
          </button>
          <RowDivider />
          <button
            className="flex w-full items-center gap-3 px-4 py-3 active:bg-black/[0.03] dark:active:bg-white/[0.04]"
            onClick={() => navigate('/budget')}
          >
            <RowIcon icon={<Target className="h-[17px] w-[17px] text-white" />} bg="#AF52DE" />
            <span className="flex-1 text-left text-[16px] text-ios-label dark:text-white">
              预算设置
            </span>
            <span className="text-[12px] text-ios-secondary">
              {budget.monthlyTotal > 0 ? '已设置' : '未设置'}
            </span>
            <ChevronRight className="h-4 w-4 text-ios-tertiary" />
          </button>
        </Section>

        {/* 数据与备份 */}
        <Section title="数据与备份">
          <div className="grid grid-cols-3 divide-x divide-ios-separator px-2 py-3.5 dark:divide-white/[0.12]">
            <StatCell value={transactions.length} label="交易笔数" />
            <StatCell value={accounts.length} label="账户" />
            <StatCell value={totalAdvances} label="垫付记录" />
          </div>
          <RowDivider full />
          <button
            className="flex w-full items-center gap-3 px-4 py-3 active:bg-black/[0.03] dark:active:bg-white/[0.04]"
            onClick={() => exportJSON({ transactions, accounts, categories, budget, settings })}
          >
            <RowIcon icon={<FileJson className="h-[17px] w-[17px] text-white" />} bg="#007AFF" />
            <span className="flex-1 text-left text-[16px] text-ios-label dark:text-white">
              导出备份（JSON）
            </span>
            <Download className="h-4 w-4 text-ios-tertiary" />
          </button>
          <RowDivider />
          <button
            className="flex w-full items-center gap-3 px-4 py-3 active:bg-black/[0.03] dark:active:bg-white/[0.04]"
            onClick={() => exportCSV(transactions, categories, accounts)}
          >
            <RowIcon
              icon={<FileSpreadsheet className="h-[17px] w-[17px] text-white" />}
              bg="#34C759"
            />
            <span className="flex-1 text-left text-[16px] text-ios-label dark:text-white">
              导出明细（CSV）
            </span>
            <Download className="h-4 w-4 text-ios-tertiary" />
          </button>
          <RowDivider />
          <button
            className="flex w-full items-center gap-3 px-4 py-3 active:bg-black/[0.03] dark:active:bg-white/[0.04]"
            onClick={() => fileRef.current?.click()}
          >
            <RowIcon icon={<Upload className="h-[17px] w-[17px] text-white" />} bg="#32ADE6" />
            <span className="flex-1 text-left text-[16px] text-ios-label dark:text-white">
              导入备份
            </span>
            <ChevronRight className="h-4 w-4 text-ios-tertiary" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImport(f);
              e.target.value = ''; // 允许重复选择同一文件
            }}
          />
        </Section>

        {/* 危险操作：与导出/导入分开，避免误触 */}
        <Section title="危险操作">
          <button
            className="flex w-full items-center gap-3 px-4 py-3.5 active:bg-ios-red/[0.04] dark:active:bg-ios-red/[0.08]"
            onClick={() => setClearConfirm(true)}
          >
            <RowIcon icon={<Trash2 className="h-[17px] w-[17px] text-white" />} bg="#FF3B30" />
            <span className="min-w-0 flex-1 text-left">
              <span className="block text-[16px] text-ios-red">清空全部数据</span>
              <span className="mt-0.5 block text-[11px] leading-4 text-ios-secondary">
                恢复初始状态，操作前建议先导出备份
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-ios-tertiary" />
          </button>
        </Section>

        {/* 关于 */}
        <Section title="关于">
          <button
            className="flex w-full items-center gap-3 px-4 py-3 active:bg-black/[0.03] dark:active:bg-white/[0.04]"
            onClick={() => navigate('/about')}
          >
            <RowIcon icon={<Info className="h-[17px] w-[17px] text-white" />} bg="#8E8E93" />
            <span className="flex-1 text-left text-[16px] text-ios-label dark:text-white">
              关于轻记账
            </span>
            <span className="text-[13px] text-ios-secondary">v{APP_VERSION}</span>
            <ChevronRight className="h-4 w-4 text-ios-tertiary" />
          </button>
        </Section>

        <p className="pb-2 text-center text-[11px] leading-4 text-ios-secondary">
          数据仅保存在本机浏览器，建议定期导出备份
        </p>
      </div>

      {/* 货币选择 */}
      {currencyOpen && (
        <Sheet open={currencyOpen} onClose={() => setCurrencyOpen(false)}>
          <div className="pb-safe">
            <h3 className="pb-2 text-center text-[17px] font-semibold text-ios-label dark:text-white">
              货币单位
            </h3>
            <div className="px-3 pb-4">
              {CURRENCIES.map((c) => (
                <button
                  key={c.code}
                  className="flex w-full items-center gap-3 rounded-btn px-2 py-3 text-left active:bg-black/5 dark:active:bg-white/10"
                  onClick={() => {
                    useStore.getState().updateSettings({ currency: c.symbol });
                    setCurrencyOpen(false);
                  }}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ios-bg text-[16px] font-semibold text-ios-label dark:bg-ios-darkcard2 dark:text-white">
                    {c.symbol}
                  </span>
                  <span className="flex-1 text-[16px] text-ios-label dark:text-white">
                    {c.label}
                  </span>
                  {settings.currency === c.symbol && (
                    <span className="h-2.5 w-2.5 rounded-full bg-ios-blue" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </Sheet>
      )}

      {/* 导入覆盖确认 */}
      <ConfirmDialog
        open={pendingBackup !== null}
        title="导入并覆盖当前数据？"
        message={
          pendingBackup
            ? `「${pendingBackup.fileName}」包含 ${pendingBackup.backup.transactions.length} 笔交易、${pendingBackup.backup.accounts.length} 个账户。导入后将覆盖现有的 ${transactions.length} 笔交易，且无法撤销。`
            : ''
        }
        confirmText="覆盖导入"
        destructive
        onConfirm={() => {
          if (!pendingBackup) return;
          useStore.getState().importData(pendingBackup.backup);
          showToast(`导入成功，共 ${pendingBackup.backup.transactions.length} 笔交易`);
        }}
        onClose={() => setPendingBackup(null)}
      />

      <ConfirmDialog
        open={clearConfirm}
        title="清空全部数据？"
        message="所有交易、垫付、账户、预算与设置都将恢复初始状态，且无法撤销。建议先导出备份。"
        confirmText="清空"
        destructive
        onConfirm={() => {
          useStore.getState().resetAll();
          showToast('已恢复初始状态');
        }}
        onClose={() => setClearConfirm(false)}
      />
    </Page>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <p className="mb-1.5 px-4 text-[12px] font-medium tracking-wide text-ios-secondary">
        {title}
      </p>
      <div className="overflow-hidden rounded-card bg-white shadow-card dark:bg-ios-darkcard">
        {children}
      </div>
    </section>
  );
}

function StatCell({ value, label }: { value: number; label: string }) {
  return (
    <div className="px-2 text-center">
      <p className="text-[18px] font-bold leading-tight tracking-tight tabular-nums text-ios-label dark:text-white">
        {value}
      </p>
      <p className="mt-0.5 text-[11px] text-ios-secondary">{label}</p>
    </div>
  );
}

function RowIcon({ icon, bg }: { icon: ReactNode; bg: string }) {
  return (
    <span
      className="flex h-[29px] w-[29px] shrink-0 items-center justify-center rounded-[8px]"
      style={{ backgroundColor: bg }}
    >
      {icon}
    </span>
  );
}

function RowDivider({ full = false }: { full?: boolean }) {
  return (
    <div
      className={`${full ? '' : 'ml-[57px]'} border-t-[0.5px] border-ios-separator dark:border-white/[0.12]`}
    />
  );
}