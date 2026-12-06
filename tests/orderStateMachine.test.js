const { ORDER_STATUS: S, canTransition, isTerminal, CUSTOMER_CANCELLABLE, nextStatuses } = require('../backend/services/orderStateMachine');

test('happy path is allowed step by step', () => {
  const path = [S.PENDING_PAYMENT, S.PLACED, S.PROCESSING, S.SHIPPED, S.OUT_FOR_DELIVERY, S.DELIVERED, S.REFUNDED];
  for (let i = 0; i < path.length - 1; i += 1) expect(canTransition(path[i], path[i + 1])).toBe(true);
});
test('cannot skip steps or go backwards', () => {
  expect(canTransition(S.PLACED, S.SHIPPED)).toBe(false);
  expect(canTransition(S.DELIVERED, S.PROCESSING)).toBe(false);
  expect(canTransition(S.PENDING_PAYMENT, S.DELIVERED)).toBe(false);
});
test('cancelled and refunded are final', () => {
  expect(isTerminal(S.CANCELLED)).toBe(true);
  expect(isTerminal(S.REFUNDED)).toBe(true);
  expect(nextStatuses(S.CANCELLED)).toEqual([]);
});
test('customers cannot cancel after shipping', () => {
  expect(CUSTOMER_CANCELLABLE).toEqual(expect.arrayContaining([S.PENDING_PAYMENT, S.PLACED, S.PROCESSING]));
  expect(CUSTOMER_CANCELLABLE).not.toContain(S.SHIPPED);
  expect(CUSTOMER_CANCELLABLE).not.toContain(S.DELIVERED);
});
