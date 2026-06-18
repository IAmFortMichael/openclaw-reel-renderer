# OpenClaw Reel Renderer Frontend Handoff

This document is the full context for building a SaaS frontend around the deployed OpenClaw reel renderer. The goal is to let a user drop in videos, add music, enter text, choose graphic/card/logo content, and render a finished reel.

## Current Deployed Renderer

- Service URL: `https://openclaw-reel-renderer.fly.dev`
- Health check: `GET https://openclaw-reel-renderer.fly.dev/health`
- Render endpoint: `POST https://openclaw-reel-renderer.fly.dev/render-reel`
- Response type: `video/mp4`
- Deployment platform: Fly.io
- Runtime: Docker, Node.js, Express, Remotion
- Current Fly machine: `shared-cpu-2x`, `4096MB`, one machine
- Region: `iad`

The renderer is render-only. It does not generate scripts, prompts, images, music, or videos. OpenClaw or the new SaaS frontend/backend must provide all inputs.

## What The Renderer Produces

The renderer creates a vertical reel MP4:

- Size: `720x1280`
- FPS: `30`
- Duration: `480` frames, about `16` seconds
- Structure:
  - Intro scene
  - 1 to 5 step scenes
  - CTA scene
- Background video is always required.
- Optional second background video can be used.
- Optional background music can be added.
- Each step can show text only, uploaded graphics, generated document cards, or logo clusters.

## API Contract

### Endpoint

```http
POST /render-reel
Content-Type: application/json
Accept: video/mp4
```

The endpoint streams the rendered MP4 directly in the response. In production SaaS usage, it is better to wrap this with a backend job that stores the MP4 and returns a saved URL.

### Full Payload Shape

```json
{
  "downloadName": "client-system-reel",
  "introTitle": "How I onboard premium clients",
  "ctaText": "Comment \"FREEGUIDE\" for the breakdown",
  "backgroundVideoSrc": "https://cdn.example.com/uploads/background-1.mp4",
  "backgroundVideoSrc2": "https://cdn.example.com/uploads/background-2.mp4",
  "backgroundMusicSrc": "https://cdn.example.com/uploads/music.mp3",
  "steps": [
    {
      "title": "The contract sets your power",
      "subtitle": "Clients test you before they trust you",
      "visualMode": "cards",
      "graphics": [],
      "generatedGraphics": [
        {
          "heading": "CONTRACT",
          "body": "Set payment terms, scope, timeline, revisions, and ownership before work starts."
        }
      ]
    },
    {
      "title": "Payment before work starts",
      "subtitle": "Protect your time from day one",
      "visualMode": "logos",
      "graphics": [],
      "generatedLogos": [
        {
          "name": "Stripe",
          "imageUrl": "https://cdn.example.com/uploads/stripe-logo.png"
        },
        {
          "name": "Notion",
          "imageUrl": "https://cdn.example.com/uploads/notion-logo.png"
        }
      ]
    },
    {
      "title": "The kickoff call changes everything",
      "subtitle": "This is where real trust is built",
      "visualMode": "graphics",
      "graphics": [
        "https://cdn.example.com/uploads/graphic-1.png",
        "https://cdn.example.com/uploads/graphic-2.png"
      ]
    }
  ]
}
```

### Required Fields

- `introTitle`: required non-empty string.
- `ctaText`: required non-empty string.
- `backgroundVideoSrc`: required non-empty string.
- `steps`: required array with 1 to 5 items.
- Each step needs `title` and `subtitle`.

### Optional Fields

- `downloadName`: output filename without `.mp4`; defaults to `reel-output` if invalid.
- `backgroundVideoSrc2`: optional second background video URL.
- `backgroundMusicSrc`: optional audio URL.
- `visualMode`: optional step display mode.
- `graphics`: optional image URL array for uploaded graphics.
- `generatedGraphics`: optional generated document-card data.
- `generatedLogos`: optional logo data.

## Visual Modes

Each step can render one of four visual modes:

```ts
type StepVisualMode = "graphics" | "cards" | "logos" | "none";
```

### `none`

Text only. Shows the step title and subtitle over the background video.

```json
{
  "title": "Set expectations early",
  "subtitle": "Most conflict starts from unclear scope",
  "visualMode": "none",
  "graphics": []
}
```

