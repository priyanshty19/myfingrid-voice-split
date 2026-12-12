import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sharedFinanceIntent} from '../public/shared-finance-intent.js';
for(const [kind,commands] of Object.entries({
  expense:['I paid 850 for Uber, Piyush owes 500 and Shivam owes the rest.','Split 850 for Uber, I paid, Piyush owes 500 and Shivam owes the rest.','I paid five hundred for dinner','I paid 300 and Shivam did not eat.'],
  ledger:['How much do I owe Piyush?','Who owes me?','Show balances','I owe Piyush 500 rupees'],
  'ambiguous-payment':['I paid Piyush 500','I paid @member_23 five hundred','I paid 500 rupees to Priya'],
  info:['What is a split?','I did not pay Piyush 500','I have not paid 900 for dinner','If I paid 500 for dinner, what happens?','Change the second expense to 600'],
  settle:['I repaid Piyush 500','Settle with @member_23']
})){
  for(const words of commands)test('Home intent · '+words,()=>assert.equal(sharedFinanceIntent(words),kind));
}
