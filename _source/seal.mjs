#!/usr/bin/env node
/* Makes the password for the studio, and seals the GitHub key with it (studio/key.json).
   1. On github.com: Settings, Developer settings, Fine-grained tokens, Generate new token.
      Only this repository. Permission: Contents, read and write. Nothing else.
   2. node _source/seal.mjs        paste the key; it is not shown and not stored in readable form
   3. Write down the password, then commit and push studio/key.json
   Run it again for a new password or when the key has run out. */
import { webcrypto as c } from 'node:crypto'; import { writeFileSync } from 'node:fs'; import readline from 'node:readline';
const out = process.argv[2] || new URL('../studio/key.json', import.meta.url).pathname, b64 = u => Buffer.from(u).toString('base64');
// 14 syllables from 80 possible: 88 bits. the sealed key can be read by anyone, so the password is made here and not chosen
const pick = s => { let n; do n = c.getRandomValues(new Uint8Array(1))[0]; while (n >= 256 - 256 % s.length); return s[n % s.length]; };
const syllable = () => pick('bdfghklmnprstvjz') + pick('aeiou'), word = n => Array.from({ length: n }, syllable).join(''), make = () => [word(3), word(4), word(3), word(4)].join('-'), password = make(), spare = make();
const token = await new Promise(ok => { const r = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY }); r.question('Paste the GitHub key and press Enter: ', a => { r.close(); console.log(); ok(a.trim()); }); if (process.stdin.isTTY) r._writeToOutput = () => {}; });
if (token.length < 10) { console.error('That is not a key. Nothing was changed.'); process.exit(1); }
const seal = async password => {
 const salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12)), iterations = 600000;
const m = await c.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']), k = await c.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
return { salt: b64(salt), iterations, iv: b64(iv), data: b64(await c.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(token))) };
};
writeFileSync(out, JSON.stringify({ ...await seal(password), spare: await seal(spare) }) + '\n');
console.log('The password for the studio:\n\n    ' + password + '\n\nA spare one. Keep it yourself, for the day the first one is forgotten:\n\n    ' + spare + '\n\nThey are shown only now. Sealed into ' + out);
