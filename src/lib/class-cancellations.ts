import { readFile, writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import { join } from "path";

export interface ClassCancellation {
  id: string;
  classId: string;
  className: string;
  subject: string;
  section: string;
  date: string; // YYYY-MM-DD
  reason: string;
  teacherId: string;
  teacherName: string;
  cancelledAt: string;
}

const DATA_DIR = join(process.cwd(), "data");
const CANCELLATIONS_FILE = join(DATA_DIR, "class-cancellations.json");

// In-memory cache fallback
const memoryCancellations = new Map<string, ClassCancellation>();

function getCancellationKey(classId: string, date: string): string {
  return `${classId}_${date}`;
}

export async function readCancellations(): Promise<Record<string, ClassCancellation>> {
  try {
    if (existsSync(CANCELLATIONS_FILE)) {
      const data = await readFile(CANCELLATIONS_FILE, "utf-8");
      const parsed = JSON.parse(data);
      for (const [k, v] of Object.entries(parsed)) {
        memoryCancellations.set(k, v as ClassCancellation);
      }
      return parsed;
    }
  } catch (err) {
    console.warn("Could not read cancellations file, using memory:", err);
  }

  const obj: Record<string, ClassCancellation> = {};
  for (const [k, v] of memoryCancellations.entries()) {
    obj[k] = v;
  }
  return obj;
}

export async function saveCancellation(record: ClassCancellation): Promise<void> {
  const key = getCancellationKey(record.classId, record.date);
  memoryCancellations.set(key, record);

  try {
    if (!existsSync(DATA_DIR)) {
      await mkdir(DATA_DIR, { recursive: true });
    }
    const all = await readCancellations();
    all[key] = record;
    await writeFile(CANCELLATIONS_FILE, JSON.stringify(all, null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not persist cancellation file, kept in memory:", err);
  }
}

export async function removeCancellation(classId: string, date: string): Promise<boolean> {
  const key = getCancellationKey(classId, date);
  memoryCancellations.delete(key);

  try {
    if (existsSync(CANCELLATIONS_FILE)) {
      const all = await readCancellations();
      delete all[key];
      await writeFile(CANCELLATIONS_FILE, JSON.stringify(all, null, 2), "utf-8");
      return true;
    }
  } catch (err) {
    console.warn("Could not update cancellation file on delete:", err);
  }
  return true;
}

export async function getCancellation(classId: string, date: string): Promise<ClassCancellation | null> {
  const key = getCancellationKey(classId, date);
  if (memoryCancellations.has(key)) {
    return memoryCancellations.get(key) || null;
  }
  const all = await readCancellations();
  return all[key] || null;
}
