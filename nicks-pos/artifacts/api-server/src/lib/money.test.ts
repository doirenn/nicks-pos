import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { outstandingBalance, paymentFitsBalance, roundMoney } from './money.ts';

describe('money helpers', () => {
  it('rounds half-up to cents', () => {
    assert.equal(roundMoney(1.005), 1.01);
    assert.equal(roundMoney(10.004), 10);
  });

  it('never reports a negative outstanding balance', () => {
    assert.equal(outstandingBalance(20, 25), 0);
    assert.equal(outstandingBalance(20, 8.333), 11.67);
  });

  it('rejects a tender that would overpay past a half cent', () => {
    assert.equal(paymentFitsBalance(11.68, 11.67), false);
    assert.equal(paymentFitsBalance(11.67, 11.67), true);
  });
});
