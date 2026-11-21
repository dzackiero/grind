import { and, desc, eq, gte, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { bestEfforts, RECORD_ACTIVITY_TYPES } from "@grind/core/efforts";
import { extraRunsForLinked, matchActivityGroups } from "@grind/core/matching";
import { decryptSecret, encryptSecret } from "../crypto";
import type { DB } from "../db/client";
import {
  activity,
  activityEffort,
  athleteProfile,
  plan as planTable,
  plannedWorkout,
  wellness,
  workoutActivity,
} from "../db/schema";
import { createIntervalsClient, IntervalsError, type IntervalsApi } from "./client";

/*
 * intervals.icu connection and sync. The API key is stored encrypted; activities and wellness are
 * copied into our tables so pages never wait on intervals.icu.
 */

export type ClientFactory = (apiKey: string, athleteId: string) => IntervalsApi;
const defaultFactory: ClientFactory = (key, id) => createIntervalsClient(key, id);

/** How far back each sync looks */
export const SYNC_DAYS = 60;
/** Activities go back a year, so personal records and weekly totals cover more than the current plan. */
export const ACTIVITY_DAYS = 365;
/** Runs whose streams are fetched per sync. Each is one request; the rest follow on later syncs. */
export const EFFORT_BATCH = 25;

export interface IntervalsStatus {
  connected: boolean;
  athleteName: string | null;
  athleteId: string | null;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
}

export async function getIntervalsStatus(db: DB, userId: string): Promise<IntervalsStatus> {
  const [p] = await db.select().from(athleteProfile).where(eq(athleteProfile.userId, userId));
  return {
    connected: !!p?.intervalsApiKeyEnc,
    athleteName: p?.intervalsAthleteName ?? null,
    athleteId: p?.intervalsAthleteId ?? null,
    lastSyncedAt: p?.lastSyncedAt?.toISOString() ?? null,
    lastSyncError: p?.lastSyncError ?? null,
  };
}

/** Check the key against intervals.icu, then store it encrypted. */
export async function connectIntervals(
  db: DB,
  userId: string,
  apiKey: string,
  athleteId = "",
  factory = defaultFactory,
) {
  const key = apiKey.trim();
  const id = athleteId.trim() || "0";
  const athlete = await factory(key, id).getAthlete();
  const values = {
    intervalsApiKeyEnc: encryptSecret(key),
    intervalsAthleteId: athlete.id,
    intervalsAthleteName: athlete.name,
    lastSyncError: null,
    updatedAt: new Date(),
  };
  await db
    .insert(athleteProfile)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: athleteProfile.userId, set: values });
  return athlete;
}

/** Forget the key and delete synced data. Workouts keep their done status but lose the activity link. */
export async function disconnectIntervals(db: DB, userId: string) {
  await db.transaction(async (tx) => {
    await tx
      .update(athleteProfile)
      .set({
        intervalsApiKeyEnc: null,
        intervalsAthleteId: null,
        intervalsAthleteName: null,
        lastSyncedAt: null,
        lastSyncError: null,
        updatedAt: new Date(),
      })
      .where(eq(athleteProfile.userId, userId));
    await tx
      .update(plannedWorkout)
      .set({ activityId: null })
      .where(eq(plannedWorkout.userId, userId));
    await tx.delete(activity).where(eq(activity.userId, userId));
    await tx.delete(wellness).where(eq(wellness.userId, userId));
  });
}

export interface SyncResult {
  activities: number;
  wellnessDays: number;
  matched: number;
  /** Runs whose personal-record candidates were worked out this time */
  recordsChecked: number;
  /** Runs still waiting for that; they are picked up by the next sync */
  recordsPending: number;
  oldest: string;
  newest: string;
}

function shiftDate(iso: string, days: number) {
  return new Date(Date.parse(iso + "T00:00:00Z") + days * 86_400_000).toISOString().slice(0, 10);
}

