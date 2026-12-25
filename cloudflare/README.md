# Cloudflare copies

PrepWise and TravelAI also run on Cloudflare's free plan. The Vercel sites are separate and don't depend on anything here.

- **Same servers:** both copies use the same Render servers as the Vercel sites, through `/api` on their own address.
- **Waking up:** the free servers sleep after 15 quiet minutes. The copies show a note until the server answers.
- **Timer:** PrepWise's server gets a visit every 10 minutes from 8:30 AM to 2:20 AM India time. That is about 560 of the 750 free hours a month that Render gives one workspace.

To put a new version online, open **Actions**, **Cloudflare copies**, **Run workflow**. Untick the box there to only check that both copies open and their servers answer. Publishing needs two saved secrets, `CLOUDFLARE_API_TOKEN` (permission: Workers Scripts, Edit) and `CLOUDFLARE_ACCOUNT_ID`.
