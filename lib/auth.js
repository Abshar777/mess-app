export function checkPin(req) {
  const pin = process.env.MESS_PIN;
  if (!pin) return true;
  return req.headers.get('x-mess-pin') === pin;
}