/** Pull the last SYNC_DAYS of activities and wellness, then match runs to planned workouts. */
export async function syncIntervals(
  db: DB,
  userId: string,
  today: string,
  factory = defaultFactory,
): Promise<SyncResult> {
  const [profile] = await db.select().from(athleteProfile).where(eq(athleteProfile.userId, userId));
  if (!profile?.intervalsApiKeyEnc)
    throw new IntervalsError("Connect intervals.icu in Settings first.", 400);

  const client = factory(
    decryptSecret(profile.intervalsApiKeyEnc),
    profile.intervalsAthleteId ?? "0",
  );
  const oldest = shiftDate(today, -SYNC_DAYS);
  const activityOldest = shiftDate(today, -ACTIVITY_DAYS);
  // Include tomorrow: intervals.icu dates are the athlete's local dates, which can be ahead of ours
  const newest = shiftDate(today, 1);

  try {
    const [acts, well] = await Promise.all([
      client.listActivities(activityOldest, newest),
      client.listWellness(oldest, newest),
    ]);

    await db.transaction(async (tx) => {
      for (const a of acts) {
        const row = {
          userId,
          id: a.id,
          date: a.start_date_local.slice(0, 10),
          startLocal: a.start_date_local,
          type: a.type ?? "Other",
          name: a.name ?? null,
          distanceM: a.distance ?? null,
          movingTimeSec: a.moving_time != null ? Math.round(a.moving_time) : null,
          elapsedTimeSec: a.elapsed_time != null ? Math.round(a.elapsed_time) : null,
          avgHr: a.average_heartrate ?? null,
          maxHr: a.max_heartrate ?? null,
          trainingLoad: a.icu_training_load ?? null,
          elevationGainM: a.total_elevation_gain ?? null,
          raw: a as Record<string, unknown>,
          syncedAt: new Date(),
        };
        await tx
          .insert(activity)
          .values(row)
          .onConflictDoUpdate({ target: [activity.userId, activity.id], set: row });
      }
      for (const w of well) {
        const row = {
          userId,
          date: w.id,
          restingHr: w.restingHR ?? null,
          hrv: w.hrv ?? null,
          sleepSecs: w.sleepSecs != null ? Math.round(w.sleepSecs) : null,
          sleepScore: w.sleepScore ?? null,
          readiness: w.readiness ?? null,
          weightKg: w.weight ?? null,
          ctl: w.ctl ?? null,
          atl: w.atl ?? null,
          raw: w as Record<string, unknown>,
          syncedAt: new Date(),
        };
        await tx
          .insert(wellness)
          .values(row)
          .onConflictDoUpdate({ target: [wellness.userId, wellness.date], set: row });
      }
    });

    const matched = await matchActivePlan(db, userId, oldest, newest);
    await db
      .update(athleteProfile)
      .set({ lastSyncedAt: new Date(), lastSyncError: null })
      .where(eq(athleteProfile.userId, userId));
    // Records come from run streams; a failure there must not fail the sync that already saved everything else
    const efforts = await computeEfforts(db, userId, client).catch(() => ({
      processed: 0,
      pending: 0,
    }));
    return {
      activities: acts.length,
      wellnessDays: well.length,
      matched,
      oldest,
      newest,
      recordsChecked: efforts.processed,
      recordsPending: efforts.pending,
    };
  } catch (error) {
    const message =
      error instanceof IntervalsError ? error.message : "Sync failed. Try again in a moment.";
    await db
      .update(athleteProfile)
      .set({ lastSyncError: message })
      .where(eq(athleteProfile.userId, userId));
    throw error;
  }
}

/**
 * Work out best efforts for runs that haven't been looked at yet, newest first, up to EFFORT_BATCH per call.
 * Short runs and treadmill runs are skipped. If intervals.icu is busy (rate limit, outage) it stops and tries
 * again next sync; a run with no usable stream is marked done so it isn't fetched forever.
 */
