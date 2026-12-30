# Sigurlaug Gísladóttir – website

Plain HTML, no services needed. GitHub Pages can host it as it is. Everything that can be changed by hand is changed in the studio, at `/studio/`.

## The studio

- On this computer: `node _source/serve.mjs`, then http://localhost:8871/silla-site/studio/ . No password. "Publish" changes the files in this folder and nothing online (get what was published online first: `git pull`); drafts and earlier versions are kept in `.studio/`.
- Online: the studio talks straight to GitHub from the browser. The draft is one commit on the branch `draft`; Publish puts it on `main`, and the site follows about a minute later. In a public repository someone who knows where to look can see the branch `draft`.
- All words, orders and picture names are in `content.json`. `studio/render.js` turns it into pages, both in the studio and with `node _source/build.mjs`.

- Design: every choice is one word or colour in `look` in `content.json` (the first design is `LOOK` in `studio/render.js`; only what differs counts). `assets/looks.css` and the end of `assets/grounds.js` draw the choices, `studio/design.js` lists them. Designs kept for later are in `looks`; visitors do not see them.
- Password: inside the studio, under Password, one can make a new one and a spare one. The spare opens the studio when the first is forgotten. To try this on this computer add `?door` to the address of the studio.

## Putting it online, once

The site is at https://gunnitynes.github.io/silla-site/ (all steps are done).

1. Make the repository on GitHub and push this folder to the branch `main`. Settings, Pages: deploy from branch `main`, folder `/`.
2. `studio/config.js`: write `REPO = 'owner/name'`, and in `SITE.address` the address the site really has (shared links only show their picture when it is right). Then `node _source/build.mjs`.
3. GitHub, Settings, Developer settings, Fine-grained tokens: a new token for only this repository, with only Contents: read and write. Note when it runs out.
4. `node _source/seal.mjs`: paste the token. It makes the password for the studio and a spare one, shows them once, and writes `studio/key.json`, where the token is encrypted with that password.
5. Commit and push. The studio is then at the address of the site followed by `studio/`.

The token has run out, or both passwords are lost: steps 3 to 5 again. If the password gets into wrong hands, delete the token on GitHub; the old `key.json` is then worth nothing. A new password alone is not enough, because earlier versions of `key.json` stay in the history.

`hidden: true` in `studio/config.js` keeps search engines away. Set it to `false` when the site moves to www.making-records.com, then build and push.

## The rest

- The backgrounds are drawn live by `assets/grounds.js`: one sea, printed as dots in a different ink for each section.
- The sea is the full original clip played forwards and then backwards, joined into one file (`video/sea.mp4`).
- Art is one passage through all exhibitions (`assets/rooms.js`, only loaded there): a work hangs still until someone clicks, scrolls or pinches, then it opens and the next one is behind it. The openings are in `assets/openings.json` and `.webp`, made by `_source/openings/make.py`; a work added in the studio opens in a simple arch. The studio itself shows these pages one work at a time. A browser that cannot draw it gets a plain list.
- In Art the menu is hidden and comes back at the top left corner (`body.bare`).
- Old Wix addresses forward to the new pages.
