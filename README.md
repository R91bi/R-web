# Birthday Quest

A pixel-art birthday game you can send to a friend.

1. **Catch the gifts** - move the little party chick to catch 10 falling presents.
2. **Make a wish** - tap the candles to blow them out.
3. **Fireworks** - confetti, balloons, a chiptune birthday tune and your message.

## Make one for a friend

Open the site, fill in the form (name, your name, optional age and message) and press **COPY LINK**. Send the link. That's it.

You can also build a link by hand:

```
index.html?to=Friend&from=Me&age=15&msg=Happy%20birthday!
```

| Parameter | Meaning | Limit |
|-----------|---------|-------|
| `to`      | birthday person's name (required) | 20 characters |
| `from`    | your name (optional) | 20 characters |
| `age`     | their new age (optional) | 1-120 |
| `msg`     | your message (optional) | 240 characters |

## Privacy

Nothing is stored. Names and messages exist only inside the link, and the site has no server, cookies, analytics or tracking. The page loads one web font (Press Start 2P) from Google Fonts.

## Controls

Arrow keys or A/D, or drag/touch. There's a SKIP button if a level is too hard, a sound toggle, and reduced-motion support.

## Files

- `index.html` - page structure
- `style.css` - pixel-art look
- `script.js` - all sprites, scenes, sounds and game logic (everything is drawn in code, there are no image files)

## Run it

Open `index.html` in a browser, or publish the repo with GitHub Pages.