export async function computeEfforts(
  db: DB,
  userId: string,
  client: IntervalsApi,
  limit = EFFORT_BATCH,
) {
  const eligible = and(
    eq(activity.userId, userId),
    isNull(activity.effortsAt),
    inArray(activity.type, [...RECORD_ACTIVITY_TYPES]),
    gte(activity.distanceM, 1000),
  );
  const batch = await db
    .select({ id: activity.id })
    .from(activity)
    .where(eligible)
    .orderBy(desc(activity.startLocal))
    .limit(limit);

  let processed = 0;
  for (const { id } of batch) {
    try {
      const streams = await client.getActivityStreams(id);
      const efforts = streams ? bestEfforts(streams.time, streams.distance) : {};
      await db.transaction(async (tx) => {
        await tx
          .delete(activityEffort)
          .where(and(eq(activityEffort.userId, userId), eq(activityEffort.activityId, id)));
        const rows = Object.entries(efforts).map(([key, seconds]) => ({
          userId,
          activityId: id,
          key,
          seconds,
        }));
        if (rows.length) await tx.insert(activityEffort).values(rows);
        await tx
          .update(activity)
          .set({ effortsAt: new Date() })
          .where(and(eq(activity.userId, userId), eq(activity.id, id)));
      });
      processed++;
    } catch (error) {
      const temporary =
        error instanceof IntervalsError &&
        (error.status === 0 || error.status === 429 || error.status >= 500);
      if (temporary) break;
      await db
        .update(activity)
        .set({ effortsAt: new Date() })
        .where(and(eq(activity.userId, userId), eq(activity.id, id)));
    }
  }

  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(activity)
    .where(eligible);
  return { processed, pending: n };
}

