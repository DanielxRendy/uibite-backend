import FreeAppAccess from "../models/freeAppAccess";

export const FREE_APPS_PER_MONTH = 30;

const currentMonthKey = () => new Date().toISOString().slice(0, 7); // "YYYY-MM"

/**
 * Returns true if `identityKey` (a Free/anonymous identity) may view the
 * full detail of `appId` this month — either it's already one of their
 * counted apps, or they still have room under FREE_APPS_PER_MONTH.
 * Call only for non-Pro identities; Pro users should skip this entirely.
 */
export async function checkFreeAppAccess(identityKey: string, appId: string): Promise<boolean> {
  const month = currentMonthKey();
  const doc = await FreeAppAccess.findOne({ identityKey, month });

  if (doc?.appIds.includes(appId)) return true;
  if (doc && doc.appIds.length >= FREE_APPS_PER_MONTH) return false;

  await FreeAppAccess.findOneAndUpdate(
    { identityKey, month },
    { $addToSet: { appIds: appId } },
    { upsert: true }
  );

  return true;
}
