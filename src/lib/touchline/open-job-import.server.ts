import type { Sql } from "../db.ts";

export type ImportedJobWrite = {
  id: string;
  companyId: string;
  number: string;
  quoteId: string;
  clientId: string;
  division: string;
  title: string;
  lpoNumber: string;
  deadline: string | null;
  priority: string;
  assignee: string;
  notes: string;
  sourceReference: string;
  allocations: { sourceLineId: string; qtyMilli: number; id: string }[];
};

type IdRow = { id: string };

export async function insertImportedJobWithAllocations(sql: Sql, job: ImportedJobWrite) {
  if (job.allocations.length === 0) {
    throw new Error("An imported job must reserve at least one quotation line.");
  }
  if (job.allocations.some((line) => !line.sourceLineId || line.qtyMilli <= 0 || !line.id)) {
    throw new Error("Imported job allocations must have valid line IDs and positive quantities.");
  }

  const rows = await sql.query<IdRow>(
    `WITH created_job AS (
      INSERT INTO jobs (
        id, company_id, number, quote_id, client_id, division, title, lpo_number,
        stage, deadline, priority, assignee, notes, migration_source_ref, migration_quote_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'On Hold', $9, $10, $11, $12, $13, $4)
      RETURNING id
    ), created_allocations AS (
      INSERT INTO quote_allocations (
        id, company_id, quote_id, child_type, child_id, source_line_id, qty_milli
      )
      SELECT line.allocation_id, $2, $4, 'job', created_job.id, line.source_line_id, line.qty_milli
      FROM created_job
      CROSS JOIN unnest($14::text[], $15::bigint[], $16::text[])
        AS line(source_line_id, qty_milli, allocation_id)
      RETURNING id
    )
    SELECT id FROM created_job`,
    [
      job.id,
      job.companyId,
      job.number,
      job.quoteId,
      job.clientId,
      job.division,
      job.title,
      job.lpoNumber,
      job.deadline,
      job.priority,
      job.assignee,
      job.notes.slice(0, 4000),
      job.sourceReference,
      job.allocations.map((line) => line.sourceLineId),
      job.allocations.map((line) => line.qtyMilli),
      job.allocations.map((line) => line.id),
    ],
  );
  if (rows.length !== 1) throw new Error("The job import could not be saved.");
  return rows[0]!.id;
}