/** Link activities to the active plan's workouts and mark them done. Returns how many new links were made. */
export async function matchActivePlan(
  db: DB,
  userId: string,
  oldest: string,
  newest: string,
): Promise<number> {
  const [active] = await db
    .select({ id: planTable.id })
    .from(planTable)
    .where(and(eq(planTable.userId, userId), eq(planTable.status, "active")));
  if (!active) return 0;

  const planned = await db
    .select({
      key: plannedWorkout.workoutKey,
      date: plannedWorkout.date,
      kind: plannedWorkout.kind,
      distanceKm: plannedWorkout.distanceKm,
      status: plannedWorkout.status,
      activityId: plannedWorkout.activityId,
    })
    .from(plannedWorkout)
    .where(
      and(
        eq(plannedWorkout.planId, active.id),
        gte(plannedWorkout.date, oldest),
        lte(plannedWorkout.date, newest),
      ),
    );
  const inRange = await db
    .select({
      id: activity.id,
      date: activity.date,
      type: activity.type,
      distanceM: activity.distanceM,
      startLocal: activity.startLocal,
    })
    .from(activity)
    .where(
      and(
        eq(activity.userId, userId),
        gte(activity.date, shiftDate(oldest, -1)),
        lte(activity.date, shiftDate(newest, 1)),
      ),
    );
  // Activities already assigned to a workout or a historical session are not available for matching
  const claimed = inRange.length
    ? await db
        .select({ id: workoutActivity.activityId })
        .from(workoutActivity)
        .where(
          and(
            eq(workoutActivity.userId, userId),
            inArray(
              workoutActivity.activityId,
              inRange.map((a) => a.id),
            ),
          ),
        )
    : [];
  const taken = new Set(claimed.map((c) => c.id));
  for (const p of planned) if (p.activityId) taken.add(p.activityId);
  const acts = inRange.filter((a) => !taken.has(a.id));

  const targets = new Map(
    (
      await db
        .select({ id: plannedWorkout.id, key: plannedWorkout.workoutKey })
        .from(plannedWorkout)
        .where(eq(plannedWorkout.planId, active.id))
    ).map((r) => [r.key, r.id]),
  );
  const link = async (key: string, ids: string[]) => {
    const target = targets.get(key);
    if (target)
      await db
        .insert(workoutActivity)
        .values(ids.map((activityId) => ({ userId, activityId, plannedWorkoutId: target })))
        .onConflictDoNothing();
  };

  const groups = matchActivityGroups(planned, acts);
  for (const [key, ids] of groups) {
    const first = acts.find((x) => x.id === ids[0])!;
    const p = planned.find((x) => x.key === key)!;
    await link(key, ids);
    await db
      .update(plannedWorkout)
      .set({
        activityId: ids[0],
        // A manual "done" keeps its time; otherwise the earliest activity's start is when it was done
        ...(p.status === "planned"
          ? {
              status: "completed" as const,
              completedAt: new Date(
                ids.map((id) => acts.find((x) => x.id === id)!.startLocal).sort()[0] ??
                  first.startLocal,
              ),
            }
          : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(plannedWorkout.planId, active.id), eq(plannedWorkout.workoutKey, key)));
  }
  // A second run recorded after the first one was matched joins the same workout
  const grouped = new Set([...groups.values()].flat());
  for (const [key, ids] of extraRunsForLinked(
    planned,
    acts.filter((a) => !grouped.has(a.id)),
  ))
    await link(key, ids);
  return groups.size;
}

/** Synced activity details for a workout, if one is linked. */
export async function getActivity(db: DB, userId: string, id: string) {
  const [row] = await db
    .select()
    .from(activity)
    .where(and(eq(activity.userId, userId), eq(activity.id, id)));
  return row ?? null;
}

export async function getActivities(db: DB, userId: string, ids: string[]) {
  if (!ids.length) return [];
  return db
    .select()
    .from(activity)
    .where(and(eq(activity.userId, userId), inArray(activity.id, ids)));
}

/** Synced activities between two dates (inclusive), newest first. */
export async function listActivitiesBetween(db: DB, userId: string, from: string, to: string) {
  return db
    .select()
    .from(activity)
    .where(and(eq(activity.userId, userId), gte(activity.date, from), lte(activity.date, to)))
    .orderBy(desc(activity.startLocal));
}

/** Daily wellness between two dates (inclusive), newest first. */
export async function listWellnessBetween(db: DB, userId: string, from: string, to: string) {
  return db
    .select()
    .from(wellness)
    .where(and(eq(wellness.userId, userId), gte(wellness.date, from), lte(wellness.date, to)))
    .orderBy(desc(wellness.date));
}

/** Latest wellness up to a date, plus the 7-day HRV and resting HR averages before it for context. */
export async function getWellnessSummary(db: DB, userId: string, today: string) {
  const rows = await db
    .select()
    .from(wellness)
    .where(
      and(
        eq(wellness.userId, userId),
        lte(wellness.date, today),
        gte(wellness.date, shiftDate(today, -8)),
      ),
    )
    .orderBy(desc(wellness.date));
  const latest =
    rows.find((r) => r.hrv != null || r.restingHr != null || r.sleepSecs != null) ?? null;
  if (!latest) return null;
  const prior = rows.filter((r) => r.date < latest.date);
  const avg = (vals: (number | null)[]) => {
    const v = vals.filter((x): x is number => x != null);
    return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
  };
  return {
    date: latest.date,
    hrv: latest.hrv,
    restingHr: latest.restingHr,
    sleepSecs: latest.sleepSecs,
    sleepScore: latest.sleepScore,
    ctl: latest.ctl,
    atl: latest.atl,
    hrvBaseline: avg(prior.map((r) => r.hrv)),
    restingHrBaseline: avg(prior.map((r) => r.restingHr)),
  };
}

/** Distinct activity ids already linked, for counting in Settings. */
export async function countSynced(db: DB, userId: string) {
  const [a] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(activity)
    .where(eq(activity.userId, userId));
  const [w] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(wellness)
    .where(eq(wellness.userId, userId));
  const [m] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(plannedWorkout)
    .where(and(eq(plannedWorkout.userId, userId), isNotNull(plannedWorkout.activityId)));
  return { activities: a.n, wellnessDays: w.n, matched: m.n };
}
