# The Longest Winter — Version 9 (modular edition)

A shared Terraria Christmas event companion. This is the same Version 9 campaign, with the HTML, CSS, JavaScript, licensed photography and supplied music separated into maintainable files. It is a static site: no npm installation, build command or server-side code is required.

## Deploy on your existing GitHub Pages site

1. Extract the ZIP.
2. Open the existing repository that hosts your campaign.
3. Upload the **contents** of this extracted folder into the same publishing directory as your current `index.html` (normally the repository root). Keep the `css/`, `js/`, and `assets/` subfolders intact. Do not just upload the ZIP itself or nest the entire project inside another folder.
4. Keep the existing Firebase project and site URL. The supplied `config.js` is your existing Firebase client configuration.
5. Commit the changes. Once GitHub Pages finishes deploying, refresh the website (a hard reload may help clear an old cached page).
6. Sign in and check the existing shared score, then test a quest submission or open an already submitted photo journal.

**Firebase security rules have not changed in this release.** Leave your live rules alone if the Version 8/9 rules are already working. The included `firestore.rules` is the previously provided template; if you ever publish it manually, preserve every friend’s verified email address from your current Firebase rules. No database reset, migration or new Firebase project is needed.

The audio file is the unchanged file previously supplied by the user, now located at `assets/audio/Music-Frost_Moon.mp3`. If you have replaced it on your live website, keep your preferred authorized local copy at that path. Music remains disabled by default.

## File layout

```
index.html                 # Page structure and dialogs
config.js                  # Firebase web client configuration
firestore.rules            # Existing rules template; do not reset live invitations
css/
  styles.css               # Base styling, controls, layout and panels
  chronicle.css            # Live storybook styling
  journal.css              # Journal, proof, quest tiers and progression views
  themes.css               # Aurora and Hearth themes, dashboard and quest finder
  animations.css           # Completion effects, toast notices, reduced-motion override
js/
  catalog.js               # All 180 quests, role totals and journal requirements
  state.js                 # State normalization, compatibility and scoring
  events.js                # Frost Legion/Frost Moon logic and views
  quests.js                # Quest cards, submissions, image handling and drafts
  chronicle.js             # Archives, offline storybook and collage exports
  dashboard.js             # Kingdom overview, search, bookmarks and celebrations
  atmosphere.js            # Snow and music controls
  app.js                   # Page navigation, account UI, app wiring and startup
  firebase.js              # Firebase SDK imports, authentication and transactions
assets/
  images/
    aurora-finland.jpg
    hearth-roros.jpg
  audio/
    Music-Frost_Moon.mp3
tests/
  smoke.cjs                # Simulated UI and campaign logic regression tests
```

The classic scripts are loaded in order near the end of the HTML to keep the existing shared state and event handlers compatible. The Firebase adapter is an ES module; its SDK comes from the same Firebase CDN used in Version 9. The Chronicle also intentionally retains an embedded stylesheet in its export routine so every exported storybook works offline and does not need your website's CSS files.

## Correct mistaken event entries

While signed in as a verified invited editor, open **Frost Legion → Correct / reset Frost Legion**. Choose **Undo latest attempt** to remove the latest siege result/timer while preserving prior attempts and preparation, or **Reset Frost Legion** to clear both attempts, preparation and progression milestones. If a victory is removed, the associated Snowman Uprising quest and its evidence are removed too. Other quests and player information remain intact. If you recorded any Frost Moon results, open that tab and choose **Clear attempt** on each recorded attempt before correcting the Frost Legion. Each correction requires confirmation and applies to the shared live season.

For an existing modular deployment, only `js/events.js` needs replacement to enable these event correction controls; no Firestore rules change is needed.

## Local development

If Python is installed, open a terminal in this folder and run:

```sh
python -m http.server 8000
```

On some systems, use `python3` instead. Open `http://localhost:8000` in your browser. Live sign-in may require the relevant domain to be authorized in your Firebase Authentication settings. You can always inspect guest navigation without signing in. Opening the HTML with a file:// URL is not recommended, since Firebase modules require ordinary web serving.

With Node installed, run the simulated tests (no dependencies or network needed):

```sh
node tests/smoke.cjs
```

The tests cover ordered script loading, quest counts, scoring, filters, navigation, themes, bookmarks, both Frost Legion progression gates, images, journals, drafts, and offline storybook generation. They use simulated browser elements and a mock data adapter; they do not test Firebase security rules against the deployed project or the actual browser's visual layout.

## Photograph credits

- **Aurora:** [Northern Lights in Snowy Forest](https://commons.wikimedia.org/wiki/File:Northern_Lights_in_Snowy_Forest.jpg), Finnish Tourist Board, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- **Hearth:** [Christmas in Røros](https://commons.wikimedia.org/wiki/File:Christmas_in_R%C3%B8ros.jpg), Simon Radchenko, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

These are the exact real photo previews included in Version 9; the page crops them and applies a CSS shading overlay. No AI-generated image is used. Credits are included in the site footer.
