# Let's Chat

A website where visitors meet AI personas from around the world and talk with them like a video call with a friend.

## What works today
- Gallery of personas with a portrait and short bio
- Click a persona and they start the conversation
- "Who would you like to talk to?" box: matches an existing persona or creates a new one
- Camera: with permission, the persona sees a snapshot from your webcam with each message (and a "Show them" button)
- Voice: tap Talk to speak (browser speech recognition, Chrome/Edge/Safari) and hear replies read aloud

## Run it locally
1. Install Node.js 20 or newer.
2. `npm install`
3. Copy `.env.example` to `.env.local` and paste your Anthropic API key.
4. `npm run dev` and open http://localhost:3000

## Swap in real portraits
Put images in `public/portraits/` (e.g. `amara.jpg`) and add `photo: "/portraits/amara.jpg"` to that persona in `lib/personas.ts`.
