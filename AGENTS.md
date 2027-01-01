<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Profile photos and banners use the private profile-media bucket and a public proxy restricted to referenced profile paths, so public profile images never expose unreferenced uploads.
- Ratings use one RLS-protected row per place and user; the leaderboard computes rewards from persisted approved-place activity, so clients cannot award themselves points.
- Custom badge creation and assignment must pass server-side owner validation; badge definitions are shared across all profiles.
- Phone installation uses a manifest and public PNG icons with a shared footer; do not add app-shell (caching) service workers without an explicit offline request, to keep previews uncached.
- Public catalogue reads use a publishable server client; community photo writes and support reports use user-scoped RLS so staff access is enforced by the database.
- Active queries refresh every 30 seconds and on focus/reconnection, keeping phone and browser data online-synchronized without app-shell caching.
- Social links allow HTTPS destinations on the selected platform only; Discord usernames remain text unless a valid invite URL or numeric user ID is supplied.
- Closed-app notifications use payload-less VAPID Web Push from a push-only worker (public/push-sw.js, scope /push/, no caching); clients call notifyPush after inserts and the server verifies authorship and dedups via push_log, so no DB triggers or extensions are needed.
- Private messages are live via a Realtime postgres_changes subscription on messages (RLS-scoped), mounted once in Header through useLiveChat, which also heartbeats profiles.last_seen_at every 2 minutes.
- Google AdSense loads only on approved place details with substantial descriptions and a rendered photo; after loading ads, cross-page navigation replaces the document so Auto Ads cannot persist on private, navigation-only or empty screens. Keep publisher verification separate from ad serving.
- Signup assigns roles in the database trigger using a protected singleton owner_bootstrap claim; retain the claim after account deletion so public registration cannot reclaim ownership.
