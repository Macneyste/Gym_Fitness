/** Calendar date in the user's timezone, daysAgo back from today. */
export function localDate(daysAgo = 0, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** Monday of the current week. */
export const weekStart = () => localDate((new Date().getDay() + 6) % 7);
