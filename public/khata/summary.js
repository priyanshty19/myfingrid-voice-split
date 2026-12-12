import { money } from '../domain.js';
import { openAmounts, sideOf, isDebt } from './khata-domain.js';
import { addDays, dueState } from './due-dates.js';

// Numbers for the Khata home and Aaj Ka Hisaab (plan section 7.2). Every figure comes from saved entries; no AI.
const total = list => list.reduce((sum, e) => sum + e.amount, 0);
const tally = list => ({ amount: total(list), count: list.length });
function byMethod(list) {
  const out = {};
  for (const e of list) out[e.method ?? 'other'] = (out[e.method ?? 'other'] ?? 0) + e.amount;
  return out;
}

export function khataTotals(state) {
  let receivable = 0, payable = 0;
  for (const party of state.parties) {
    if (party.balance > 0) receivable += party.balance;
    else payable -= party.balance;
  }
  return { receivable, payable };
}

// The days a spoken period covers, ending on `day`: today, yesterday, this week (from Monday) or this month.
export function periodRange(period, day) {
  if (period === 'yesterday' || period === 'day_before_yesterday') {
    const date = addDays(day, period === 'yesterday' ? -1 : -2);
    return { from: date, to: date };
  }
  if (period === 'last_week') {
    const lastSunday = addDays(periodRange('this_week', day).from, -1);
    return { from: addDays(lastSunday, -6), to: lastSunday };
  }
  if (period === 'last_month') {
    const lastDay = addDays(`${day.slice(0, 8)}01`, -1);
    return { from: `${lastDay.slice(0, 8)}01`, to: lastDay };
  }
  if (period === 'this_week') { const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; return { from: addDays(day, -weekday), to: day }; }
  if (period === 'this_month') return { from: `${day.slice(0, 8)}01`, to: day };
  return { from: day, to: day };
}

// Activity is limited to the requested window. Balances and due counts describe the current ledger.
export function khataSummary(state, day, { period = 'today' } = {}) {
  const { from, to } = periodRange(period, day);
  const live = state.entries.filter(e => e.status !== 'void' && e.type !== 'reversal');
  const inRange = date => date >= from && date <= to;
  const on = type => live.filter(e => e.type === type && inRange(e.occurredOn));
  const sales = on('credit_sale'), received = on('payment_received'), paid = on('payment_made'), expenses = on('expense');
  const byId = new Map(state.entries.map(e => [e.id, e]));
  // Settled: money dated in the period (payments and discounts) applied to customers’ udhaar, and the udhaar entries it finished.
  const settledAmount = state.allocations.reduce((sum, a) => {
    const source = byId.get(a.paymentId);
    return inRange(source.occurredOn) && sideOf(source) === 'receivable' ? sum + a.amount : sum;
  }, 0);
  const settledCount = state.entries.filter(e => e.type === 'credit_sale' && e.status === 'settled' && e.settledOn && inRange(e.settledOn)).length;
  const open = openAmounts(state), week = addDays(day, 7);
  const due = (type, test) => {
    const list = state.entries.filter(e => e.type === type && e.dueOn && (open.get(e.id) ?? 0) > 0 && test(e.dueOn));
    return { amount: list.reduce((sum, e) => sum + open.get(e.id), 0), count: list.length };
  };
  const cash = list => total(list.filter(e => e.method === 'cash'));
  return {
    day, from, to, period,
    udhaarGiven: tally(sales),
    received: { ...tally(received), byMethod: byMethod(received) },
    settled: { amount: settledAmount, count: settledCount },
    expenses: tally(expenses),
    paidToSuppliers: { ...tally(paid), byMethod: byMethod(paid) },
    net: total(received) - total(paid) - total(expenses),
    cashInHand: cash(received) - cash(paid) - cash(expenses),
    ...khataTotals(state),
    overdue: due('credit_sale', date => date < day),
    dueNext7: due('credit_sale', date => date >= day && date <= week),
    overduePayable: due('purchase_credit', date => date < day),
    payoutsPending: tally(state.payouts.filter(p => p.status === 'pending_approval')),
  };
}

