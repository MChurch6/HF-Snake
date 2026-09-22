# HF Snake

A polished, mobile-first Snake game using the HF logo as the collectible. It includes swipe and touch controls, keyboard support, progressive difficulty, local high scores, sound, score sharing, and offline PWA support.

## Play locally

Because the offline service worker requires a web server, preview the folder with any simple local server rather than opening `index.html` directly. For example, from this folder run:

```sh
python -m http.server 8000
```

Then visit `http://localhost:8000`. The core game will still run if `index.html` is opened directly, but installation and offline caching will not.

## Deploy to GitHub Pages

1. Create a new GitHub repository.
2. Upload everything inside this folder to the repository root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select `main`, choose `/ (root)`, and save.

GitHub will show the public address after deployment finishes.

## Deploy to Netlify

Drag this folder (or the included ZIP) onto [Netlify Drop](https://app.netlify.com/drop). Netlify will publish it and provide a public address.

## Controls

- Swipe anywhere on the game board.
- Use the on-screen direction pad.
- Use Arrow keys or WASD on a keyboard.
- Press Space to pause and Enter to restart.

Best scores are stored only on the current device. Sound is generated in the browser with Web Audio; there are no external audio files or dependencies.
