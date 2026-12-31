# Tara, a free AI you can video call

![Tara](pictures/smile.jpg)

Tara is an AI with an Indian face. You call her in your browser, you talk, and she answers with her voice, moving lips and real expressions. She speaks English, Telugu and Hindi. Everything runs on the free plan, so it costs ₹0.

Her face is a made-up person. All 16 pictures and the exact prompts are in this project.

Made in this video by Varshith Maloth: https://youtu.be/yKm81Fqpf_4

## What you need

- a computer with a microphone
- Google Chrome
- Node.js 22 or newer, free from https://nodejs.org
- a free Gemini key from https://aistudio.google.com/apikey (you must be 18 or older)

## Start her

1. Click the green **Code** button, then **Download ZIP**, and unzip it.
2. Mac: open Terminal, type `node ` with a space, pull the file `app/server.js` into the window and press Enter.
   Windows: double-click `start-windows.bat`.
3. Open http://localhost:8474 in Chrome.
4. Paste your free Gemini key into the box and press **Save**.
5. Press **Call Tara**, allow the microphone and say hello. Use headphones, then she does not hear herself.

To stop her, press Control + C in the window from step 2.

## Good to know

- Your key is like a password. It is saved only on your computer, in `app/.env`. Never upload that file and never show the key in a video.
- The free plan gives about 20 calls a day. Google can use free calls to improve its products, so never tell her secrets.
- Your calls are not saved. To save one, open http://localhost:8474/?keep=1 and look into `app/calls`.
- Tara is an AI. Always tell people that.

## Is it safe?

- Tara runs only on your own computer. Nobody on the internet or in your Wi-Fi can open her page.
- Other websites cannot use her. The server checks where every request comes from, and it hands out only a short, fixed list of files. The key file is not on that list.
- After you save the key, the page never gets it back. For a call it gets only a pass from Google that works for a short time.
- The key is sent only to Google. There are no other packages to install, so there is no hidden code from strangers.
- If you think someone saw your key, delete it at https://aistudio.google.com/apikey and make a new one.
- Download Tara only from this page. I do not control copies on other pages.

## What is inside

| Folder | What it is |
|---|---|
| `app` | the page and all the code: voice, lips, expressions |
| `pictures` | all 16 pictures of Tara |
| `prompts.txt` | the exact words for every picture |

## Change her

- Her character: open `app/server.js` and change the text that tells her who she is.
- Her voice: in the same file, change the name of the voice.
- Her face: make 16 new pictures with the prompts, and always start again from the first picture.

Tested on a Mac with Chrome. If something does not work, write a comment under the [video](https://youtu.be/yKm81Fqpf_4).
