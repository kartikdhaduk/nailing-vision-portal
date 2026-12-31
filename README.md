# Nailing Vision portal

Edits the services, prices, hours and "My works" photos on https://nailingvision.com.

Open https://kartikdhaduk.github.io/nailing-vision-portal/ and paste your access key. The page itself explains how to make one.

- The link is public, but nothing can be changed without a key. The key is kept only in your own browser and sent only to GitHub. Never put it in this repository.
- Publishing makes one commit in https://github.com/kartikdhaduk/nailingvision.com, so every earlier state can be brought back from its history.
- New photos get a suggested name from a small AI that runs in the browser (`ai/`, `js/look.js`). Photos are not sent anywhere for this. The names it can choose from are in `ai/words.json`.
- `js/render.js` writes `content.json` into the marked parts of the site's `index.html`.
