import bcrypt from "bcryptjs";
import { nanoid, customAlphabet } from "nanoid";
import { db, now } from "../db";
import { AppError, getVendor, RiderRow, VendorRow } from "./common";

// Vendors sign up with name, phone and password. Riders join through a vendor's invite link.
// Buyers never have an account.

const inviteCode = customAlphabet("ABCDEFGHJKMNPQRSTVWXYZ23456789", 8);
const normPhone = (p: string) => p.replace(/[\s()-]/g, "");

export function signup(input: { name: string; phone: string; password: string }) {
  const name = input.name.trim();
  const phone = normPhone(input.phone);
  if (!name) throw new AppError("Add your business name");
  if (!/^\+?\d{10,14}$/.test(phone)) throw new AppError("Enter a valid phone number");
  if (input.password.length < 8) throw new AppError("Password must be at least 8 characters");
  if (db().prepare("SELECT 1 FROM vendors WHERE phone = ?").get(phone)) throw new AppError("That phone number already has an account. Sign in instead.");
  const r = db()
    .prepare("INSERT INTO vendors (name, phone, password_hash, created_at) VALUES (?, ?, ?, ?)")
    .run(name, phone, bcrypt.hashSync(input.password, 10), now());
  return getVendor(Number(r.lastInsertRowid));
}

export function login(input: { phone: string; password: string }) {
  const v = db().prepare("SELECT * FROM vendors WHERE phone = ?").get(normPhone(input.phone)) as VendorRow | undefined;
  if (!v || !bcrypt.compareSync(input.password, v.password_hash)) throw new AppError("Wrong phone number or password", 401);
  return v;
}

export function createSession(role: "vendor" | "rider", subjectId: number) {
  const token = nanoid(32);
  db().prepare("INSERT INTO sessions (token, role, subject_id, created_at) VALUES (?, ?, ?, ?)").run(token, role, subjectId, now());
  return token;
}

export function readSession(token: string | undefined) {
  if (!token) return undefined;
  return db().prepare("SELECT role, subject_id FROM sessions WHERE token = ?").get(token) as { role: "vendor" | "rider"; subject_id: number } | undefined;
}

export function endSession(token: string | undefined) {
  if (token) db().prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export function updateVendorSettings(
  vendorId: number,
  s: Partial<{ name: string; logoUrl: string | null; pickupAddress: string | null; defaultDeliveryFee: number; riderFee: number }>
) {
  const v = getVendor(vendorId);
  db()
    .prepare("UPDATE vendors SET name = ?, logo_url = ?, pickup_address = ?, default_delivery_fee = ?, rider_fee = ? WHERE id = ?")
    .run(
      s.name?.trim() || v.name,
      s.logoUrl !== undefined ? s.logoUrl : v.logo_url,
      s.pickupAddress !== undefined ? s.pickupAddress : v.pickup_address,
      s.defaultDeliveryFee ?? v.default_delivery_fee,
      s.riderFee ?? v.rider_fee,
      vendorId
    );
  return getVendor(vendorId);
}

// ---------- Riders ----------

export function inviteRider(vendorId: number, name?: string) {
  const code = inviteCode();
  const r = db()
    .prepare("INSERT INTO riders (vendor_id, name, invite_code, created_at) VALUES (?, ?, ?, ?)")
    .run(vendorId, name?.trim() || null, code, now());
  return db().prepare("SELECT * FROM riders WHERE id = ?").get(Number(r.lastInsertRowid)) as RiderRow;
}

export function inviteInfo(code: string) {
  const r = db().prepare("SELECT * FROM riders WHERE invite_code = ?").get(code.toUpperCase()) as RiderRow | undefined;
  if (!r || r.removed_at) throw new AppError("This invite link isn't valid. Ask the vendor for a new one.", 404);
  return { rider: r, vendor: getVendor(r.vendor_id) };
}

/** A rider opens the invite link and enters their name and phone. The link signs them in on this phone. */
export function joinAsRider(code: string, input: { name: string; phone: string; nodePubkey?: string }) {
  const { rider } = inviteInfo(code);
  if (!input.name.trim()) throw new AppError("Add your name");
  const phone = normPhone(input.phone);
  if (!/^\+?\d{10,14}$/.test(phone)) throw new AppError("Enter a valid phone number");
  // A used invite only signs that same rider back in.
  if (rider.joined_at && rider.phone && rider.phone !== phone)
    throw new AppError("This invite was already used. Use the phone number you joined with, or ask your vendor for a new invite.", 403);
  db()
    .prepare("UPDATE riders SET name = ?, phone = ?, node_pubkey = COALESCE(?, node_pubkey), joined_at = COALESCE(joined_at, ?) WHERE id = ?")
    .run(input.name.trim(), phone, input.nodePubkey || null, now(), rider.id);
  return db().prepare("SELECT * FROM riders WHERE id = ?").get(rider.id) as RiderRow;
}

export function removeRider(vendorId: number, riderId: number) {
  const r = db().prepare("UPDATE riders SET removed_at = ? WHERE id = ? AND vendor_id = ?").run(now(), riderId, vendorId);
  if (!r.changes) throw new AppError("Rider not found", 404);
  db().prepare("DELETE FROM sessions WHERE role = 'rider' AND subject_id = ?").run(riderId);
}

export function getRider(id: number) {
  const r = db().prepare("SELECT * FROM riders WHERE id = ? AND removed_at IS NULL").get(id) as RiderRow | undefined;
  if (!r) throw new AppError("Rider not found", 404);
  return r;
}
