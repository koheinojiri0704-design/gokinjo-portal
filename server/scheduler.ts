import cron from "node-cron";
import { runDailyPipeline } from "../jobs/run-daily.ts";
import { fetchAndSaveCrimeStats } from "../jobs/fetch-police-stats.ts";
import { dispatchPendingPushNotifications } from "./push.ts";
import { loadAlerts, loadCoupleState, loadEvents, loadOpenings } from "./store.ts";

let started = false;

export function startSchedulers(): void {
  if (started) return;
  started = true;

  const runDailyAndNotify = async () => {
    try {
      const summary = await runDailyPipeline(new Date());
      if (summary.meta.newEventsCount > 0 || summary.alertsCount > 0) {
        const state = loadCoupleState();
        await dispatchPendingPushNotifications({
          alerts: loadAlerts(),
          events: loadEvents(),
          openings: loadOpenings(),
          settings: state.notifications
        });
      }
    } catch (err) {
      console.error("[scheduler] daily pipeline error:", err);
    }
  };

  // ロンドン時間 08:00 と 08:25 に日次パイプラインを実行し、08:31 までに当日分を確実に反映する
  cron.schedule("0 8 * * *", runDailyAndNotify, { timezone: "Europe/London" });
  cron.schedule("25 8 * * *", runDailyAndNotify, { timezone: "Europe/London" });

  // 毎月1日 09:00（ロンドン時間）に Police.uk 治安統計を自動確認・更新する
  cron.schedule(
    "0 9 1 * *",
    async () => {
      try {
        await fetchAndSaveCrimeStats(new Date());
      } catch (err) {
        console.error("[scheduler] monthly police stats error:", err);
      }
    },
    { timezone: "Europe/London" }
  );

  console.log("[scheduler] London-time cron jobs scheduled (08:00 & 08:25 daily, 09:00 1st monthly)");
}
