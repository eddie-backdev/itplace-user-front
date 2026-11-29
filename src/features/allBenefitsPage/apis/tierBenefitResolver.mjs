const appliesToGrade = (tier, carrier, grade) =>
  (tier.carrier == null || tier.carrier === carrier) &&
  (tier.grade === grade ||
    (carrier === 'LGU' && tier.grade === 'VIP콕' && (grade === 'VIP' || grade === 'VVIP')));

export const getApplicableTierBenefits = (tierBenefits, carrier, grade) => {
  const carrierRows = tierBenefits.filter((tier) => tier.carrier == null || tier.carrier === carrier);
  if (grade) {
    const exactRows = carrierRows.filter((tier) => appliesToGrade(tier, carrier, grade));
    const allRows = carrierRows.filter((tier) => tier.isAll);
    const allContexts = new Set(allRows.map((tier) => tier.context));
    if (exactRows.length) {
      const sharedAllRows = allRows.length > 1 && allContexts.size === 1
        ? allRows.slice(0, 1)
        : exactRows.filter((tier) => tier.isAll);
      const scopedRows = allRows.length > 1 && allContexts.size === 1
        ? exactRows.filter((tier) => !tier.isAll)
        : exactRows;
      const byContext = new Map();
      [...sharedAllRows, ...scopedRows].forEach((tier) => {
        const current = byContext.get(tier.context);
        if (!current || (current.isAll && !tier.isAll)) byContext.set(tier.context, tier);
      });
      return [...byContext.values()];
    }
    // Legacy snapshots sometimes repeat `isAll` on one row per grade. They are
    // safe to collapse only when every repeated row carries the same wording.
    const explicitRows = carrierRows.filter((tier) => !tier.isAll);
    if (allRows.length > 1) return [];
    if (allRows.length === 1 && explicitRows.some((tier) => tier.context === allRows[0].context)) return [];
    if (allContexts.size === 1) return [allRows[0]];
    return [];
  }

  const contexts = new Map();
  carrierRows.forEach((tier) => {
    const rows = contexts.get(tier.context) ?? [];
    rows.push(tier);
    contexts.set(tier.context, rows);
  });

  const resolved = [...contexts.values()].flatMap((rows) => {
    const explicitRows = rows.filter((tier) => !tier.isAll);
    if (explicitRows.length) return grade ? [] : explicitRows;
    return rows.filter((tier) => tier.isAll);
  });
  return resolved;
};
