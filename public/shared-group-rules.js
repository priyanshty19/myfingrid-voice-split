import {expenseCommand} from './shared-expense-rules.js';
import { normalizeHandle, handleProblem } from './profile-rules.js';
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
export function sharedGroupName(value) {
  if (typeof value !== 'string') throw Error('Enter a group name.');
  const name=value.trim().replace(/\s+/gu,' ');
  if(!name||[...name].length>60||/[\p{Cc}\p{Cf}<>]/u.test(name))throw Error('Use a group name of 1–60 characters.');
  return name;
}
export function exactHandle(value) {
  if(typeof value!=='string')throw Error('Enter an exact @username.');
  const handle=normalizeHandle(value),problem=handleProblem(handle);
  if(problem)throw Error(problem);
  return handle;
}
const keys=value=>value&&typeof value==='object'&&!Array.isArray(value)?Object.keys(value).sort().join(','):'';
const id=value=>typeof value==='string'&&UUID.test(value);
const version=value=>Number.isSafeInteger(value)&&value>0;
// Shared by the browser and endpoint; the server still validates every supplied field.
export function sharedRequest(body) {
  if (['ledger','saveExpenses'].includes(body?.action)) return expenseCommand(body);
  const fields=keys(body);
  if(fields==='action'&&body.action==='list')return body;
  if(fields==='action,handle'&&body.action==='lookup')return {action:'lookup',handle:exactHandle(body.handle)};
  const payments={shareQr:'action,enabled,groupId,requestId,version',recipientQr:'action,amount,groupId,toId,version',
    reportPayment:'action,amount,groupId,requestId,toId,version',answerPayment:'action,decision,groupId,paymentId,requestId,version'};
  if(Object.hasOwn(payments,body?.action)){
    const valid=fields===payments[body.action]&&id(body.groupId)&&version(body.version)&&(body.action==='recipientQr'||id(body.requestId));
    if(valid&&(body.action==='shareQr'?typeof body.enabled==='boolean':body.action==='answerPayment'?
      id(body.paymentId)&&['confirm','decline','cancel'].includes(body.decision):id(body.toId)&&version(body.amount)&&body.amount<=1000000000))return body;
    throw Error('Review the payment details.');
  }
  const create=body?.action==='create'&&fields==='action,invitees,name,requestId';
  const invite=body?.action==='invite'&&fields==='action,groupId,invitees,requestId,version'&&id(body.groupId)&&version(body.version);
  if(create||invite){
    if(!id(body.requestId)||!Array.isArray(body.invitees)||body.invitees.length>19||invite&&!body.invitees.length)throw Error('Review up to 19 people to invite.');
    const invitees=body.invitees.map(person=>{
      if(keys(person)!=='handle,id'||!id(person.id))throw Error('Look up every username before continuing.');
      return {id:person.id,handle:exactHandle(person.handle)};
    });
    if(new Set(invitees.map(p=>p.id)).size!==invitees.length)throw Error('Each person can be invited once.');
    return create?{action:'create',name:sharedGroupName(body.name),invitees,requestId:body.requestId}:{...body,invitees};
  }
  if(fields==='action,decision,inviteId,requestId,version'&&body.action==='respond'&&['accept','decline'].includes(body.decision)&&id(body.inviteId)&&id(body.requestId)&&version(body.version))return body;
  if(fields==='action,groupId,inviteId,requestId,version'&&body.action==='revoke'&&id(body.groupId)&&id(body.inviteId)&&id(body.requestId)&&version(body.version))return body;
  throw Error('This shared-group request is invalid. Review and try again.');
}
