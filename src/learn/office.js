// Receipts for retired upgrades remain in the profile. Each contributes its purchase price once.
const RETIRED = { 'dust-cloth': 24, 'dust-polish': 36, 'dust-log': 48 };
export const officeRefund = (state) => Object.entries(RETIRED).reduce((sum, [id, price]) => sum + (state.owned?.[id] ? price : 0), 0);
export const OFFICE_PAY = 4;
export const OFFICE_LIMIT = 4;
export const officeKey = (day, slot) => `office:${day}:${slot}`;
