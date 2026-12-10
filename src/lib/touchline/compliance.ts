import { companyScopedWriteMode } from "./company-ownership.ts";

export function complianceWriteMode(existingCompanyId: string | null, companyId: string) {
  return companyScopedWriteMode(existingCompanyId, companyId, "Compliance document");
}
