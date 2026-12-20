<img align="right" width="88" src="icons/icon-192.png" alt="">

# Handwritten Diary

Write a note with a pen, finger or mouse. The page responds to pen pressure. If you choose to send it, Gemini reads the handwriting and replies in the language of the note.

**[Open the notebook](https://muhammadjon-backend.github.io/handwritten-diary/)** · [По-русски](README.ru.md) · [Read the JavaScript](app.js)

## Try the canvas

Write a few words, then use the arrow to undo the last stroke or the eraser to clear the page. On a pressure-sensitive pen, try drawing the same line twice with different pressure. **Drawing works without an API key.**

The controls are in Russian. **Отправить** means “Send”. If you press it with a nonempty page and no key, the app opens settings. To try a reply, enter your own [Gemini API key](https://aistudio.google.com/apikey), choose a model, select **Сохранить** (Save) and send the page again.

## What gets saved

| Item | What happens |
| --- | --- |
| Handwriting | Strokes stay in memory while the tab is open. Reloading clears the page. |
| Sending a page | When you send a page, the browser sends a PNG of the canvas directly to Google. This step needs a connection. |
| Key and model | The browser saves both in `localStorage`. To remove the saved key, clear its field in settings and save. |
| Offline use | The [service worker](sw.js) caches the interface after the first successful load. You can reopen the canvas and draw offline. |

## Run locally

From the repository root, run the following command with Python 3.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open `http://127.0.0.1:8080/`. No build step or application server is required. For an installable version, serve the repository root over HTTPS. On iPad, open the hosted app in Safari and choose **Share → Add to Home Screen**.

## Code guide

- [Pen input](app.js#L72-L149) maps pointer pressure to line width and stores each stroke separately for undo.
- [Sending a page](app.js#L204-L251) turns the canvas into a PNG and sends it with a prompt to the selected model.
- [Reply animation](app.js#L293-L349) reveals the text one character at a time. With reduced motion enabled, the full reply appears at once.
- [Layout](index.html), [paper and toolbar styles](style.css) and the [web app manifest](manifest.webmanifest) define the interface and launch behavior.