### `graphics`

Uses uploaded image assets. Good for screenshots, UI images, or generated PNGs.

```json
{
  "title": "Show the proof",
  "subtitle": "Screenshots make the point feel real",
  "visualMode": "graphics",
  "graphics": [
    "https://cdn.example.com/uploads/proof-1.png"
  ]
}
```

### `cards`

Uses renderer-generated black document cards. This is the main “document card” format. The card styling is fixed inside the renderer.

```json
{
  "title": "The contract sets your power",
  "subtitle": "Clients test you before they trust you",
  "visualMode": "cards",
  "generatedGraphics": [
    {
      "heading": "CONTRACT",
      "body": "Payment terms, scope, revision limits, ownership, and timeline."
    }
  ],
  "graphics": []
}
```

### `logos`

Shows circular logos with labels. If `imageUrl` is missing, the renderer shows a letter avatar from the first letter of the logo name.

```json
{
  "title": "The tools are simple",
  "subtitle": "Use the stack your client already understands",
  "visualMode": "logos",
  "generatedLogos": [
    {
      "name": "Stripe",
      "imageUrl": "https://cdn.example.com/uploads/stripe.png"
    },
    {
      "name": "Notion"
    }
  ],
  "graphics": []
}
```

`logoUrl` is also accepted and normalized internally to `imageUrl`.

## Music Handling

Music is already supported by the renderer using `backgroundMusicSrc`.

```json
{
  "backgroundMusicSrc": "https://cdn.example.com/uploads/music.mp3"
}
```

Current renderer behavior:

- If `backgroundMusicSrc` is omitted, no music is added.
- If provided, the audio plays across the reel.
- Current volume is fixed at `0.3`.
- The background video is muted.
- The audio URL must be accessible by the Fly machine.

Recommended SaaS behavior:

- Let users upload `.mp3`, `.wav`, or `.m4a`.
- Store audio in object storage.
- Pass the public or signed URL as `backgroundMusicSrc`.
- Add a frontend preview player before rendering.
- Later improvement: add `musicVolume` to the renderer API if users need volume control.

## Video Handling

`backgroundVideoSrc` is required. This should be a public or signed URL to an uploaded video file.

Current renderer behavior:

- Uses Remotion `OffthreadVideo`.
- The background video is muted.
- If `backgroundVideoSrc2` is provided, the renderer cuts from video 1 to video 2 partway through.
- Remote video downloading/decoding affects render time.

Recommended SaaS behavior:

- Let users upload one or two background videos.
- Store videos in object storage.
- Validate file type before upload.
- Prefer MP4/H.264 for best compatibility.
- Show a local/browser preview before render.
- Keep uploaded videos reasonably short and compressed.

## Frontend UI Requirements

Build a frontend that lets a user create the payload above without thinking about JSON.

### Main UI Sections

- Project name / `downloadName`
- Intro title input
- CTA text input
- Background video uploader
- Optional second background video uploader
- Optional music uploader
- Step editor for 1 to 5 steps
- Render button
- Render progress state
- Final video preview/download area

### Step Editor

Each step needs:

- `title`
- `subtitle`
- `visualMode`
- Fields conditional on `visualMode`

For `none`:

- No extra fields.

For `graphics`:

- One or more image upload inputs.
- Store uploaded image URLs in `graphics`.

For `cards`:

- One or more document-card entries.
- Each card has `heading` and `body`.
- Store entries in `generatedGraphics`.

For `logos`:

- One or more logo entries.
- Each logo has `name`.
- Optional logo image upload.
- Store image URL as `imageUrl`.

### Suggested UX

- Use a vertical phone preview panel.
- Keep a JSON preview drawer for debugging.
- Disable render until required fields are present.
- Show upload progress for video/music/image files.
- Show a render loading state because MP4 generation can take minutes.
- After render, display an HTML video player and download button.

## Production SaaS Architecture

The current renderer streams the MP4 directly back to the caller. That worked for direct testing, but a SaaS should avoid depending on a browser holding a long request open.

Recommended architecture:

