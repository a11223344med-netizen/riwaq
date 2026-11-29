
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const MAX_ATTEMPTS = 5;

Deno.serve(async (req) => {
  const cronSecret = Deno.env.get('CRON_SECRET');

  if (!cronSecret || req.headers.get('x-cron-secret') !== cronSecret) {
    return new Response('forbidden', { status: 403 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const vapidPublic = Deno.env.get('VAPID_PUBLIC');
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE');
  const vapidSubject = Deno.env.get('VAPID_SUBJECT');

  if (!supabaseUrl || !serviceRoleKey || !vapidPublic || !vapidPrivate || !vapidSubject) {
    return new Response('Missing server configuration', { status: 500 });
  }

  const sb = createClient(supabaseUrl, serviceRoleKey);

  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

  const { data: jobs, error: claimError } =
    await sb.rpc('claim_push_jobs');

  if (claimError) {
    console.error('Claim error:', claimError.message);
    return new Response('Failed to claim jobs', { status: 500 });
  }

  let delivered = 0;
  let failed = 0;
  let dead = 0;

  for (const job of jobs ?? []) {
    const { data: subs, error: subsError } = await sb
      .from('push_subscriptions')
      .select('endpoint,p256dh,auth')
      .eq('user_id', job.user_id);

    if (subsError) {
      failed++;
      await sb.from('push_jobs').update({
        locked_at: null,
        last_error: subsError.message
      }).eq('id', job.id).eq('sent', false);
      continue;
    }

    if (!subs || subs.length === 0) {
      await sb.from('push_jobs').update({
        sent: true,
        locked_at: null,
        last_error: 'No active subscriptions'
      }).eq('id', job.id).eq('sent', false);
      continue;
    }

    let allDelivered = true;
    const errors: string[] = [];

    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth }
          },
          JSON.stringify({
            title: job.title,
            body: job.body,
            tag: job.tag,
            data: job.data
          })
        );

        delivered++;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;

        if (status === 404 || status === 410) {
          const { error: deleteError } = await sb
            .from('push_subscriptions')
            .delete()
            .eq('endpoint', sub.endpoint);

          if (!deleteError) dead++;
          else errors.push(deleteError.message);
        } else {
          allDelivered = false;
          errors.push(`HTTP ${status ?? 'unknown'}: ${String(error)}`);
        }
      }
    }

    if (allDelivered) {
      const { error } = await sb
        .from('push_jobs')
        .update({
          sent: true,
          locked_at: null,
          last_error: null
        })
        .eq('id', job.id)
        .eq('sent', false);

      if (error) {
        failed++;
        console.error('Mark sent error:', error.message);
      }
    } else {
      failed++;

      const { error } = await sb
        .from('push_jobs')
        .update({
          locked_at: null,
          last_error: errors.join(' | ').slice(0, 2000)
        })
        .eq('id', job.id)
        .eq('sent', false);

      if (error) console.error('Retry update error:', error.message);
    }
  }

  const { error: cleanupError } = await sb
    .from('push_jobs')
    .delete()
    .eq('sent', true)
    .lt('send_at', new Date(Date.now() - 2 * 86400000).toISOString());

  if (cleanupError) {
    console.error('Cleanup error:', cleanupError.message);
  }

  return new Response(
    JSON.stringify({
      jobs: jobs?.length ?? 0,
      delivered,
      failed,
      dead
    }),
    { headers: { 'content-type': 'application/json' } }
  );
});
