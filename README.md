# Mahabalipuram Puzzle – Arjuna's Penance

- **Part 1 · The Sages** (left rock): drag each of the 45 carvings onto its matching dark shadow.
- **Part 2 · The Elephants** (right rock): a classic 25-piece jigsaw over a faded picture.

Both parts use the same real photo.
Works on phones (portrait: rock on top, tray below) and on computers (tray on the right).

## Play on this computer
Run in this folder, then open http://localhost:8765

    python -m http.server 8765

(Opening index.html directly also works in Chrome/Edge.)

## Play on a phone
Upload the whole folder (index.html, style.css, game.js, pieces.js, pieces2.js, assets/) to any static host
such as Netlify Drop, GitHub Pages or Vercel, then open the link on the phone.

## Files
- `assets/source/` – original Photoshop layers (L1–L44, shadow layer, background) + the photo
- `assets/board.jpg` – photo with the dark slots, `assets/photo.jpg` – clean photo (shown on win)
- `assets/pieces/` – each carving cut from the real photo, `pieces.js` – correct position of each piece
- `assets/part2/` – Part 2 jigsaw pieces, faded board and photo, `pieces2.js` – their positions
- After changing files, raise the `?v=` number in index.html so phones load the new version

## Credit
Photo: “Descent of the Ganges” by Bernard Gagnon, CC BY-SA 3.0, via Wikimedia Commons
(https://commons.wikimedia.org/wiki/File:Descent_of_the_Ganges_01.jpg). Keep this credit visible.
