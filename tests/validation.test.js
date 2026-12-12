const { entry, account, id } = require('../routes/validation');

test.each([{status:'unknown'}, {hoursPlayed:-1}, {hoursPlayed:'12'}, {rating:11},
  {rating:0}, {rating:1.5}, {notes:4}, {gameId:0}, {gameId:'1'}, {userId:7}])(
  'invalid entry %j', changes => {
    expect(() => entry({gameId:1,...changes})).toThrow();
  });
test('normalize whitespace and case', () => {
  expect(account({username:' Kay ',email:' KAY@example.com '})).toEqual({username:'Kay',email:'kay@example.com'});
});
test('reject partial and unsafe IDs', () => {
  for (const value of ['2abc','1.2','0','9007199254740992']) expect(() => id(value)).toThrow();
});
