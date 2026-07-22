import type { Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";
import { renderReelToBuffer } from "./render-reel.js";
import crypto from "crypto";

const WORKER_SECRET = process.env.REEL_WORKER_SECRET || process.env.CRON_SECRET || "";

let supabaseClient: any = null;

function getSupabase() {
  if (supabaseClient) return supabaseClient;
  const url = process.env.SUPABASE_URL || "";
  const serviceKey = process.env.SUPABASE_SERVICE_KEY || "";
  if (!url || !serviceKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_KEY");
  }
  supabaseClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return supabaseClient;
}

function bearerToken(req: Request) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return null;
  return auth.substring(7);
}

async function setStage(supabase: any, runId: string, itemId: string, lockToken: string, stage: string, metadata: any) {
  const { error } = await supabase.from("reel_automation_run_items").update({
    stage,
    metadata,
    updated_at: new Date().toISOString()
  }).eq("id", itemId).eq("lock_token", lockToken);

  if (error) throw new Error(`Could not update stage to ${stage}: ${error.message}`);
}

async function uploadRenderedAutomationVideo(supabase: any, videoBuffer: Buffer, fileName: string, automation: any) {
  const batchId = crypto.randomUUID();
  const storagePath = `${automation.user_id}/${automation.organization_id}/${automation.id}/${batchId}/${fileName}`;
  const { error } = await supabase.storage.from('scheduled-videos').upload(storagePath, videoBuffer, {
    contentType: 'video/mp4',
    cacheControl: '3600',
    upsert: true,
  });
  if (error) throw new Error(`Could not upload video: ${error.message}`);
  const { data: publicData } = supabase.storage.from('scheduled-videos').getPublicUrl(storagePath);
  return { batchId, storagePath, publicUrl: publicData.publicUrl };
}

async function runAsyncRenderJob(body: any) {
  const { run, item, lockToken, idea, automation, destination, renderPayload } = body;
  let metadata = body.metadata || {};
  const supabase = getSupabase();
  let stage = 'rendering';

  try {
    // 1. Render Video
    await setStage(supabase, run.id, item.id, lockToken, stage, metadata);
    console.log(`[runAsyncRenderJob] Rendering video for item ${item.id}`);
    const { buffer: videoBuffer } = await renderReelToBuffer(renderPayload);

    // 2. Upload Video
    stage = 'uploading';
    await setStage(supabase, run.id, item.id, lockToken, stage, metadata);
    console.log(`[runAsyncRenderJob] Uploading video for item ${item.id}`);
    const fileName = renderPayload.downloadName.endsWith('.mp4') ? renderPayload.downloadName : `${renderPayload.downloadName}.mp4`;
    const { batchId, storagePath, publicUrl } = await uploadRenderedAutomationVideo(supabase, videoBuffer, fileName, automation);

    // 3. Schedule Post
    stage = 'queueing';
    await setStage(supabase, run.id, item.id, lockToken, stage, metadata);

    const scheduledAt = new Date();
    if (run.publish_mode !== 'immediate') {
      scheduledAt.setUTCHours(13, 0, 0, 0);
      if (scheduledAt < new Date()) scheduledAt.setUTCDate(scheduledAt.getUTCDate() + 1);
    }

    const rows = (destination.posting_group_members || []).map((member: any) => ({
      video_batch_id: batchId,
      video_storage_path: storagePath,
      video_name: fileName,
      file_size: videoBuffer.byteLength,
      caption: idea.caption || automation.schedule_config?.fallbackCaption || '',
      zernio_public_url: publicUrl,
      account_source: member.account_source || (member.zernio_accounts ? 'zernio' : 'meta'),
      account_id: member.zernio_accounts?.id || null,
      meta_account_id: member.meta_accounts?.id || null,
      group_id: destination.id,
      user_id: automation.user_id,
      organization_id: automation.organization_id,
      scheduled_at: scheduledAt.toISOString(),
      automation_id: automation.id,
      reel_run_item_id: item.id
    }));

    if (rows.length > 0) {
      const { error: insertError } = await supabase.from('scheduled_posts').insert(rows);
      if (insertError) throw insertError;
    }

    // 4. Finish item
    const now = new Date().toISOString();
    await supabase.from('reel_automation_run_items').update({
      status: 'completed', stage: 'complete', lock_token: null, locked_at: null,
      batch_id: batchId, scheduled_count: rows.length, completed_at: now, updated_at: now
    }).eq('id', item.id).eq('lock_token', lockToken);

    // 5. Check if run is complete
    const { data: items } = await supabase.from('reel_automation_run_items').select('status').eq('run_id', run.id);
    const completedCount = (items || []).filter((v: any) => v.status === 'completed').length;
    const isComplete = completedCount === Number(run.requested_set_count);

    await supabase.from('reel_automation_runs').update({
      status: isComplete ? 'completed' : 'queued',
      completed_at: isComplete ? now : null,
      updated_at: now
    }).eq('id', run.id);

    if (isComplete) {
      await supabase.from('reel_automations').update({
        last_run_at: now,
        last_error: null,
        updated_at: now
      }).eq('id', automation.id);
    }

    // 6. Kick Vercel worker to process next item instantly
    if (!isComplete) {
      const baseUrl = process.env.VERCEL_BACKEND_URL || 'https://deploypanther.com';
      fetch(`${baseUrl}/api/reel-cron`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${WORKER_SECRET}` }
      }).catch(err => console.error(`[runAsyncRenderJob] Failed to kick vercel cron:`, err));
    }

    console.log(`[runAsyncRenderJob] Successfully completed item ${item.id}`);
  } catch (error: any) {
    console.error(`[runAsyncRenderJob] Error for item ${item.id}:`, error);
    const now = new Date().toISOString();
    await supabase.from('reel_automation_run_items').update({
      status: 'failed',
      error_stage: stage,
      error_message: error?.message || 'Renderer threw an error',
      updated_at: now
    }).eq('id', item.id).eq('lock_token', lockToken);
  }
}

export async function processReelRunItemHandler(req: Request, res: Response) {
  if (!WORKER_SECRET || bearerToken(req) !== WORKER_SECRET) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const runId = req.body?.run?.id;
  const itemId = req.body?.item?.id;
  if (!runId || !itemId) return res.status(400).json({ error: "Missing run/item payload" });

  void runAsyncRenderJob(req.body).catch((error) => {
    console.error("[openclaw-reel-renderer] async render worker failed globally:", error);
  });

  return res.status(202).json({ accepted: true, itemId });
}
