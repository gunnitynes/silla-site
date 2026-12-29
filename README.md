# Sigurlaug Gísladóttir – website

Plain HTML, no services needed. GitHub Pages can host it as it is. Everything that can be changed by hand is changed in the studio, at `/studio/`.

## The studio

- On this computer: `node _source/serve.mjs`, then http://localhost:8871/silla-site/studio/ . No password. "Publish" changes the files in this folder and nothing online (get what was published online first: `git pull`); drafts and earlier versions are kept in `.studio/`.
- Online: the studio talks straight to GitHub from the browser. The draft is one commit on the branch `draft`; Publish puts it on `main`, and the site follows about a minute later. In a public repository someone who knows where to look can see the branch `draft`.
- All words, orders and picture names are in `content.json`. `studio/render.js` turns it into pages, both in the studio and with `node _source/build.mjs`.

## Putting it online, once

The site is at https://gunnitynes.github.io/silla-site/ (steps 1 and 2 are done; the studio waits for 3 to 5).

1. Make the repository on GitHub and push this folder to the branch `main`. Settings, Pages: deploy from branch `main`, folder `/`.
2. `studio/config.js`: write `REPO = 'owner/name'`, and in `SITE.address` the address the site really has (shared links only show their picture when it is right). Then `node _source/build.mjs`.
3. GitHub, Settings, Developer settings, Fine-grained tokens: a new token for only this repository, with only Contents: read and write. Note when it runs out.
4. `node _source/seal.mjs`: paste the token. It makes the password for the studio, shows it once, and writes `studio/key.json`, where the token is encrypted with that password.
5. Commit and push. The studio is then at the address of the site followed by `studio/`.

New password, or the token has run out: steps 3 to 5 again. If the password gets into wrong hands, delete the token on GitHub; the old `key.json` is then worth nothing.

`hidden: true` in `studio/config.js` keeps search engines away. Set it to `false` when the site moves to www.making-records.com, then build and push.

## The rest

- The backgrounds are drawn live by `assets/grounds.js`: one sea, printed as dots in a different ink for each section.
- The sea is the full original clip played forwards and then backwards, joined into one file (`video/sea.mp4`).
- Old Wix addresses forward to the new pages.
