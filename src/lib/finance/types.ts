export type Kind = "income" | "expense" | "transfer" | "refund" | "adjustment";
export interface Wallet { id: string; name: string; type: string; currency: "MMK"; opening_balance: string; include_in_total: boolean; archived: boolean; color: string; version: number }
export interface Entry { id: string; wallet_id: string; destination_wallet_id: string | null; category_id: string | null; refund_of: string | null; kind: Kind; amount: string; description: string; notes: string; occurred_on: string; version: number }
export interface Category { id: string; name: string; type: "income" | "expense"; is_default?:boolean }
export interface Snapshot { wallets: Wallet[]; transactions: Entry[]; categories: Category[] }
export interface Protection { funding_id: string; wallet_id: string; amount: string }
