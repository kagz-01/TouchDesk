export function companyScopedWriteMode(
  existingCompanyId: string | null,
  companyId: string,
  recordName: string,
): "insert" | "update" {
  if (!existingCompanyId) return "insert";
  if (existingCompanyId !== companyId) {
    throw new Error(`${recordName} not found.`);
  }
  return "update";
}
