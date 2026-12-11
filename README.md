# Mess

Monthly mess deposits and expenses. Anyone with the link can view. Adding, editing and deleting need the shared PIN.

Built with Next.js 15 (App Router), MongoDB (Mongoose) and a service worker so it installs as an app (PWA).

## Run locally
1. Start MongoDB, then copy `.env.example` to `.env.local` and set `MONGODB_URI` and `MESS_PIN`.
2. `npm install`
3. `npm run dev` and open http://localhost:3000

`npm run build` reads the database while building (pages are pre-rendered), so MongoDB must be reachable.

## How the split works
- A month's spending is shared equally among people who were members that month: from their **joined** month, until the month they were marked **away**. Anyone who deposited that month is also included.
- Due = deposit − share. A minus means the person still needs to pay.

## Deploy to Vercel
1. **Database:** create a free MongoDB Atlas cluster (M0), ideally in the UAE (`me-central-1`) or Bahrain (`me-south-1`) to sit near the Vercel Dubai region (`dxb1`) in `vercel.json`. If your Vercel plan can't use `dxb1`, change it to `bom1` (Mumbai) or remove the line.
   In Atlas → Network Access, allow `0.0.0.0/0` (Vercel has no fixed IPs). Copy the connection string and add a database name, e.g. `.../mess-app?retryWrites=true&w=majority`.
2. **Project:** either
   - push this repo to GitHub and import it at vercel.com/new (deploys on every push), or
   - run `npx vercel` in this folder, then `npx vercel --prod`.
3. **Environment variables** (Vercel → Project → Settings → Environment Variables):
   - `MONGODB_URI` — the Atlas string
   - `MESS_PIN` — the PIN for making changes
   - optional `NEXT_PUBLIC_MESS_TZ` — time zone for "this month" (default `Asia/Dubai`)
4. Redeploy after adding the variables.

## Why it's cheap to run on Vercel
- Home, month pages, People and History are **cached pages** served from Vercel's CDN. Viewing does not run any server code or touch the database.
- Every add, edit or delete calls `revalidateTag` / `revalidatePath`, so the cache is rebuilt once, straight after the change.
- Month pages are built the first time someone opens them and then cached. The home page also refreshes hourly so a new month appears on its own.
- Only writes run a function. MongoDB connections are reused with a small pool.
- The service worker caches the app's files on the phone, so repeat visits download almost nothing.