const METHOD_WORDS = { cash: 'cash', upi: 'UPI', bank: 'bank', cheque: 'cheque', card: 'card', other: 'other' };
const HINDI_METHODS = { cash: 'कैश', upi: 'UPI', bank: 'बैंक', cheque: 'चेक', card: 'कार्ड', other: 'अन्य' };
const WHEN = { today: ['आज', 'Today'], yesterday: ['कल', 'Yesterday'], this_week: ['इस हफ़्ते', 'This week'], this_month: ['इस महीने', 'This month'], day_before_yesterday: ['परसों', 'Day before yesterday'], last_week: ['पिछले हफ़्ते', 'Last week'], last_month: ['पिछले महीने', 'Last month'] };
// A fixed template filled only from the summary numbers; no AI writes this sentence. Hindi is written in Devanagari.
export function summarySentence(summary, language = 'hi') {
  const english = language === 'en', [hi, en] = WHEN[summary.period] ?? WHEN.today;
  const methods = Object.keys(summary.received.byMethod).map(m => (english ? METHOD_WORDS : HINDI_METHODS)[m] ?? m).join(', ');
  const via = methods ? ` (${methods})` : '';
  const overdue = summary.overdue.count;
  if (english) return `${en}: ${money(summary.udhaarGiven.amount)} given on credit, ${money(summary.received.amount)} received${via}. ${money(summary.settled.amount)} settled.`
    + `${summary.expenses.amount ? ` Expenses ${money(summary.expenses.amount)}.` : ''} ${summary.period === 'today' ? 'Total to collect' : 'Currently to collect'} ${money(summary.receivable)}; ${overdue} ${overdue === 1 ? 'payment' : 'payments'} overdue.`;
  return `${hi} ${money(summary.udhaarGiven.amount)} उधार दिया, ${money(summary.received.amount)} वापस आए${via}। ${money(summary.settled.amount)} सेटल हुआ।`
    + `${summary.expenses.amount ? ` खर्चा ${money(summary.expenses.amount)}।` : ''} ${summary.period === 'today' ? 'कुल बाकी' : 'अभी कुल बाकी'} ${money(summary.receivable)}; ${overdue} पेमेंट ओवरड्यू।`;
}

// Khata home list: overdue first (oldest due date first), then due within a week, then the largest balances.
export function partyRows(state, day) {
  const open = openAmounts(state);
  const rows = state.parties.map(party => {
    const unpaid = state.entries.filter(e => e.partyId === party.id && isDebt(e) && (open.get(e.id) ?? 0) > 0);
    const dated = unpaid.filter(e => e.dueOn).sort((a, b) => a.dueOn.localeCompare(b.dueOn));
    const nextDue = dated[0] ? { dueOn: dated[0].dueOn, amount: open.get(dated[0].id), ...dueState(dated[0].dueOn, day) } : null;
    const overdue = dated.filter(e => e.dueOn < day).reduce((sum, e) => sum + open.get(e.id), 0);
    const rank = overdue > 0 ? 0 : nextDue && nextDue.days <= 7 ? 1 : party.balance !== 0 ? 2 : 3;
    return {
      id: party.id, displayName: party.displayName, kind: party.kind, balance: party.balance,
      direction: party.balance > 0 ? 'lena' : party.balance < 0 ? 'dena' : 'clear',
      openCount: unpaid.length, nextDue, overdue, rank,
    };
  });
  return rows.sort((a, b) => a.rank - b.rank
    || (a.rank < 2 ? a.nextDue.dueOn.localeCompare(b.nextDue.dueOn) : 0)
    || Math.abs(b.balance) - Math.abs(a.balance)
    || a.displayName.localeCompare(b.displayName, 'en-IN'));
}

// One party’s timeline, newest first, with the running balance after each entry and what is still open.
export function partyLedger(state, partyId) {
  const open = openAmounts(state);
  return state.entries.filter(e => e.partyId === partyId).map(e => ({ ...e, open: open.get(e.id) ?? 0 })).reverse();
}

// Reminders for today (plan section 5.8): customers whose open udhaar is due in 2 days, due today, or 1 or 7 days
// overdue, one row each (the earliest such udhaar). The merchant sends the reminder from the Collect screen.
// shortcut: worked out in the browser when the Khata opens, from the saved due dates, instead of a 09:00 IST server job
// that writes next_reminder_on into every khata; add the job when reminders must reach a merchant who hasn't opened it.
const MILESTONES = { 2: 'Due in 2 days', 0: 'Due today', [-1]: 'Overdue · 1 day', [-7]: 'Overdue · 7 days' };
export function remindersDue(state, day) {
  const open = openAmounts(state);
  return state.parties.filter(p => p.kind !== 'vendor').flatMap(party => {
    const hit = state.entries.filter(e => e.partyId === party.id && e.type === 'credit_sale' && e.dueOn && (open.get(e.id) ?? 0) > 0)
      .map(e => ({ entry: e, days: dueState(e.dueOn, day).days })).filter(x => x.days in MILESTONES)
      .sort((a, b) => a.entry.dueOn.localeCompare(b.entry.dueOn))[0];
    return hit ? [{ partyId: party.id, displayName: party.displayName, dueOn: hit.entry.dueOn, amount: open.get(hit.entry.id), label: MILESTONES[hit.days] }] : [];
  });
}
