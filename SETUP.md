# Setting up Let's Chat (plain-language guide)

You need four free accounts. **Never paste API keys into a chat or email.** Keys only go into Vercel's "Environment Variables" screen (step 5).

## 1. Claude (the brain)
1. Go to https://console.anthropic.com and sign up.
2. Add a small amount of credit under Billing (for example $10).
3. Open **API Keys** and create a key. Keep the tab open for step 5.

## 2. Simli (the talking face)
1. Go to https://app.simli.com and sign up.
2. Create an avatar for each persona by uploading its photo. Simli says this usually takes about 4 hours.
   - Zara, Henrik and Isabelle: use the photos in `public/portraits/`.
   - Dev and Megan: use the new AI-made photos once you have them.
3. When each one is ready, copy its **Face ID**. Face IDs aren't secret, so you can send them to Claude and they'll be added to the site.
4. Open your API key page and keep it open for step 5.

## 3. ElevenLabs (the voices)
1. Go to https://elevenlabs.io and sign up.
2. In the **Voice Library**, pick a voice for each persona. Each voice has a **Voice ID**. Voice IDs aren't secret, so send them to Claude.
3. Create an API key and keep it open for step 5.

## 4. GitHub
The code is already in your `lets-chat` repository.

## 5. Vercel (puts the site online, free to start)
1. Go to https://vercel.com, choose **Sign up with GitHub**, and allow it to see `lets-chat`.
2. Click **Add New → Project**, pick `lets-chat`, and open **Environment Variables**. Add these:

| Name | Value |
|---|---|
| `ANTHROPIC_API_KEY` | your key from step 1 |
| `SIMLI_API_KEY` | your key from step 2 |
| `ELEVENLABS_API_KEY` | your key from step 3 |

3. Click **Deploy**. In about a minute you'll get a link like `lets-chat.vercel.app`.

## 6. Your GoDaddy domain
1. In Vercel, open the project, go to **Settings → Domains**, and add your domain.
2. Vercel will show one or two DNS records to copy.
3. In GoDaddy, go to **My Products → your domain → DNS** and add exactly those records.
4. It can take from a few minutes to a few hours to start working.

## What it costs (rough estimates)
- Simli face: about $0.01 per minute
- ElevenLabs voice: depends on your plan, roughly a few cents per minute of speech
- Claude: a few cents per reply. Webcam snapshots are the largest part.
- Vercel and GitHub: free at this size

A 10-minute video call will probably cost somewhere between $0.50 and $1. Ask Claude to cut this down (for example, by using a lighter Claude model or sending the camera less often) whenever you want.
