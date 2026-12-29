# Multiplayer Setup (100% Free, Cross-Device Worldwide)

**Our Little Paradise** supports playing together from different devices far away across the internet using free, open-source tools — with zero login walls for solo exploring.

## 1. Deploy Free on Cloudflare Pages
1. Push this project to a GitHub repository.
2. Connect the repo to **Cloudflare Pages** (Free Tier):
   - Build command: `npm run build`
   - Output directory: `dist`
3. Share your live link (`https://<your-site>.pages.dev/?room=MOON-2026`) with anyone in the world!

## 2. Three Built-In Connection Modes

### Option A — Instant P2P Link (Zero Account Needed)
- Uses free open-source **PeerJS** (WebRTC DataChannels + public Google STUN servers).
- Click the **Users icon** (top right) → **Instant P2P** → **Create Room** → **Copy Invite Link**.
- Send the link to your friend on their phone/laptop anywhere in the world. They open it and click **Join Room**.
- *Note*: The first player in the room acts as the lightweight relay host. If one device is on strict corporate Wi-Fi or symmetric mobile carrier CGNAT that blocks direct P2P, use **Option B (Supabase Cloud Relay)** below.

### Option B — Cloud Relay via Supabase Free Tier (Most Reliable Worldwide)
Recommended for phones on 4G/5G far apart. Uses ephemeral **Supabase Realtime Broadcast & Presence** (no SQL tables, no database schema, no billing):
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **Project Settings → API** and copy your:
   - **Project URL** (`https://xxxxx.supabase.co`)
   - **anon public key**
3. Either:
   - Paste both keys directly inside the app's **Play Together → Cloud Relay → Configure free Supabase keys** panel (stored only in your browser's `localStorage`), **OR**
   - Add them as environment variables (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`) in `.env` locally and in Cloudflare Pages → **Settings → Environment Variables** before deploying!

### Option C — Local Tabs (Offline Testing)
- Uses the browser's `BroadcastChannel` API to mirror movement, emotes, and chat instantly across two open tabs on the same device.
