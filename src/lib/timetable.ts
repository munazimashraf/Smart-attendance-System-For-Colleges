export function timeOnly(hour: string) {
  return new Date(`1970-01-01T${hour}:00.000Z`);
}

export function getTimeMinutes(value: Date | string) {
  const date = new Date(value);
  return date.getUTCHours() * 60 + date.getUTCMinutes();
}

export function formatTimeOnly(value: Date | string) {
  const date = new Date(value);
  const hour = date.getUTCHours();
  const minute = date.getUTCMinutes().toString().padStart(2, "0");
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minute} ${suffix}`;
}
