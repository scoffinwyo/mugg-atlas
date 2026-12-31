/** Today on this phone's own calendar, as YYYY-MM-DD. (toISOString gives the UTC day, which is already tomorrow on a US evening.) */
export const today = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
