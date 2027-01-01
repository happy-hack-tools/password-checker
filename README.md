# Password Strength Checker — Happy Hack Tools

Check how strong your password really is — entropy, crack-time estimate and concrete fixes, computed locally.

## ▶ Use it live

**[https://tools.itsmeeamith.tech/password-checker.html](https://tools.itsmeeamith.tech/password-checker.html)**

No sign-up, no install — it runs in your browser.

## Features

- Entropy estimate in bits with a visual strength meter
- Estimated crack time under different attacker speeds
- Specific fixes (length, character variety, common patterns to avoid)
- Tips on making a password effectively uncrackable (passphrases, uniqueness, MFA)

## How to use

Type or paste a password and read the meter, entropy and crack-time estimate as you type. Try a long passphrase and watch the estimate change.

## Privacy

The password you type is analysed locally in your browser and never uploaded — there is no breach-database lookup and nothing is stored. The shared design script (`amith-design.js`) loads a public blog-post index from blog.itsmeeamith.tech for the Ctrl+K palette; it sends none of your input. The live site's analytics beacon is removed from this repo copy.

## Run it locally

This repo is the standalone source of the live tool — plain HTML, CSS and
JavaScript, no build step and no dependencies.

```bash
git clone https://github.com/happy-hack-tools/password-checker.git
cd password-checker
# then either open index.html in your browser, or serve it:
python3 -m http.server 8000
# → http://localhost:8000
```

Note: a few browser APIs (Web Crypto, clipboard) require a secure context,
so serving over `localhost` works better than opening the file directly.

## Tech stack

- Vanilla HTML / CSS / JavaScript (no framework, no build step)
- Shared Happy Hack design layer (`amith-design.css` / `amith-design.js`):
  animated network background, Ctrl+K palette, glass cards, reduced-motion safe
- Canonical/SEO tags point at the live tool so this copy never competes with it

## Part of Happy Hack Tools

One of 19 free browser tools for SOC analysts, security learners and CTF
players: **[https://tools.itsmeeamith.tech](https://tools.itsmeeamith.tech)**

Built by Amith Sandesh — [https://itsmeeamith.tech](https://itsmeeamith.tech)

## License

MIT — see [LICENSE](LICENSE). Use it, fork it, learn from it.
