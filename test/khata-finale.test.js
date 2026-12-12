import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KhataFlow } from '../public/khata/khata-flow.js';
import { seedKhata } from '../public/khata/khata-seed.js';
import { commitKhata } from '../public/khata/khata-domain.js';
import { createPaymentRequest, matchEvent, requestStatus } from '../public/khata/reconcile.js';
import { simulateEvent, parseEvent } from '../public/khata/mock-rail.js';
import { khataSummary } from '../public/khata/summary.js';
import { createAIRunner } from '../public/ai-runner.js';
import { interpretWithGroq } from '../lib/groq.js';

const at = new Date('2026-12-08T18:30:01Z'); // Dec 9 in India
function setup() {
  const store = { state: seedKhata(at) };
  return { store, flow: new KhataFlow({ store, now: () => at, language: 'en' }) };
}

const nonEntries = [
  'Ramesh ne 2000 nahi diye.', 'Ramesh ne 2000 diye kya?', 'We never received 2000 from Ramesh.',
  'रमेश ने दो हजार रुपये नहीं दिए।', 'रमेश ने पैसे दिए क्या', 'If Ramesh paid 2000, what happens?',
  "What if we received 2000 from Ramesh?", 'Did Ramesh pay 2000', 'Suppose Ramesh paid 2000',
  'Agar Ramesh ne 2000 diye toh', 'Ramesh se 2000 nahi aaye', "We haven't received 2000 from Ramesh",
  'Ramesh ko 2000 ka link mat bhejo', 'Should I pay 500 to ABC', 'Never queue a 300 payout',
  'शायद रमेश ने दो हज़ार दिए', 'We might have paid 500',
];
for (const words of nonEntries) {
  test('Business refuses a non-assertion without AI or a financial write: ' + words, async () => {
    const { store, flow } = setup(), before = structuredClone(store.state);
    const runner = createAIRunner({ client: { interpret: () => assert.fail('AI called') }, currentFlow: () => flow,
      onAction() {}, onNotice() {}, onBusy() {} });
    const ticket = flow.ticket();
    await runner.run(flow, words, ticket, { fallback: () => assert.deepEqual(flow.receiveSpeech(words, null, ticket), { refused: 'non-entry' }) });
    assert.equal(flow.canConfirm, false);
    assert.deepEqual(flow.confirm(true), {});
    assert.deepEqual(store.state, before);
    const denied = await interpretWithGroq({ mode: 'khata', today: '2026-12-09', transcript: words }, { fetcher: () => assert.fail('outbound request') });
    assert.equal(denied.kind, 'unknown');
  });
}

test('negated correction clears an earlier confirmable receipt and a stale model result cannot revive it', () => {
  const { flow } = setup();
  assert.equal(flow.submit('Ramesh ne 2000 diye').preview, true);
  const ticket = flow.ticket();
  assert.deepEqual(flow.submit('Actually Ramesh never paid 2000'), { refused: 'non-entry' });
  assert.deepEqual(flow.confirm(), {});
  const positive = { entries: [{ intent: 'payment_received', partyText: 'Ramesh', amount: 200000 }] };
  assert.deepEqual(flow.receiveInterpretation(positive, 'Ramesh ne 2000 diye', ticket), {});
  assert.deepEqual(flow.receiveInterpretation(positive, 'Ramesh ne 2000 nahi diye', flow.ticket()), { refused: 'non-entry' });
  assert.deepEqual(flow.confirm(true), {});
});

