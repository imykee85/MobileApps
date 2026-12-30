# Watermark remover

Removes your old brand's mark, captions or any other text from your videos. It runs on your own computer; videos are not sent anywhere.

## Start it

You need [Python 3.10 or newer](https://www.python.org/downloads/).

- **Windows:** double-click `start.bat`
- **Mac / Linux:** run `./start.sh` in a terminal

The first start downloads what it needs, then the page opens at http://127.0.0.1:5050.

## Use it

1. Choose one or more videos.
2. Drag a box around the watermark or text, with a little space on each side, and pick what it is:
   - **Logo or mark that stays the same**
   - **Any text here, even if it changes**, for captions and titles

   Or click **Select all text in the picture**. That also removes signs and labels inside the scene.
3. Click **Preview 3 seconds from here** and check the result.
4. Click **Remove from this video**. The result is saved in the `cleaned` folder. Your originals are never changed.

If the mark is in the same place in every video, use **Use these boxes on all videos**, then **Remove from all videos**.
If it jumps around, draw a box for each place and fill in the seconds when it is there.
If traces are left, tick **Fill the whole box**.

## Leave it running

Start your videos, then close the page if you like. Videos are cleaned one after another, and the list is there when you open the page again.

- Keep the terminal window open and the computer on. The app stops it from going to sleep by itself, but closing a laptop's lid can still put it to sleep.
- If the app or computer stops, start it again: unfinished videos are cleaned again from their beginning.
- The app keeps a working copy of each video until you click **Take this video off the list**.

## Quality

Only the pixels under the mark (and a soft edge a few pixels wide) are rebuilt. Size, average frame rate, colour depth and sound are kept.

| Save as | What it does |
| --- | --- |
| MP4, near-lossless | H.264 at very high quality. Opens everywhere. |
| ProRes 422 HQ | Large files, made for more editing. |
| Lossless MKV | Every pixel outside the mark is identical to the original. Very large. |

## Limits

- Where the picture moves behind the mark, the real picture is recovered from nearby frames. Where nothing moves, the fill is a guess and can look soft, above all for a large mark over detail.
- A logo that drifts continuously is not followed. Text that scrolls fast can be missed.
- Very small or decorative text may not be found. Draw a tighter box around it, or use the logo option.
- Only the letters are removed. A coloured bar behind a caption stays unless you box it as a mark and tick **Fill the whole box**.
- Videos with a varying frame rate are saved at a steady one. 12-bit video is saved as 10-bit, and transparency is dropped.

## Test

`.venv/bin/python tests/test_engine.py` and `.venv/bin/python tests/test_text.py`