1. Frontend uploads assets to object storage.
2. Frontend sends a render request to your SaaS backend.
3. SaaS backend creates a render job record.
4. Worker calls Fly renderer `/render-reel`.
5. Worker receives MP4 stream.
6. Worker uploads final MP4 to object storage.
7. Worker marks job complete with `videoUrl`.
8. Frontend polls job status or uses websockets/SSE.
9. Frontend shows the final hosted video.

Recommended storage options:

- Cloudflare R2
- AWS S3
- Fly Tigris
- Supabase Storage

For a quick MVP, a backend can call `/render-reel` directly and stream the result to the browser, but this is less reliable for long renders.

## Current Test Payload

This payload was used to test the deployed Fly renderer successfully after scaling the machine:

```json
{
  "downloadName": "fly-smoke",
  "introTitle": "How I onboard premium clients",
  "ctaText": "Comment \"FREEGUIDE\" for the breakdown",
  "backgroundVideoSrc": "https://www.w3schools.com/html/mov_bbb.mp4",
  "steps": [
    {
      "title": "The contract sets your power",
      "subtitle": "Clients test you before they trust you"
    }
  ]
}
```

The successful test produced:

- HTTP status: `200`
- Output file during local smoke test: `/tmp/openclaw-fly-render-smoke-2.mp4`
- Output size: about `3.9MB`

## Direct API Test Command

```bash
curl -X POST https://openclaw-reel-renderer.fly.dev/render-reel \
  -H 'Content-Type: application/json' \
  --data-binary @payload.json \
  -o output.mp4
```

## Important Constraints

- The renderer accepts URLs, not raw uploaded files.
- All media URLs must be accessible from the Fly machine.
- `steps` must contain 1 to 5 items.
- The renderer currently allows one active render at a time.
- Long render requests can take minutes.
- For production SaaS, use a job queue and stored output URLs.
- Do not build the frontend assuming the final MP4 is permanently stored by the renderer; it is streamed and deleted internally.

## What OpenClaw Should Generate

OpenClaw can be responsible for:

- Choosing or generating the background video.
- Choosing or generating the music.
- Writing the intro title.
- Writing the CTA text.
- Writing 1 to 5 step titles and subtitles.
- Creating document-card `heading` and `body` text.
- Choosing whether a step should be `none`, `graphics`, `cards`, or `logos`.
- Producing image/logo URLs if using graphics/logos.

The final output OpenClaw should send to the renderer is the JSON payload described above.

## Minimal Frontend Data Model

```ts
type ReelProject = {
  downloadName: string;
  introTitle: string;
  ctaText: string;
  backgroundVideoSrc: string;
  backgroundVideoSrc2?: string;
  backgroundMusicSrc?: string;
  steps: ReelStep[];
};

type ReelStep = {
  title: string;
  subtitle: string;
  visualMode: "none" | "graphics" | "cards" | "logos";
  graphics: string[];
  generatedGraphics?: {
    heading: string;
    body: string;
  }[];
  generatedLogos?: {
    name: string;
    imageUrl?: string;
  }[];
};
```

## Suggested AI Build Prompt

Use this if handing the task to another AI:

```text
Build a SaaS frontend for an existing reel renderer API.

The renderer is deployed at https://openclaw-reel-renderer.fly.dev.
It exposes POST /render-reel and returns video/mp4.
The frontend should let users upload a background video, optionally upload a second background video, optionally upload music, enter an intro title, enter CTA text, and edit 1 to 5 content steps.

Each step has title, subtitle, and a visual mode:
- none: text only
- graphics: user uploads image URLs into graphics[]
- cards: user enters generatedGraphics[] items with heading and body
- logos: user enters generatedLogos[] items with name and optional imageUrl

The app must build this JSON payload:
{
  "downloadName": "...",
  "introTitle": "...",
  "ctaText": "...",
  "backgroundVideoSrc": "...",
  "backgroundVideoSrc2": "... optional",
  "backgroundMusicSrc": "... optional",
  "steps": [...]
}

Important: the renderer accepts URLs, not raw files. For production, uploads should go to object storage first, then those URLs should be passed to the renderer. The renderer streams the MP4 response directly and does not permanently store it. A production SaaS should ideally create render jobs, call the renderer from a backend worker, upload the resulting MP4 to storage, and return a videoUrl.

Start with a frontend that can create/edit the payload, upload/collect media URLs, call the render API, show loading progress, then preview/download the returned MP4.
```
