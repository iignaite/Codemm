# Codemm website

The public landing page, live at https://codemm.vercel.app. It's a static site with one small server function and no dependencies. It has no accounts and no cookies, and it keeps one piece of personal data: an email address, only from visitors who type it into the release email box. The only measurement is Vercel Web Analytics, which counts page views in aggregate without cookies.

```
public/   the page, styles, scripts, fonts, images and the launch video (copied to dist/ by build.mjs)
api/      subscribe.js, the Vercel Function behind the release email box
lib/      subscribe.js, what that function does
scripts/  dev.mjs, a local server with vercel.json's headers
test/     node:test suites
```

## How downloads work

- **The installers stay on GitHub Releases.** `public/main.js` reads the release list from the GitHub API in the visitor's browser, cached for 10 minutes in the tab, and links each installer straight to GitHub. Nothing is hosted on Vercel.
- **Which release:** the newest published stable release, or the newest beta until there is one. Drafts are never shown.
- **Two buttons, Mac and Windows.** The visitor's own system comes first and is highlighted; phones and Linux get both, neither highlighted. The Mac button is the build for the visitor's chip. When the browser doesn't report it (Safari and Firefox never do), it's Apple Silicon, with a "Using an Intel Mac?" link under the buttons.
- **Unsigned builds:** a GitHub prerelease shows the one-time steps to open an unsigned build ("Opening Codemm the first time"). The page shows no Beta label.
- **No published release** shows "Coming soon" with a link to the GitHub repository.
- **GitHub unreachable:** the button links to the Releases page.

## Release emails

- **The box** is at the bottom of the home page, in place of the old "Watch on GitHub" line. `public/signup.js` shows it and posts the address to `/api/subscribe`. Without scripts it stays hidden.
- **What is kept:** the address, lowercased, and the time it was given. The function keeps nothing else, sets no cookie and logs nothing. Vercel's own request logs are separate.
- **Where:** a Redis database from the Vercel Marketplace (Upstash), connected to the `codemm` project. Vercel gives the function `KV_REST_API_URL` and `KV_REST_API_TOKEN`; no code or file holds them. Without them the function answers 503 and the box says it didn't save.
- **The list** is one Redis hash, `codemm:release-emails`: each field is an address and its value is the time. Read or export it in the database's data browser. To remove someone, delete their field.
- **Sending** is by hand, from the owner's personal address, with the list in Bcc. Every email says how to be removed.
- **Spam:** the function takes only a JSON POST of at most 1000 characters, so another site can't post from a visitor's browser, and it drops posts that fill a field people never see. It doesn't confirm that an address belongs to the person who typed it.
- **Rate limit:** a Vercel Firewall rule on the project, "Limit release email sign-ups", allows 5 requests a minute from one IP address to `/api/subscribe` and answers 429 after that. The rule lives in the Vercel project, not in this folder. See it with `npx vercel firewall rules list`.
- **What counts as an address:** letters, digits and `._%+-` before the `@`, starting with a letter or digit, then letters, digits and hyphens in each part of the domain. Nothing a spreadsheet would run as a formula when the list is opened can be saved.

## Numbers

- **Downloads:** every download button links straight to the release asset's own GitHub URL (`browser_download_url`), with no redirect of ours, so GitHub counts each one. To see the counts:

  ```bash
  gh api repos/iignaite/Codemm/releases --jq '.[].assets[] | {name, download_count}'
  ```

- **Page views:** Vercel Web Analytics, in the Vercel project `codemm`, under **Analytics**. It's cookieless and aggregate. Speed Insights is off.

The hero shows Emm running to the Claude Code, Codex and Cursor logos in turn; Emm catches each with its tongue and takes its color. The run is drawn by `public/gait.js`: diagonal leg pairs, planted feet that don't slide, a body that bobs and rocks with a steadier head, and a tail and chip that follow a beat late. Emm eases in and out of each run and stops standing square. The logos are there by the owner's choice; the footer says they're trademarks of their owners and that Codemm isn't affiliated with or endorsed by them. With reduced motion nothing moves: the logos stand still, and clicking one changes Emm's color.

## Third-party

- **Agent logos:** `public/img/agents/claude.svg`, `codex.svg` and `cursor.svg` come from LobeHub's [lobe-icons](https://github.com/lobehub/lobe-icons) (npm `@lobehub/icons-static-svg` 1.95.1), under the MIT License, © 2023 LobeHub. The notice is in `public/img/agents/LICENSE-lobe-icons.txt` and ships with the site. The marks are trademarks of Anthropic, OpenAI and Anysphere; the owner chose to show them, and the footer says Codemm isn't affiliated with or endorsed by them.
- **Fonts:** Schibsted Grotesk, Atkinson Hyperlegible Next and JetBrains Mono, under the SIL Open Font License 1.1. Each license is in `public/fonts/OFL-*.txt`.

## Develop

Needs Node.js 22 or newer.

```bash
cd site && npm run build && npm run dev
```

Then open http://localhost:4317.

## Test

```bash
cd site && npm test
```

The tests cover OS detection, the Mac chip choice, the copy (it says only what Codemm checks), that the hero starts no animation with reduced motion, Emm's gait (planted feet, easing, stopping square) and the pause button, which release and installer are offered, that every button is the asset's own GitHub URL, the no-release case, the build, the release email box and its function (what is saved and what is refused), and that the site has no other form, no other function and no tracking beyond Web Analytics. `.github/workflows/site.yml` runs them on pull requests that touch `site/`.

## Deploy

Deploys are manual. The Vercel project `codemm`, in the owner's personal scope (gael55xs-projects), isn't connected to GitHub. Every connected push, even to an unrelated branch, used up the free plan's 100 deployments a day.

After a site change is merged, deploy `main` from this folder, signed in to the owner's personal Vercel account. `npm run deploy` fetches a pinned Vercel CLI with `npx`, so nothing needs installing:

```bash
git switch main && git pull && cd site && npm run deploy
```

The first time on a computer, link the folder to the project:

```bash
cd site && npx --yes vercel@53.3.2 link --project codemm --scope gael55xs-projects
```

`npm run deploy` runs the tests first. A new GitHub release needs no redeploy: the page reads releases in the browser.

`vercel.json` sets the security headers: a CSP with no inline code that allows network requests only to this site (the analytics beacon and the release email box) and `api.github.com`, plus HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy: no-referrer`, a restrictive `Permissions-Policy`, and same-origin COOP and CORP.