test('explicit collections carry their exact amount from voice through a simulated payment', () => {
  const { store, flow } = setup();
  const party = 'sharma-traders', day = flow.today, before = store.state.parties.find(p => p.id === party).balance;
  assert.equal(before, 3_200_000);
  const options = { now: at, newId: () => crypto.randomUUID() };
  const full = createPaymentRequest(store.state, party, options);
  store.state = commitKhata(store.state, full.save);
  for (const [words, amount] of [
    ['Sharma ko 1000 ka payment link bhejo.', 100_000], ['Send Sharma a payment link for one thousand', 100_000],
    ['Send a payment link to Sharma for 1000', 100_000], ['Send a link to Sharma for fifty', 5000], ['Sharma ko pachaas ka payment link bhejo', 5_000],
    ['शर्मा को पाँच सौ का पेमेंट लिंक भेजो', 50_000],
  ]) assert.deepEqual(flow.submit(words), { collect: party, remind: false, amount }, words);
  const { amount } = flow.submit('Sharma ko 1000 ka payment link bhejo');
  const partial = createPaymentRequest(store.state, party, { ...options, amount });
  assert.notEqual(partial.paymentRequest.referenceId, full.paymentRequest.referenceId);
  assert.equal(partial.paymentRequest.amount, 100_000);
  store.state = commitKhata(store.state, partial.save);
  assert.equal(createPaymentRequest(store.state, party, { ...options, amount }).save, null);
  const event = parseEvent(JSON.stringify(simulateEvent({ preset: 'full', referenceId: partial.paymentRequest.referenceId, due: amount, now: at })));
  const result = matchEvent(store.state, event, { now: at });
  assert.equal(result.status, 'applied');
  store.state = commitKhata(store.state, result.save);
  assert.equal(requestStatus(store.state, partial.paymentRequest, day).due, 0);
  assert.equal(requestStatus(store.state, full.paymentRequest, day).due, 3_100_000);
  assert.equal(store.state.parties.find(p => p.id === party).balance, before - amount);
  assert.equal(matchEvent(store.state, event, { now: at }).save, null);
});

test('an ambiguous or invalid collection amount requires correction and cannot expand to the balance', () => {
  for (const words of [
    'Sharma ko 500 ya 1000 ka payment link bhejo', 'Sharma ko 0 ka payment link bhejo',
    'Send a payment link to Sharma for -1000', 'Send a link to Sharma for 20 dollars', 'Sharma ko 33000 ka payment link bhejo',
  ]) {
    const { flow } = setup();
    assert.deepEqual(flow.submit(words), { question: true }, words);
    assert.equal(flow.question.field, 'amount');
    assert.deepEqual(flow.confirm(true), {});
    assert.deepEqual(flow.submit('-100'), {});
    assert.equal(flow.question.field, 'amount');
    assert.deepEqual(flow.submit('750 rupees'), { collect: 'sharma-traders', remind: false, amount: 75000 });
  }
  const { store } = setup();
  for (const amount of [0, -3, 100.5, 3_200_001]) {
    assert.throws(() => createPaymentRequest(store.state, 'sharma-traders', { now: at, newId: () => 'fake', amount }), e => e.code === 'amount');
  }
});

test('voice summaries separate the reporting window from today’s dues across IST midnight', () => {
  const { store, flow } = setup();
  const yesterday = '2026-12-08';
  const created = '2026-12-08T18:29:59.000Z';
  store.state = commitKhata(store.state, { requestId: 'sale-before-midnight', entries: [{ id: 'late-sale', type: 'credit_sale',
    partyId: 'ramesh', amount: 12300, occurredOn: yesterday, createdAt: created, source: 'manual' }],
    expectedVersions: { ramesh: store.state.parties.find(p => p.id === 'ramesh').version } });
  for (const words of ['Kal ka hisaab', 'कल का हिसाब', 'Yesterday’s summary', "Yesterday's report"]) {
    assert.deepEqual(flow.submit(words), { summary: 'yesterday' }, words);
    assert.match(flow.message, /Yesterday: ₹123 given on credit, ₹0 received/);
    assert.match(flow.message, /Currently to collect ₹41,823/);
  }
  assert.deepEqual(flow.submit('Aaj kitna udhaar baaki hai?'), { summary: 'today' });
  assert.match(flow.message, /Today: ₹8,500 given on credit, ₹4,000 received/);
  const report = khataSummary(store.state, flow.today, { period: 'this_week' });
  assert.deepEqual([report.from, report.to, report.day], ['2026-12-07', '2026-12-09', '2026-12-09']);
  assert.equal(report.udhaarGiven.amount, 862300);
});

