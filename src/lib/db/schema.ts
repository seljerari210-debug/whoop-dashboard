import {
  pgTable,
  text,
  integer,
  bigint,
  real,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

// Single-user app: one row holding the WHOOP OAuth tokens.
export const whoopTokens = pgTable("whoop_tokens", {
  id: integer("id").primaryKey().default(1),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
  scope: text("scope"),
  whoopUserId: text("whoop_user_id"),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull(),
});

export const cycles = pgTable("cycles", {
  id: bigint("id", { mode: "number" }).primaryKey(),
  start: timestamp("start", { withTimezone: true, mode: "string" }).notNull(),
  end: timestamp("end", { withTimezone: true, mode: "string" }),
  timezoneOffset: text("timezone_offset"),
  scoreState: text("score_state"),
  strain: real("strain"),
  kilojoule: real("kilojoule"),
  avgHeartRate: integer("avg_heart_rate"),
  maxHeartRate: integer("max_heart_rate"),
  raw: jsonb("raw"),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
});

export const recoveries = pgTable("recoveries", {
  cycleId: bigint("cycle_id", { mode: "number" }).primaryKey(),
  sleepId: text("sleep_id"),
  scoreState: text("score_state"),
  userCalibrating: boolean("user_calibrating"),
  recoveryScore: real("recovery_score"),
  restingHeartRate: real("resting_heart_rate"),
  hrvRmssdMilli: real("hrv_rmssd_milli"),
  spo2Percentage: real("spo2_percentage"),
  skinTempCelsius: real("skin_temp_celsius"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
  raw: jsonb("raw"),
});

export const sleeps = pgTable("sleeps", {
  id: text("id").primaryKey(), // UUID in WHOOP API v2
  start: timestamp("start", { withTimezone: true, mode: "string" }).notNull(),
  end: timestamp("end", { withTimezone: true, mode: "string" }).notNull(),
  timezoneOffset: text("timezone_offset"),
  nap: boolean("nap"),
  scoreState: text("score_state"),
  performancePct: real("performance_pct"),
  consistencyPct: real("consistency_pct"),
  efficiencyPct: real("efficiency_pct"),
  respiratoryRate: real("respiratory_rate"),
  totalInBedMilli: bigint("total_in_bed_milli", { mode: "number" }),
  totalAwakeMilli: bigint("total_awake_milli", { mode: "number" }),
  totalLightMilli: bigint("total_light_milli", { mode: "number" }),
  totalSwsMilli: bigint("total_sws_milli", { mode: "number" }),
  totalRemMilli: bigint("total_rem_milli", { mode: "number" }),
  sleepNeededMilli: bigint("sleep_needed_milli", { mode: "number" }),
  disturbanceCount: integer("disturbance_count"),
  raw: jsonb("raw"),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
});

export const workouts = pgTable("workouts", {
  id: text("id").primaryKey(), // UUID in WHOOP API v2
  start: timestamp("start", { withTimezone: true, mode: "string" }).notNull(),
  end: timestamp("end", { withTimezone: true, mode: "string" }).notNull(),
  timezoneOffset: text("timezone_offset"),
  sportName: text("sport_name"),
  scoreState: text("score_state"),
  strain: real("strain"),
  avgHeartRate: integer("avg_heart_rate"),
  maxHeartRate: integer("max_heart_rate"),
  kilojoule: real("kilojoule"),
  distanceMeter: real("distance_meter"),
  altitudeGainMeter: real("altitude_gain_meter"),
  zoneDurations: jsonb("zone_durations"),
  raw: jsonb("raw"),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
});

export const syncState = pgTable("sync_state", {
  id: integer("id").primaryKey().default(1),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true, mode: "date" }),
  lastError: text("last_error"),
});
