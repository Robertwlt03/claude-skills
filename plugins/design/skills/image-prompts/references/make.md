# Making the picture

Only when the user asks for the picture itself, not just the prompt.

## Which way

1. **An image tool is connected** (Figma, Canva, a vendor's own server with sign-in): use it. The
   user signs in, so there is no key that could leak.
2. **A key is set** for Google or OpenAI: use that vendor's current model. Read its documentation
   for the call first; names and prices change every few months.
3. **Neither:** offer FLUX 3, free online or on the user's own Mac: `references/free-pictures.md`.
   Install nothing without a yes, and never ask for a key in the chat. Who wants neither gets the
   prompt with the note that the free Gemini app makes pictures without a key.

Only servers on the vendor's own address, documented there. No copies by strangers that want a key.

## Before the first picture

- Where pictures cost money: say model, number, size, price each and total, and that a retry costs
  again. Wait for a yes.
- Unless the user sets another limit: at most 4 pictures and 0.50 dollars, drafts small, only the
  chosen one large. After a timeout do not repeat by yourself; the first try may have been billed.
- Name every file of the user's that would be uploaded and the service it goes to, and ask. No
  faces, children, customer data or unreleased products without a clear yes.
- **Keys:** check only that the variable is set (`[ -n "$GEMINI_API_KEY" ] && echo set`). Never
  print or open it, never write it into code or a page. A `.env` file must be ignored by Git
  first. If a key lands in the chat, do not repeat it and advise replacing it.

## Layers for a page with depth

Make the background first and find its quiet area for type. Then make the subject with a
transparent background and the same light, lens and grain, using the background as reference.
Some models split one picture into full-size layers and fill what was hidden (Gemini's Nano Banana
3: three to six layers). Keep all layers at the same size, and set text in HTML, never in the
picture.

## Honest pictures

- Never the user's product, shop, team, customers, results or awards as if photographed. A real
  product keeps its real photograph; only its surroundings are made.
- In the EU a realistic picture that passes as real must be labeled visibly at the picture. Put a
  short note at every realistic one ("Image made with AI"); leave hidden watermarks in place.
- Look at every picture at full size before you use it: hands, letters, reflections, a second sun.
- Save prompt, model, date and references in a small text file beside the picture.
