export const demoData = {
  balance: 2_480_000, income: 1_200_000, expenses: 486_500, reserved: 650_000, todaySpent: 18_500, todayRemaining: 24_300,
  week: [{ day: "Mon", amount: 42000 }, { day: "Tue", amount: 27000 }, { day: "Wed", amount: 51500 }, { day: "Thu", amount: 22000 }, { day: "Fri", amount: 67000 }, { day: "Sat", amount: 39500 }, { day: "Sun", amount: 18500 }],
  budgets: [{ name: "Food & Drinks", spent: 162000, limit: 200000, color: "#7567F8" }, { name: "Transportation", spent: 88000, limit: 120000, color: "#4F7CE5" }, { name: "Shopping", spent: 95000, limit: 100000, color: "#D79543" }],
  transactions: [{ name: "Lunch at Feel", meta: "Food & Drinks · KBZPay", date: "Today, 12:32 PM", amount: -8500, icon: "🍜" }, { name: "Taxi", meta: "Transportation · Cash", date: "Today, 9:15 AM", amount: -10000, icon: "🚕" }, { name: "Freelance payment", meta: "Freelance · Bank", date: "Yesterday", amount: 350000, icon: "💻" }],
} as const;
export const formatMMK = (amount: number) => `${new Intl.NumberFormat("en-US").format(amount)} MMK`;
