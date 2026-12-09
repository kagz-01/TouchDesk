export function complianceWriteMode(
  existingCompanyId: string | null,
  companyId: string,
): "insert" | "update" {
  if (!existingCompanyId) return "insert";
  if (existingCompanyId !== companyId) {
    throw new Error("Compliance document not found.");
  }
  return "update";
}
