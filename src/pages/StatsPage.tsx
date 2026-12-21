import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { startOfMonth, subMonths, addMonths, format } from 'date-fns';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChartPie,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Page } from '../components/layout/Page';
import { EmptyState } from '../components/ui/EmptyState';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { useStore } from '../store/useStore';
import { useIsDark } from '../hooks/useIsDark';
import { formatMoney, formatCompact } from '../utils/format';
import { categoryTotals, monthStats, monthsTrend } from '../utils/tx';
import { CategoryIcon } from '../constants/icons';
import type { CategoryTotal } from '../utils/tx';

/** 统计页：月度趋势、分类占比、分类排行、月度对比 */
export function StatsPage() {
  const navigate = useNavigate();
  const transactions = useStore((s) => s.transactions);
  const categories = useStore((s) => s.categories);
  const currency = useStore((s) => s.settings.currency);
  const isDark = useIsDark();

  // 触屏 / 移动端关闭 Recharts 的逐帧路径补间，直接渲染最终图形，避免进入统计页时掉帧
  const [chartMotion, setChartMotion] = useState(
    () =>
      typeof window === 'undefined' ||
      !window.matchMedia('(hover: none), (pointer: coarse), (prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(hover: none), (pointer: coarse), (prefers-reduced-motion: reduce)');
    const sync = () => setChartMotion(!mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [trendRange, setTrendRange] = useState<'6' | '12'>('6');
  const [catType, setCatType] = useState<'expense' | 'income'>('expense');

  const cur = useMemo(() => monthStats(transactions, month), [transactions, month]);
  const prev = useMemo(() => monthStats(transactions, subMonths(month, 1)), [transactions, month]);
  const trend = useMemo(
    () => monthsTrend(transactions, month, Number(trendRange)),
    [transactions, month, trendRange],
  );
  const catTotals = useMemo(
    () => categoryTotals(transactions, month, catType),
    [transactions, month, catType],
  );
  const prevTotals = useMemo(
    () => categoryTotals(transactions, subMonths(month, 1), catType),
    [transactions, month, catType],
  );

  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? '未知分类';
  const catColor = (id: string) => categories.find((c) => c.id === id)?.color ?? '#8E8E93';
  const catIcon = (id: string) => categories.find((c) => c.id === id)?.icon ?? 'other';

  const pieData: Array<{ name: string; value: number; id: string }> = catTotals.map((t) => ({
    id: t.categoryId,
    name: catName(t.categoryId),
    value: t.total,
  }));

  const catTotal = catType === 'expense' ? cur.expense : cur.income;
  const isCurrentMonth = month.getTime() === startOfMonth(new Date()).getTime();

  const tickColor = '#8E8E93';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(60,60,67,0.08)';
  const labelColor = isDark ? '#FFFFFF' : '#000000';
  const cardBg = isDark ? 'rgba(44,44,46,0.96)' : 'rgba(255,255,255,0.96)';

  return (
    <Page title="统计" large back>
      <div className="space-y-3.5 px-4">
        {/* 月份切换 */}
        <div className="flex items-center justify-between rounded-card bg-white px-2 py-1 shadow-card dark:bg-ios-darkcard">
          <button
            className="flex h-10 w-10 items-center justify-center rounded-full text-ios-blue active:scale-95 active:opacity-50"
            onClick={() => setMonth((m) => subMonths(m, 1))}
            aria-label="上一月"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2.2} />
          </button>
          <button
            className="flex flex-col items-center"
            onClick={() => setMonth(startOfMonth(new Date()))}
            aria-label="回到本月"
          >
            <span className="text-[16px] font-semibold tracking-[-0.01em] text-ios-label dark:text-white">
              {format(month, 'yyyy年M月')}
            </span>
            {!isCurrentMonth && <span className="text-[10px] text-ios-blue">点按回到本月</span>}
            {isCurrentMonth && <span className="text-[10px] opacity-0">本月</span>}
          </button>
          <button
            className="flex h-10 w-10 items-center justify-center rounded-full text-ios-blue active:scale-95 active:opacity-50 disabled:opacity-25"
            onClick={() => setMonth((m) => addMonths(m, 1))}
            disabled={isCurrentMonth}
            aria-label="下一月"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2.2} />
          </button>
        </div>

        {/* 本月收支概览 */}
        <div className="grid grid-cols-3 gap-2">
          <MiniStat label="收入" value={formatMoney(cur.income, currency)} color="#34C759" />
          <MiniStat label="支出" value={formatMoney(cur.expense, currency)} color="#FF3B30" />
          <MiniStat
            label="结余"
            value={formatMoney(cur.balance, currency)}
            color={cur.balance < 0 ? '#FF3B30' : '#007AFF'}
          />
        </div>

        {/* 收支趋势 */}
        <div className="rounded-card bg-white p-4 shadow-card dark:bg-ios-darkcard">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-[16px] font-semibold text-ios-label dark:text-white">收支趋势</h3>
              <p className="mt-0.5 text-[11px] text-ios-secondary">近 {trendRange} 个月</p>
            </div>
            <SegmentedControl<'6' | '12'>
              options={[
                { value: '6', label: '6 月' },
                { value: '12', label: '12 月' },
              ]}
              value={trendRange}
              onChange={setTrendRange}
              className="w-[124px]"
            />
          </div>

          <div className="mt-2 flex justify-center gap-4 text-[11px] text-ios-secondary">
            <span className="flex items-center gap-1">
              <i className="h-2 w-2 rounded-full bg-ios-green" /> 收入
            </span>
            <span className="flex items-center gap-1">
              <i className="h-2 w-2 rounded-full bg-ios-red" /> 支出
            </span>
          </div>

          <div className="mt-1 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="gIncome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34C759" stopOpacity={0.26} />
                    <stop offset="100%" stopColor="#34C759" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="gExpense" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF3B30" stopOpacity={0.24} />
                    <stop offset="100%" stopColor="#FF3B30" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: tickColor, fontSize: 10 }}
                  interval={trendRange === '12' ? 1 : 0}
                  padding={{ left: 4, right: 10 }}
                  dy={6}
                />
                <YAxis
                  width={40}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: tickColor, fontSize: 10 }}
                  tickFormatter={(v: number) => formatCompact(v)}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: 'none',
                    background: cardBg,
                    color: labelColor,
                    fontSize: 12,
                    padding: '8px 12px',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.16)',
                  }}
                  cursor={{ stroke: gridColor }}
                  formatter={(value) => formatMoney(Number(value), currency)}
                />
                <Area
                  type="monotone"
                  dataKey="income"
                  name="收入"
                  stroke="#34C759"
                  strokeWidth={2.2}
                  fill="url(#gIncome)"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }}
                  isAnimationActive={chartMotion}
                  animationDuration={500}
                  animationEasing="ease-out"
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="支出"
                  stroke="#FF3B30"
                  strokeWidth={2.2}
                  fill="url(#gExpense)"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }}
                  isAnimationActive={chartMotion}
                  animationDuration={500}
                  animationEasing="ease-out"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 分类占比 + 排行 */}
        <div className="rounded-card bg-white p-4 shadow-card dark:bg-ios-darkcard">
          <div className="flex items-center justify-between">
            <h3 className="text-[16px] font-semibold text-ios-label dark:text-white">分类占比</h3>
            <SegmentedControl<'expense' | 'income'>
              options={[
                { value: 'expense', label: '支出' },
                { value: 'income', label: '收入' },
              ]}
              value={catType}
              onChange={setCatType}
              className="w-[124px]"
            />
          </div>

          {catTotals.length === 0 ? (
            <EmptyState
              icon={ChartPie}
              title={`${format(month, 'M')} 月暂无${catType === 'expense' ? '支出' : '收入'}`}
              subtitle="记几笔账后就能看到分类统计"
            />
          ) : (
            <>
              <div className="relative mx-auto mt-1 h-[192px] w-[192px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius="66%"
                      outerRadius="94%"
                      paddingAngle={2}
                      strokeWidth={0}
                      isAnimationActive={chartMotion}
                      animationDuration={500}
                      animationEasing="ease-out"
                    >
                      {pieData.map((d) => (
                        <Cell key={d.id} fill={catColor(d.id)} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: 12,
                        border: 'none',
                        background: cardBg,
                        color: labelColor,
                        fontSize: 12,
                        padding: '8px 12px',
                      }}
                      formatter={(value) => formatMoney(Number(value), currency)}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[11px] text-ios-secondary">
                    {catType === 'expense' ? '总支出' : '总收入'}
                  </span>
                  <span className="mt-0.5 text-[20px] font-bold tracking-tight tabular-nums text-ios-label dark:text-white">
                    {formatMoney(catTotal, currency)}
                  </span>
                </div>
              </div>

              {/* 排行列表：点按查看该分类明细 */}
              <div className="mt-2 space-y-1">
                {catTotals.map((t: CategoryTotal, i) => {
                  const pct = catTotal > 0 ? t.total / catTotal : 0;
                  return (
                    <button
                      key={t.categoryId}
                      className="flex w-full items-center gap-3 rounded-btn py-2 text-left transition active:bg-black/[0.03] dark:active:bg-white/[0.05]"
                      onClick={() =>
                        navigate(
                          `/transactions?month=${format(month, 'yyyy-MM')}&category=${t.categoryId}`,
                        )
                      }
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: catColor(t.categoryId) }}
                      >
                        <CategoryIcon
                          name={catIcon(t.categoryId)}
                          className="h-4 w-4 text-white"
                          strokeWidth={2.2}
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between">
                          <span className="truncate text-[14px] font-medium text-ios-label dark:text-white">
                            <span className="mr-1 text-[11px] text-ios-tertiary">{i + 1}.</span>
                            {catName(t.categoryId)}
                          </span>
                          <span className="ml-2 shrink-0 text-[14px] font-semibold tabular-nums text-ios-label dark:text-white">
                            {formatMoney(t.total, currency)}
                            <span className="ml-1.5 text-[11px] font-normal text-ios-secondary">
                              {Math.round(pct * 100)}%
                            </span>
                          </span>
                        </span>
                        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.1]">
                          <span
                            className="block h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct * 100}%`, backgroundColor: catColor(t.categoryId) }}
                          />
                        </span>
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ios-tertiary" />
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* 与上月对比 */}
        <div className="rounded-card bg-white p-4 shadow-card dark:bg-ios-darkcard">
          <div className="flex items-baseline justify-between">
            <h3 className="text-[16px] font-semibold text-ios-label dark:text-white">月度对比</h3>
            <span className="text-[11px] text-ios-secondary">vs 上月</span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <CompareCell
              label="收入变化"
              cur={cur.income}
              prev={prev.income}
              currency={currency}
              goodWhenUp
            />
            <CompareCell
              label="支出变化"
              cur={cur.expense}
              prev={prev.expense}
              currency={currency}
              goodWhenUp={false}
            />
          </div>
          {/* 分类级对比 */}
          {catTotals.length > 0 && (
            <div className="mt-3 space-y-2 border-t-[0.5px] border-ios-separator pt-3 dark:border-white/10">
              {catTotals.slice(0, 5).map((t) => {
                const p = prevTotals.find((x) => x.categoryId === t.categoryId)?.total ?? 0;
                const diff = t.total - p;
                const up = diff > 0;
                return (
                  <div key={t.categoryId} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[13px] text-ios-label dark:text-white">
                      <i
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: catColor(t.categoryId) }}
                      />
                      {catName(t.categoryId)}
                    </span>
                    <span className="flex items-center gap-1 text-[12px] tabular-nums">
                      <span className="text-ios-secondary">{formatMoney(t.total, currency)}</span>
                      {diff !== 0 && (
                        <span
                          className={`flex items-center text-[11px] font-medium ${
                            up ? 'text-ios-red' : 'text-ios-green'
                          }`}
                        >
                          {up ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : (
                            <ArrowDownRight className="h-3 w-3" />
                          )}
                          {formatMoney(Math.abs(diff), currency)}
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <p className="px-1 text-center text-[11px] leading-relaxed text-ios-tertiary">
          公司垫付金额（含已报销到账）不计入收入、支出与预算
        </p>
      </div>
    </Page>
  );
}

function MiniStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-card bg-white p-3 shadow-card dark:bg-ios-darkcard">
      <p className="flex items-center gap-1 text-[10px] text-ios-secondary">
        <i className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
        {label}
      </p>
      <p
        className="mt-1 truncate text-[14px] font-bold tracking-tight tabular-nums"
        style={{ color }}
      >
        {value}
      </p>
    </div>
  );
}

function CompareCell({
  label,
  cur,
  prev,
  currency,
  goodWhenUp,
}: {
  label: string;
  cur: number;
  prev: number;
  currency: string;
  goodWhenUp: boolean;
}) {
  const diff = cur - prev;
  const up = diff > 0;
  const good = goodWhenUp ? up : !up && diff !== 0;
  return (
    <div className="rounded-[14px] bg-ios-bg p-3 dark:bg-ios-darkcard2">
      <p className="text-[11px] text-ios-secondary">{label}</p>
      <p className="mt-0.5 text-[18px] font-bold tracking-tight tabular-nums text-ios-label dark:text-white">
        {formatMoney(cur, currency)}
      </p>
      <p
        className={`mt-0.5 flex items-center gap-0.5 text-[11px] font-medium ${
          diff === 0 ? 'text-ios-secondary' : good ? 'text-ios-green' : 'text-ios-red'
        }`}
      >
        {diff === 0 ? (
          '与上月持平'
        ) : (
          <>
            {up ? (
              <ArrowUpRight className="h-3 w-3" />
            ) : (
              <ArrowDownRight className="h-3 w-3" />
            )}
            {up ? '增' : '减'}
            {formatMoney(Math.abs(diff), currency)}
          </>
        )}
      </p>
    </div>
  );
}

export default StatsPage;
