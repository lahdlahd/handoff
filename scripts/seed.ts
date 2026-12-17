// Creates the demo shop "Ada's Closet" and its demo rider. Safe to run more than once.
import "./env";
//   npm run seed
import bcrypt from "bcryptjs";
import { config } from "../src/lib/config";
import { db, now } from "../src/lib/db";

const d = db();
let v = d.prepare("SELECT id FROM vendors WHERE is_demo = 1").get() as { id: number } | undefined;
if (!v) {
  const r = d
    .prepare("INSERT INTO vendors (name, phone, password_hash, pickup_address, default_delivery_fee, rider_fee, is_demo, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)")
    .run("Ada's Closet", "08000000001", bcrypt.hashSync(process.env.DEMO_VENDOR_PASSWORD ?? "handoff-demo", 10), "5 Opebi Rd, Ikeja", 2000, 1500, now());
  v = { id: Number(r.lastInsertRowid) };
  console.log(`Demo shop created: Ada's Closet (vendor #${v.id}). Sign in: 08000000001 / ${process.env.DEMO_VENDOR_PASSWORD ?? "handoff-demo"}`);
} else console.log(`Demo shop exists (vendor #${v.id}).`);

const rider = d.prepare("SELECT id FROM riders WHERE vendor_id = ? AND removed_at IS NULL").get(v.id) as { id: number } | undefined;
if (!rider) {
  d.prepare("INSERT INTO riders (vendor_id, name, phone, invite_code, node_pubkey, joined_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    v.id, "Tunde (demo rider)", "08020000000", "DEMORIDR", config.demoRiderPubkey || null, now(), now()
  );
  console.log("Demo rider created: Tunde. Invite link: /join/DEMORIDR");
} else console.log("Demo rider exists.");
