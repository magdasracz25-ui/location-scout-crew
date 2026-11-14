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
- Phone installation uses a manifest and public PNG icons with a shared footer; do not add app-shell service workers without an explicit offline request, to keep previews uncached.