test('off-script doubts, promises and future receipts stay out of the ledger', () => {
  for (const words of [
    'Ramesh ne 2000 na diye', 'Ramesh ne do hazaar diye na?', 'We expect to receive 500 from Ramesh',
    'Ramesh will pay 500 tomorrow', 'Kal subah Ramesh se 300 milenge', 'It looks like we received 1000 from Ramesh',
    'We received 500 from Ramesh right', 'Perhaps Ramesh ne 700 diye',
  ]) {
    const { flow } = setup();
    assert.equal(flow.canInterpret(words), false, words);
    assert.deepEqual(flow.submit(words), { refused: 'non-entry' }, words);
    assert.deepEqual(flow.confirm(true), {});
  }
  const { flow } = setup();
  assert.equal(flow.submit('Kal Ramesh ne 500 diye').preview, true);
  assert.equal(flow.preview.amount, 50000);
  assert.equal(flow.preview.request.entries[0].occurredOn, '2026-12-08');
});

test('small spoken partials survive fillers, and fractions and custom collection dates are clarified', () => {
  const { flow, store } = setup();
  for (const [words, amount] of [
    ['Please collect 500 from Sharma', 50000], ['Send Sharma a payment link with only fifty', 5000], ['Sharma ko sirf pachaas ka payment link bana do', 5000],
    ['Send Sharma a payment link, just seventy five', 7500], ['Sharma ko QR bana do', null],
  ]) {
    const result = flow.submit(words);
    assert.equal(result.collect, 'sharma-traders', words);
    assert.equal(result.amount ?? null, amount, words);
  }
  for (const words of ['Sharma ko aadha balance ka payment link bhejo', 'Send a link to Sharma for 50 percent']) {
    assert.deepEqual(flow.submit(words), { question: true });
    assert.equal(flow.question.field, 'amount');
  }
  for (const words of ['Send Sharma a payment link for 900 on December 15', 'Sharma ko 100 ka payment link bhejo 15 din baad due']) {
    assert.deepEqual(flow.submit(words), {}, words);
    assert.match(flow.message, /expire after seven days/);
    assert.deepEqual(flow.confirm(true), {});
    assert.equal(store.state.paymentRequests.length, 0);
  }
});

test('IST week, month and day reports respect year rollover and refuse unsupported or conflicting windows', () => {
  const first = '2027-01-01', now = new Date('2026-12-31T18:30:00Z'), state = seedKhata(now);
  for (const [words, period, from, to] of [
    ['What was the summary the day before yesterday?', 'day_before_yesterday', '2026-12-30', '2026-12-30'],
    ['परसों का हिसाब', 'day_before_yesterday', '2026-12-30', '2026-12-30'],
    ['Summary for last week', 'last_week', '2026-12-21', '2026-12-27'],
    ['पिछले हफ़्ते का हिसाब', 'last_week', '2026-12-21', '2026-12-27'],
    ['Show last month summary', 'last_month', '2026-12-01', '2026-12-31'],
    ['पिछले महीने का हिसाब', 'last_month', '2026-12-01', '2026-12-31'],
  ]) {
    const flow = new KhataFlow({ store: { state }, now: () => now, language: 'en' });
    assert.equal(flow.today, first);
    assert.deepEqual(flow.submit(words), { summary: period }, words);
    const report = khataSummary(state, first, { period });
    assert.deepEqual([report.from, report.to], [from, to]);
    assert.match(flow.message, /Currently to collect/);
  }
  for (const words of ['Summary for yesterday and today', 'Show the summary for November 15', 'Show last quarter summary']) {
    const { flow } = setup();
    assert.deepEqual(flow.submit(words), {}, words);
    assert.match(flow.message, /Choose a report/);
    assert.deepEqual(flow.confirm(true), {});
  }
});
