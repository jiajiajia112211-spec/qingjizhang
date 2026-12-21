import { create } from 'zustand';
import type { TxType } from '../types';

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface ToastMsg {
  id: number;
  message: string;
  type?: 'success' | 'warn';
  action?: ToastAction;
}

export interface AddSheetState {
  open: boolean;
  /** 编辑模式时传入交易 id */
  editingId: string | null;
  /** 打开时预置的记账类型（如从账户页发起转账） */
  presetType: TxType | null;
  /** 打开时预选分类（首页快捷入口） */
  presetCategoryId: string | null;
  /** 打开时预置「公司垫付」开关（报销页 / 再记一笔） */
  presetAdvance: boolean | null;
}

interface UIState {
  addSheet: AddSheetState;
  toast: ToastMsg | null;
  openAdd: (opts?: {
    editingId?: string;
    presetType?: TxType;
    categoryId?: string;
    presetAdvance?: boolean;
  }) => void;
  closeAdd: () => void;
  showToast: (message: string, opts?: { type?: 'success' | 'warn'; action?: ToastAction }) => void;
  hideToast: () => void;
}

const CLOSED: AddSheetState = {
  open: false,
  editingId: null,
  presetType: null,
  presetCategoryId: null,
  presetAdvance: null,
};

/** 会话级 UI 状态（不持久化） */
export const useUIStore = create<UIState>()((set) => ({
  addSheet: CLOSED,
  toast: null,
  openAdd: (opts) =>
    set({
      addSheet: {
        open: true,
        editingId: opts?.editingId ?? null,
        presetType: opts?.presetType ?? null,
        presetCategoryId: opts?.categoryId ?? null,
        presetAdvance: opts?.presetAdvance ?? null,
      },
    }),
  closeAdd: () => set({ addSheet: CLOSED }),
  showToast: (message, opts) => set({ toast: { id: Date.now(), message, ...opts } }),
  hideToast: () => set({ toast: null }),
}));