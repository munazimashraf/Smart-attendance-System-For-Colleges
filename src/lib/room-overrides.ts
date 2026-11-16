import { readFile, writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import { join } from "path";

export interface RoomOverride {
  classId: string;
  date: string; // YYYY-MM-DD (in Asia/Kolkata date)
  room: string;
  originalRoom: string | null;
  teacherId: string;
  teacherName: string;
  updatedAt: string;
}

const DATA_DIR = join(process.cwd(), "data");
const ROOM_OVERRIDES_FILE = join(DATA_DIR, "room-overrides.json");

// In-memory cache fallback for fast access & serverless resilience
const memoryRoomOverrides = new Map<string, RoomOverride>();

function getOverrideKey(classId: string, date: string): string {
  return `${classId}_${date}`;
}

export async function readRoomOverrides(): Promise<Record<string, RoomOverride>> {
  try {
    if (existsSync(ROOM_OVERRIDES_FILE)) {
      const data = await readFile(ROOM_OVERRIDES_FILE, "utf-8");
      const parsed = JSON.parse(data);
      for (const [k, v] of Object.entries(parsed)) {
        memoryRoomOverrides.set(k, v as RoomOverride);
      }
      return parsed;
    }
  } catch (err) {
    console.warn("Could not read room overrides file, using memory:", err);
  }

  const obj: Record<string, RoomOverride> = {};
  for (const [k, v] of memoryRoomOverrides.entries()) {
    obj[k] = v;
  }
  return obj;
}

export async function saveRoomOverride(record: RoomOverride): Promise<void> {
  const key = getOverrideKey(record.classId, record.date);
  memoryRoomOverrides.set(key, record);

  try {
    if (!existsSync(DATA_DIR)) {
      await mkdir(DATA_DIR, { recursive: true });
    }
    const all = await readRoomOverrides();
    all[key] = record;
    await writeFile(ROOM_OVERRIDES_FILE, JSON.stringify(all, null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not persist room overrides file, kept in memory:", err);
  }
}

export async function removeRoomOverride(classId: string, date: string): Promise<boolean> {
  const key = getOverrideKey(classId, date);
  memoryRoomOverrides.delete(key);

  try {
    if (existsSync(ROOM_OVERRIDES_FILE)) {
      const all = await readRoomOverrides();
      delete all[key];
      await writeFile(ROOM_OVERRIDES_FILE, JSON.stringify(all, null, 2), "utf-8");
      return true;
    }
  } catch (err) {
    console.warn("Could not update room overrides file on delete:", err);
  }
  return true;
}

export async function getRoomOverride(classId: string, date: string): Promise<RoomOverride | null> {
  const key = getOverrideKey(classId, date);
  if (memoryRoomOverrides.has(key)) {
    return memoryRoomOverrides.get(key) || null;
  }
  const all = await readRoomOverrides();
  return all[key] || null;
}
