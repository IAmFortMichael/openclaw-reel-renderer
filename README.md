# OpenClaw Reel Renderer

Standalone render-only service for the reel format.

This service does not generate prompts, scripts, or videos. It expects an upstream system such as OpenClaw to provide:

- the intro title
- the CTA text
- the ordered reel steps
- the background video URL
- optional second background clip, music, graphics, document cards, or logo clusters

It renders the final reel MP4 and returns the video directly.

## Run

```bash
cd openclaw-reel-renderer
npm install
npm run build
npm start
```

Default port: `3000`

Health check:

```bash
curl http://localhost:3000/health
```

## Render Request

`POST /render-reel`

Content type: `application/json`

Response type: `video/mp4`

Example:

```json
{
  "downloadName": "client-system-reel",
  "introTitle": "How I onboard premium clients",
  "ctaText": "Comment \"FREEGUIDE\" for the breakdown",
  "backgroundVideoSrc": "https://example.com/background.mp4",
  "steps": [
    {
      "title": "The contract sets your power",
      "subtitle": "Clients test you before they trust you",
      "graphics": ["https://example.com/graphic-1.png"]
    },
    {
      "title": "Payment before work starts",
      "subtitle": "Protect your time from day one"
    }
  ]
}
```

## Step Rules

- `introTitle`, `ctaText`, and `backgroundVideoSrc` are required.
- `steps` must contain between 1 and 5 items.
- Steps are renumbered automatically from `1` upward.
- Each step can render one of:
  - `graphics`
  - `generatedGraphics`
  - `generatedLogos`
  - plain text only
- For `generatedLogos`, either `imageUrl` or `logoUrl` is accepted on each logo object. The renderer normalizes both to the same field internally.

## Deploy

```bash
docker build -t openclaw-reel-renderer openclaw-reel-renderer
```

## Notes

- This service is intentionally renderer-only.
- If you want hosted output URLs instead of a direct MP4 response, add an upload step after render completion.
