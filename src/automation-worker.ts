import type { Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";
import { renderReelToBuffer } from "./render-reel.js";

const ZERNIO_BASE = "https://zernio.com/api/v1";
const WORKER_SECRET = process.env.REEL_WORKER_SECRET || process.env.CRON_SECRET || "";
const TRANSIENT_REEL_RETRY_MS = 5 * 60 * 1000;

let supabaseClient: any = null;

const activeJobs = new Set<string>();

const asText = (value: unknown) => String(value || "").trim();

function getSupabase() {
  if (supabaseClient) return supabaseClient;
  const url = process.env.SUPABASE_URL || "";
  const serviceKey = process.env.SUPABASE_SERVICE_KEY || "";
  if (!url || !serviceKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_KEY");
  }
  supabaseClient = createClient(url, serviceKey);
  return supabaseClient;
}

function bearerToken(req: Request) {
  const raw = req.headers.authorization;
  return typeof raw === "string" && raw.startsWith("Bearer ") ? raw.slice("Bearer ".length) : "";
}

function nextDailyRun(from = new Date()) {
  const next = new Date(from);
  next.setUTCDate(next.getUTCDate() + 1);
  next.setUTCHours(13, 0, 0, 0);
  return next.toISOString();
}

function asTextArray(value: unknown) {
  return Array.isArray(value) ? Array.from(new Set(value.map(asText).filter(Boolean))) : [];
}

function pickRandom(values: string[]) {
  if (values.length === 0) return "";
  return values[Math.floor(Math.random() * values.length)];
}

function stagePatch(automation: any, stage: string, message: string) {
  return {
    schedule_config: {
      ...(automation.schedule_config || {}),
      automationStage: {
        stage,
        message,
        updatedAt: new Date().toISOString(),
      },
    },
    last_error: stage === "failed" ? message : null,
    updated_at: new Date().toISOString(),
  };
}

async function updateStage(automation: any, stage: string, message: string) {
  const supabase = getSupabase();
  await supabase
    .from("reel_automations")
    .update(stagePatch(automation, stage, message))
    .eq("id", automation.id);
  automation.schedule_config = stagePatch(automation, stage, message).schedule_config;
}

function renderPayloadFromAutomation(automation: any, idea: any) {
  const media = automation.media_config || {};
  const backgroundVideoSrc = pickRandom(asTextArray(media.backgroundVideoPool)) || asText(media.backgroundVideoSrc);
  const backgroundMusicSrc = pickRandom(asTextArray(media.backgroundMusicPool)) || asText(media.backgroundMusicSrc);
  if (!backgroundVideoSrc) throw new Error("Automation is missing a background video");

  const steps = (idea.steps || [])
    .slice(0, 5)
    .map((step: any, index: number) => ({
      number: String(index + 1),
      title: asText(step.title),
      subtitle: asText(step.subtitle),
      visualMode: step.visualMode === "cards" ? "cards" : "none",
      graphics: [],
      ...(Array.isArray(step.generatedGraphics) && step.generatedGraphics.length > 0
        ? {
            generatedGraphics: step.generatedGraphics
              .map((card: any) => ({ heading: asText(card.heading), body: asText(card.body) }))
              .filter((card: any) => card.heading || card.body)
              .slice(0, 3),
          }
        : {}),
    }))
    .filter((step: any) => step.title && step.subtitle);

  if (steps.length === 0) throw new Error("Generated reel idea had no renderable steps");

  return {
    downloadName: asText(idea.downloadName) || `daily-reel-${new Date().toISOString().slice(0, 10)}`,
    introTitle: asText(idea.introTitle),
    ctaText: asText(idea.ctaText),
    backgroundVideoSrc,
    ...(media.backgroundVideoSrc2 ? { backgroundVideoSrc2: asText(media.backgroundVideoSrc2) } : {}),
    ...(backgroundMusicSrc ? { backgroundMusicSrc } : {}),
    steps,
  };
}

async function renderAutomatedReel(payload: any) {
  try {
    const result = await renderReelToBuffer(payload, crypto.randomUUID());
    return result.buffer;
  } catch (error: any) {
    if (error?.name === "AbortError") throw new Error("Renderer timed out after 15 minutes");
    if (error?.message === "fetch failed") throw new Error("Renderer could not fetch one of the video or music assets");
    throw error;
  }
}

async function uploadRenderedAutomationVideo(fileBuffer: Buffer, fileName: string, automation: any, group: any) {
  const supabase = getSupabase();
  const batchId = crypto.randomUUID();
  const storagePath = `${automation.user_id}/${batchId}/${fileName}`;
  const { error: storageErr } = await supabase.storage
    .from("scheduled-videos")
    .upload(storagePath, fileBuffer, { contentType: "video/mp4", upsert: false });
  if (storageErr) throw new Error(`Storage upload failed: ${storageErr.message}`);

  const zernioMember = (group.posting_group_members || []).find((member: any) => member.zernio_accounts?.api_key);
  if (zernioMember?.zernio_accounts?.api_key) {
    const presignRes = await fetch(`${ZERNIO_BASE}/media/presign`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${zernioMember.zernio_accounts.api_key}`,
        "x-request-id": crypto.randomUUID(),
      },
      body: JSON.stringify({ filename: fileName, contentType: "video/mp4" }),
    });
    const presignData: any = await presignRes.json();
    if (!presignRes.ok) throw new Error(presignData.error || presignData.message || "Upload authorization failed");
    const uploadBody = new ArrayBuffer(fileBuffer.byteLength);
    new Uint8Array(uploadBody).set(fileBuffer);
    const uploadRes = await fetch(presignData.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": "video/mp4" },
      body: uploadBody,
    });
    if (!uploadRes.ok) throw new Error("Publisher media upload failed");
    return { batchId, storagePath, publicUrl: presignData.publicUrl };
  }

  const { data: signed, error: signedErr } = await supabase.storage
    .from("scheduled-videos")
    .createSignedUrl(storagePath, 60 * 60 * 24 * 30);
  if (signedErr || !signed?.signedUrl) throw new Error("Failed to create signed video URL");
  return { batchId, storagePath, publicUrl: signed.signedUrl };
}

async function runAutomationJob(automationId: string, idea: any) {
  if (activeJobs.has(automationId)) return;
  activeJobs.add(automationId);
  const supabase = getSupabase();

  const { data: automation, error: automationError } = await supabase
    .from("reel_automations")
    .select("*")
    .eq("id", automationId)
    .single();
  if (automationError || !automation) {
    activeJobs.delete(automationId);
    throw new Error("Automation not found");
  }

  try {
    await updateStage(automation, "rendering", "Rendering the centralized reel idea");
    const { data: group, error: groupErr } = await supabase
      .from("posting_groups")
      .select("*, posting_group_members(id, account_id, meta_account_id, account_source, sort_order, zernio_accounts(*), meta_accounts(*))")
      .eq("id", automation.posting_group_id)
      .single();
    if (groupErr || !group) throw new Error("Posting set not found");

    const members = (group.posting_group_members || []).filter((member: any) => member.zernio_accounts || member.meta_accounts);
    if (members.length === 0) throw new Error("Posting set has no connected accounts");

    const renderPayload = renderPayloadFromAutomation(automation, idea);

    await updateStage(automation, "rendering", "Rendering the MP4 on Fly");
    const fileBuffer = await renderAutomatedReel(renderPayload);
    const fileName = `${renderPayload.downloadName}.mp4`.replace(/[^a-zA-Z0-9._-]/g, "-");

    await updateStage(automation, "uploading", "Uploading the rendered video");
    const upload = await uploadRenderedAutomationVideo(fileBuffer, fileName, automation, group);
    const caption = asText(idea.caption) || asText(automation.schedule_config?.fallbackCaption) || renderPayload.ctaText || renderPayload.introTitle;
    const scheduledAt = new Date().toISOString();

    const rows = members.map((member: any) => ({
      video_batch_id: upload.batchId,
      video_storage_path: upload.storagePath,
      video_name: fileName,
      file_size: fileBuffer.byteLength,
      caption,
      zernio_public_url: upload.publicUrl,
      account_source: member.account_source === "meta" || member.meta_account_id ? "meta" : "zernio",
      account_id: member.zernio_accounts?.id || null,
      meta_account_id: member.meta_accounts?.id || null,
      group_id: group.id,
      user_id: automation.user_id,
      organization_id: automation.organization_id,
      scheduled_at: scheduledAt,
    }));

    await updateStage(automation, "scheduling", "Adding posts to the publishing queue");
    const { error: insertErr } = await supabase.from("scheduled_posts").insert(rows);
    if (insertErr) throw new Error(`Schedule insert failed: ${insertErr.message}`);

    await supabase
      .from("reel_automations")
      .update({
        ...stagePatch(automation, "scheduled", `Queued ${rows.length} post${rows.length === 1 ? "" : "s"}`),
        last_run_at: new Date().toISOString(),
        next_run_at: nextDailyRun(),
        status: "active",
      })
      .eq("id", automation.id);
  } catch (error: any) {
    const retrySoon = Boolean(error?.retrySoon);
    const message = error?.message || "Automation failed";
    await supabase
      .from("reel_automations")
      .update({
        ...stagePatch(automation, "failed", message),
        next_run_at: retrySoon ? new Date(Date.now() + TRANSIENT_REEL_RETRY_MS).toISOString() : nextDailyRun(),
        status: retrySoon ? "active" : automation.status,
      })
      .eq("id", automation.id);
  } finally {
    activeJobs.delete(automationId);
  }
}

export async function processReelAutomationHandler(req: Request, res: Response) {
  if (!WORKER_SECRET || bearerToken(req) !== WORKER_SECRET) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const automationId = asText(req.body?.automationId);
  if (!automationId) return res.status(400).json({ error: "Missing automationId" });
  const idea = req.body?.idea;
  if (!idea?.introTitle || !Array.isArray(idea?.steps)) {
    return res.status(400).json({ error: "Missing centralized reel idea" });
  }

  if (activeJobs.has(automationId)) {
    return res.status(202).json({ accepted: true, automationId, alreadyRunning: true });
  }

  void runAutomationJob(automationId, idea).catch((error) => {
    console.error("[openclaw-reel-renderer] automation worker failed:", error);
  });

  return res.status(202).json({ accepted: true, automationId });
}
