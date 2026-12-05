# OC Studio

A home for original characters (OCs): profiles with images and artist credits, Pinterest-style boards, and, coming later, a relationship web and ML-powered inspiration suggestions.

**Stack:** React + TypeScript + Vite (hosted on Vercel) · Supabase (auth, Postgres + pgvector, storage) · Python FastAPI + CLIP (ML service, phase 3)

## What works now (phase 1)

- Open sign-up with email and password, a 13+ check, and agreement to the content rules
- Characters: name, pronouns, age, role, backstory, personality, voice, wants, fears, tags
- Images per character, each with a type (own art, commission, Picrew, face claim, reference) and artist credit
- Color palette pulled from each image in the browser
- Private or public characters; public ones have a share link that works signed out
- Boards with character, image, note and link pins in a masonry layout; private or public
- Report button on other people's public characters, boards and pins
- Security: every table uses Supabase row level security, and images sit in private buckets served through signed URLs

## Run it locally

1. **Create a Supabase project** at supabase.com (the free tier is enough).
2. **Create the database:** in the Supabase dashboard open **SQL Editor**, paste all of `supabase/migrations/0001_init.sql`, and run it. This creates the tables, security rules and the two storage buckets.
3. **Get your keys:** Project Settings → API. Copy the **Project URL** and the **anon public** key.
4. **Start the app:**
   ```bash
   cd web
   cp .env.example .env.local   # paste your URL and anon key in
   npm install
   npm run dev
   ```
   Open http://localhost:5173 and sign up.

> Supabase sends a confirmation email on sign-up by default. For quick local testing you can turn that off under Authentication → Providers → Email → "Confirm email".

## Deploy to Vercel (free `*.vercel.app` address)

1. Push this repo to GitHub.
2. On vercel.com: **Add New → Project**, import the repo, and set **Root Directory** to `web`. Vercel detects Vite automatically.
3. Under **Environment Variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Deploy. Every push to `main` redeploys.
5. In Supabase → Authentication → URL Configuration, set **Site URL** to your `https://<name>.vercel.app` address so confirmation emails link to the live site.

`web/vercel.json` sends every path to `index.html`, so links like `/c/<id>` work when opened directly.

## Moderation (open sign-up)

- Reports land in the `reports` table. Review them in Supabase → Table Editor.
- To remove content, delete the row (and its file under Storage). Deleting a character deletes its images and pins.
- Before sharing the site widely: turn on CAPTCHA (Authentication → Attack Protection) to slow down spam sign-ups, and have someone review `Terms.tsx`.

## Roadmap

| Phase | What | Notes |
|---|---|---|
| 1 ✅ | Auth, characters, images, boards, sharing, reports | This repo |
| 2 | Relationship web | Tables already exist (`relationships`, `relationship_phases`). Use React Flow for the graph view. |
| 3 | "Inspired by" suggestions | Deploy `ml/`, embed non-face-claim images into `images.embedding`, search a photo API, re-rank with CLIP. |
| 4 | Family tree, universes UI, collaborative boards | |

## ML service (phase 3)

`ml/` is a FastAPI app with CLIP (ViT-B-32, 512-dim vectors to match the database). It hasn't been wired into the web app yet.

- Deploy with the `Dockerfile` on Hugging Face Spaces (Docker SDK), Render or Railway. Set `ML_API_KEY` to a long random string.
- Call it only from server-side code (a Supabase Edge Function), never from the browser, so the API key and photo API key stay secret.
- Never send face-claim images to it.

## Project layout

```
supabase/migrations/0001_init.sql   database tables, security rules, storage buckets
web/                                 React app (deploy this folder to Vercel)
  src/pages/                         Login, Characters, CharacterEdit, CharacterView, Boards, BoardView, Terms
  src/lib/                           Supabase client, auth, image upload + palette helpers
ml/                                  CLIP embedding service (phase 3)
docs/diagrams/                       use case, activity, sequence, ERD and architecture diagrams
```

## Diagrams

| | |
|---|---|
| ![Use cases](docs/diagrams/1-use-case-diagram.png) | ![Architecture](docs/diagrams/6-architecture.png) |
| ![Activity](docs/diagrams/2-activity-diagram.png) | ![ERD](docs/diagrams/5-data-model-erd.png) |
