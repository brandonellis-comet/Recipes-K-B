# Recipes-K-B
Collection of various recipes, with a searchable web app.

## Use
Open `index.html` in a browser (or host the repo with GitHub Pages: Settings > Pages > deploy from `main`, root).

- **Search:** by title, ingredient, tag or source. Tap a tag to filter.
- **Add by text:** "+ Add recipe", type into the form.
- **Add by photo or pasted text:** in the add form, choose photo(s) or paste text, tap "Fill form with Claude", review, save. Requires an Anthropic API key (Settings).
- **Backup:** Settings > Export. Recipes are stored in the browser (localStorage), so export regularly and import on other devices.

## Notes
- The API key stays in the browser and is sent only to `api.anthropic.com`. Do not enter it on shared computers.
- Files: `index.html`, `style.css`, `app.js`. No build step or dependencies.
