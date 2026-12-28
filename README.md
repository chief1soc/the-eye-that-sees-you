# The Eye That Sees You

A map folded into a kaleidoscope, with a giant eye in it that turns to follow you.

**[Try it here](https://chief1soc.github.io/the-eye-that-sees-you/)** — works best on a computer with a webcam.

![The eye in the kaleidoscope, and the same eye in the plain map](preview.jpg)

## What to do

- **Look through the glass** goes back and forth between the plain map and the kaleidoscope.
- **Show the eye** puts the eye on or takes it off. It follows your mouse. Stop moving, and it looks straight at you.
- **Let it see me** turns on your camera, and the eye follows *you*.
- **Stop turning** holds the kaleidoscope still. You can also grab it and spin it yourself.

## Put it on your computer

Click **Download here** on the page. In Chrome or Edge it installs right there; in Safari on a Mac it's **File → Add to Dock**. It gets its own icon and its own window, and after that it opens with no internet (`sw.js` keeps a copy of the files).

## Your camera

It's off until you turn it on, and your browser asks you first. The page only looks for movement. It has no face detection, it never records, and nothing is saved or sent anywhere. All of it happens in your own browser, and the page only loads its own files.

## How it works

No libraries and no AI running in the page. Just JavaScript and WebGL.

- **The picture** (`js/shader.js`): one image of a map goes in. A shader folds it into mirrored wedges, cuts it into triangles of colored glass, and drops the map into itself over and over behind them. The eye is made from the same map with the color taken out.
- **The tracking** (`js/tracker.js`): each camera frame is shrunk to 48×36 gray dots and compared with the last one. Optical flow says which way the movement went. Adding those moves up tells it where you are, even when you hold still. A slower check on where the movement is keeps it from drifting off.
- **The rest** (`js/main.js`): the buttons, the blinking, and the slow, smooth motion. If your device is set to reduce motion, it starts out still.

To run it yourself, start a small web server in this folder (`python3 -m http.server`) and open `http://localhost:8000`.

## Who made it

Idea, direction and testing by Evan Langston, [Ethos Creative Works](https://github.com/chief1soc). Code written with Claude, Anthropic's AI, working back and forth in conversation.

© 2026 Evan Langston, Ethos Creative Works. All rights reserved. The font is IM Fell English by Igino Marini, under the SIL Open Font License (`fonts/OFL.txt`).
