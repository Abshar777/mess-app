# Mess app

Monthly mess deposits and expenses. Anyone can view; adding, editing and deleting need the shared PIN.

## Setup
1. Edit `.env.local` and set `MONGODB_URI` (local MongoDB or Atlas) and `MESS_PIN`.
2. `npm install`
3. `npm run dev` and open http://localhost:3000

For production: `npm run build && npm start`. The app can be installed as a PWA when served over HTTPS.

## How the split works
Share per person = total spent ÷ active members (plus anyone who deposited that month).
Due = deposit − share. A minus means the person still needs to pay.
