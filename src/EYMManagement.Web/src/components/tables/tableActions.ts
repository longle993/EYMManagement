export function getTableActionEligibility(
  count: number,
  { bulkDelete }: { bulkDelete: boolean },
) {
  return {
    create: true,
    import: true,
    export: true,
    view: count === 1,
    edit: count === 1,
    delete: count === 1 || (count > 1 && bulkDelete),
  };
}
