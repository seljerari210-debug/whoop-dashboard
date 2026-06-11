// Seeds the training plan tables from the user's training-tracker.xlsx content.
// Idempotent: plan tables are only filled when empty. Run: npm run db:seed
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";

function loadEnv() {
  try {
    for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
    }
  } catch {}
}
loadEnv();

const sql = neon(process.env.DATABASE_URL);

const DAYS = {
  MON: { title: "Push", subtitle: "chest / delts / triceps", note: "+ short easy run" },
  TUE: { title: "Pull", subtitle: "back / rear delts / biceps", note: null },
  WED: { title: "Lower", subtitle: "maintenance", note: null },
  THU: { title: "Upper", subtitle: "chest + back, 2nd exposure", note: "+ short easy run" },
  FRI: { title: "Shoulders + Arms", subtitle: null, note: null },
};

const LIFTS = [
  ["MON", "Barbell / DB Bench Press", "3 × 5–8"],
  ["MON", "Incline DB Press", "2 × 6–10"],
  ["MON", "Overhead Press", "2 × 6–8"],
  ["MON", "Lateral Raise", "3 × 10–15"],
  ["MON", "Overhead Triceps Extension", "2 × 8–12"],
  ["TUE", "Weighted Pull-up / Lat Pulldown", "3 × 5–8"],
  ["TUE", "Chest-Supported Row", "2 × 6–10"],
  ["TUE", "Rear Delt Fly", "2 × 12–15"],
  ["TUE", "Incline DB Curl", "3 × 6–10"],
  ["WED", "Squat / Leg Press", "2 × 6–10"],
  ["WED", "Romanian Deadlift", "2 × 6–10"],
  ["WED", "Leg Curl", "2 × 8–12"],
  ["WED", "Standing Calf Raise", "2 × 8–12"],
  ["THU", "Incline Barbell / Machine Press", "2 × 6–10"],
  ["THU", "Pec Deck / DB Fly", "2 × 8–12"],
  ["THU", "Lat Pulldown (varied grip)", "2 × 6–10"],
  ["THU", "Cable Row", "2 × 8–10"],
  ["THU", "Lateral Raise", "2 × 10–15"],
  ["FRI", "Machine / DB Shoulder Press", "2 × 6–10"],
  ["FRI", "Lateral Raise", "3 × 10–15"],
  ["FRI", "Rear Delt Fly", "2 × 12–15"],
  ["FRI", "EZ-Bar / Barbell Curl", "3 × 6–10"],
  ["FRI", "Close-Grip Press / Dips", "2 × 6–10"],
  ["FRI", "Overhead Triceps Extension", "2 × 8–12"],
];

const RUNS = [
  [1, "Mon", "Short easy", 25], [1, "Thu", "Short easy", 25], [1, "Sat", "Long easy", 35],
  [2, "Mon", "Short easy", 28], [2, "Thu", "Short easy", 28], [2, "Sat", "Long easy", 40],
  [3, "Mon", "Short easy", 30], [3, "Thu", "Short easy", 30], [3, "Sat", "Long easy", 45],
  [4, "Mon", "Short easy", 25], [4, "Thu", "Short easy", 25], [4, "Sat", "Long easy", 35],
];

function mondayOf(date) {
  const d = new Date(date);
  const dow = (d.getUTCDay() + 6) % 7; // Mon=0
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

const [{ count: liftCount }] = await sql`SELECT count(*)::int AS count FROM lifting_exercises`;
if (liftCount === 0) {
  let id = 1;
  for (const [day, name, target] of LIFTS) {
    const meta = DAYS[day];
    await sql`INSERT INTO lifting_exercises (id, day, day_title, day_subtitle, day_note, name, target, sort_order)
      VALUES (${id}, ${day}, ${meta.title}, ${meta.subtitle}, ${meta.note}, ${name}, ${target}, ${id})`;
    id++;
  }
  console.log(`Seeded ${LIFTS.length} lifting exercises`);
} else {
  console.log(`lifting_exercises already has ${liftCount} rows — skipping`);
}

const [{ count: runCount }] = await sql`SELECT count(*)::int AS count FROM run_plan`;
if (runCount === 0) {
  let id = 1;
  for (const [week, day, type, min] of RUNS) {
    await sql`INSERT INTO run_plan (id, week, day, type, target_min, hr_low, hr_high, sort_order)
      VALUES (${id}, ${week}, ${day}, ${type}, ${min}, 143, 157, ${id})`;
    id++;
  }
  console.log(`Seeded ${RUNS.length} planned runs`);
} else {
  console.log(`run_plan already has ${runCount} rows — skipping`);
}

const thisMonday = mondayOf(new Date());
await sql`INSERT INTO training_settings (id, cycle_start) VALUES (1, ${thisMonday})
  ON CONFLICT (id) DO NOTHING`;
console.log(`Cycle start: ${thisMonday} (run-plan week 1)`);
