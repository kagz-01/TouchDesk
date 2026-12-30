import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { z } from "zod";
import type {
  AlarmCategory,
  JobArtworkDecision,
  JobQualityOutcome,
  JobReadinessApplicability,
  JobReadinessProgress,
  Role,
} from "./types.ts";

async function data() {
  return import("./data.server.ts");
}

async function notifications() {
  return import("./notifications.server.ts");
}

export const getPushVapidPublicKey = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) =>
    (await notifications()).getPushVapidPublicKey(context.userId),
  );

export const getPushBackgroundEligibility = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) =>
    (await notifications()).getPushBackgroundEligibility(context.userId),
  );

export const getPushSubscriptionStatus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((endpoint: string) => endpoint)
  .handler(async ({ context, data: endpoint }) =>
    (await notifications()).getPushSubscriptionStatus(context.userId, endpoint),
  );

export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    categories: AlarmCategory[];
  }) => input)
  .handler(async ({ context, data: input }) =>
    (await notifications()).savePushSubscription(context.userId, input),
  );

export const updatePushPreferences = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { endpoint: string; categories: AlarmCategory[]; enabled: boolean }) => input)
  .handler(async ({ context, data: input }) =>
    (await notifications()).updatePushPreferences(context.userId, input),
  );

export const removePushSubscription = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((endpoint: string) => endpoint)
  .handler(async ({ context, data: endpoint }) =>
    (await notifications()).removePushSubscription(context.userId, endpoint),
  );

export const sendPushTestNotification = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((endpoint: string) => endpoint)
  .handler(async ({ context, data: endpoint }) =>
    (await notifications()).sendPushTestNotification(context.userId, endpoint),
  );

export const getWorkspace = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).loadWorkspace(context.userId));

export const saveWorkspaceConfig = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).saveWorkspaceConfig(context.userId, input),
  );

export const listCompanyMemberships = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listCompanyMemberships(context.userId));

export const selectCompanyMembership = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((companyId: string) => companyId)
  .handler(async ({ context, data: companyId }) =>
    (await data()).selectCompanyMembership(context.userId, companyId),
  );

export const listCompanyRoles = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listCompanyRoles(context.userId));

export const saveCompanyRole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id?: string; name: string; permissions: Record<string, boolean> }) => input)
  .handler(async ({ context, data: input }) => (await data()).saveCompanyRole(context.userId, input));

export const deleteCompanyRole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((roleId: string) => roleId)
  .handler(async ({ context, data: roleId }) => (await data()).deleteCompanyRole(context.userId, roleId));

export const noteLogin = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).noteLogin(context.userId));

export const saveCompany = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input as Record<string, unknown>)
  .handler(async ({ context, data: input }) => (await data()).saveCompany(context.userId, input as never));

export const exportCompanyData = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).exportCompanyData(context.userId));

export const saveLogo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { slot: "company" | "branding" | "signage"; dataUrl: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).saveLogo(context.userId, input.slot, input.dataUrl));

export const listTeam = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listTeam(context.userId));

export const addTeammate = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { email: string; role: Role | string }) => input)
  .handler(async ({ context, data: input }) => (await data()).addTeammate(context.userId, input.email, input.role));

export const removeTeammate = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { email: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).removeTeammate(context.userId, input.email));

export const listClients = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((q: string) => (typeof q === "string" ? q : ""))
  .handler(async ({ context, data: q }) => (await data()).listClients(context.userId, q));

export const getClient = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).getClient(context.userId, id));

export const saveClient = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).saveClient(context.userId, input as never));

export const importClients = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).importClients(context.userId, input),
  );

export const deleteClient = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((clientId: string) => clientId)
  .handler(async ({ context, data: clientId }) => (await data()).deleteClient(context.userId, clientId));

export const saveContact = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).saveContact(context.userId, input as never));

export const deleteContact = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).deleteContact(context.userId, id));

export const saveSite = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).saveSite(context.userId, input as never));

export const deleteSite = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).deleteSite(context.userId, id));

export const listCatalog = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listCatalog(context.userId));

export const saveCatalogItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).saveCatalogItem(context.userId, input as never));

export const importCatalogItems = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).importCatalogItems(context.userId, input),
  );

export const deleteCatalogItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((itemId: string) => itemId)
  .handler(async ({ context, data: itemId }) => (await data()).deleteCatalogItem(context.userId, itemId));

export const listQuotes = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listQuotes(context.userId));

export const getQuote = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).getQuote(context.userId, id));

export const getQuoteTraceability = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).getQuoteTraceability(context.userId, id));

export const saveQuote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).saveQuote(context.userId, input as never));

export const previewOpenQuoteImport = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).previewOpenQuoteImport(context.userId, input),
  );

export const importOpenQuotes = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).importOpenQuotes(context.userId, input),
  );

export const previewOpenJobImport = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).previewOpenJobImport(context.userId, input),
  );

export const importOpenJobs = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).importOpenJobs(context.userId, input),
  );

export const setQuoteStatus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; status: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).setQuoteStatus(context.userId, input.id, input.status));

export const reviseQuote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).reviseQuote(context.userId, id));

export const duplicateQuote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).duplicateQuote(context.userId, id));

export const deleteQuote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((quoteId: string) => quoteId)
  .handler(async ({ context, data: quoteId }) => (await data()).deleteQuote(context.userId, quoteId));

export const promoteQuoteRevision = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((quoteId: string) => quoteId)
  .handler(async ({ context, data: quoteId }) => (await data()).promoteQuoteRevision(context.userId, quoteId));

export const listJobs = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listJobs(context.userId));

export const getJob = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).getJob(context.userId, id));

export const openJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: {
    quoteId: string;
    lpoNumber: string;
    title?: string;
    lines?: { sourceLineId: string; qtyMilli: number }[];
  }) => input)
  .handler(async ({ context, data: input }) => (
    await data()
  ).openJob(context.userId, input.quoteId, input.lpoNumber, input.title, input.lines));

export const createDirectJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      clientId: string;
      title: string;
      division?: "branding" | "signage";
      lpoNumber?: string;
      deadline?: string;
      priority?: string;
      assignee?: string;
      notes?: string;
      isTender?: boolean;
      paymentDueDate?: string;
    }) => input,
  )
  .handler(async ({ context, data: input }) => (await data()).createDirectJob(context.userId, input));

export const updateJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).updateJob(context.userId, input as never));

export const createJobReadinessItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { jobId: string; label: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).createJobReadinessItem(context.userId, input));

export const updateJobReadinessItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: {
    jobId: string;
    id: string;
    label?: string;
    applicability?: JobReadinessApplicability;
    progress?: JobReadinessProgress;
    notes?: string;
  }) => input)
  .handler(async ({ context, data: input }) => (await data()).updateJobReadinessItem(context.userId, input));

export const archiveJobReadinessItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { jobId: string; id: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).archiveJobReadinessItem(context.userId, input));

export const createJobArtworkRevision = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { jobId: string; revision: string; fileId?: string; externalUrl?: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).createJobArtworkRevision(context.userId, input));

export const decideJobArtworkRevision = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: {
    jobId: string;
    revisionId: string;
    decision: JobArtworkDecision;
    decisionNote?: string;
  }) => input)
  .handler(async ({ context, data: input }) => (await data()).decideJobArtworkRevision(context.userId, input));

export const createJobQualityCheck = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { jobId: string; checkPoint: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).createJobQualityCheck(context.userId, input));

export const updateJobQualityCheck = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: {
    jobId: string;
    id: string;
    checkPoint?: string;
    outcome?: JobQualityOutcome;
    notes?: string;
  }) => input)
  .handler(async ({ context, data: input }) => (await data()).updateJobQualityCheck(context.userId, input));

export const addExpense = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).addExpense(context.userId, input as never));

export const listDeliveries = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listDeliveries(context.userId));

export const getDelivery = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).getDelivery(context.userId, id));

export const createDelivery = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((jobId: string) => jobId)
  .handler(async ({ context, data: jobId }) => (await data()).createDelivery(context.userId, jobId));

export const createDirectDelivery = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      clientId: string;
      division?: "branding" | "signage";
      jobId?: string;
      sourceQuoteId?: string;
      lpoNumber?: string;
      recipientName?: string;
      deliveryAddress?: string;
      driverName?: string;
      driverPhone?: string;
      vehicleReg?: string;
      preparedBy?: string;
      approvedByName?: string;
      lines: { sourceLineId?: string; description: string; qtyMilli: number; sectionTitle?: string }[];
    }) => input,
  )
  .handler(async ({ context, data: input }) => (await data()).createDirectDelivery(context.userId, input));

export const createDeliveryFromQuote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      quoteId: string;
      deliveryAddress?: string;
      recipientName?: string;
      driverName?: string;
      driverPhone?: string;
      vehicleReg?: string;
      lpoNumber?: string;
      preparedBy?: string;
      approvedByName?: string;
      lines?: { sourceLineId: string; qtyMilli: number }[];
    }) => input,
  )
  .handler(async ({ context, data: input }) => (await data()).createDeliveryFromQuote(context.userId, input));

export const updateDeliveryDispatch = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      id: string;
      driverName?: string;
      driverPhone?: string;
      vehicleReg?: string;
      status?: string;
    }) => input,
  )
  .handler(async ({ context, data: input }) => (await data()).updateDeliveryDispatch(context.userId, input));

export const publicSignDelivery = createServerFn({ method: "POST" })
  .validator((input: { shareToken: string; signedName: string; signatureData: string; receiverTitle?: string; stampData?: string; goodsCondition?: string }) => input)
  .handler(async ({ data: input }) => (await data()).publicSignDelivery(input.shareToken, input.signedName, input.signatureData, input.receiverTitle, input.stampData, input.goodsCondition));

export const publicAcceptQuote = createServerFn({ method: "POST" })
  .validator((input: {
    shareToken: string;
    acceptedName: string;
    lpoNumber?: string;
    notes?: string;
    signatureData: string;
    stampData?: string;
  }) => input)
  .handler(async ({ data: input }) =>
    (await data()).publicAcceptQuote(
      input.shareToken,
      input.acceptedName,
      input.lpoNumber,
      input.notes,
      input.signatureData,
      input.stampData,
    ),
  );

export const publicAcceptRateCard = createServerFn({ method: "POST" })
  .validator((input: {
    shareToken: string;
    acceptedName: string;
    designation?: string;
    signatureData: string;
    stampData?: string;
  }) => input)
  .handler(async ({ data: input }) =>
    (await data()).publicAcceptRateCard(
      input.shareToken,
      input.acceptedName,
      input.designation,
      input.signatureData,
      input.stampData,
    ),
  );

export const saveDelivery = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).saveDelivery(context.userId, input as never));

export const deleteDraftDelivery = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((deliveryId: string) => deliveryId)
  .handler(async ({ context, data: deliveryId }) => (await data()).deleteDraftDelivery(context.userId, deliveryId));

export const signDelivery = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; signedName: string; signatureData: string; receiverTitle?: string; stampData?: string; goodsCondition?: string }) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).signDelivery(context.userId, input.id, input.signedName, input.signatureData, input.receiverTitle, input.stampData, input.goodsCondition),
  );

export const listJobCards = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listJobCards(context.userId));

export const getJobCard = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).getJobCard(context.userId, id));

export const createDirectJobCard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      clientId: string;
      division?: "branding" | "signage";
      jobId?: string;
      quoteId?: string;
      dateWorkReady?: string;
      repairsWorks?: string;
      siteMeasurements?: string;
      companyRep?: string;
      preparedBy?: string;
      approvedByName?: string;
      pricingMode?: "with_prices" | "technical_no_prices";
      lines: {
        description: string;
        qty: number;
        unitPriceCents?: number;
        sectionTitle?: string;
        siteName?: string;
        apparelBreakdown?: { size: string; color: string; qtyMilli: number }[];
        breakdownItems?: { id: string; name: string; qty: number; unit: string; unitPriceCents: number }[];
      }[];
    }) => input,
  )
  .handler(async ({ context, data: input }) => (await data()).createDirectJobCard(context.userId, input));

export const createJobCardFromJob = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((jobId: string) => jobId)
  .handler(async ({ context, data: jobId }) => (await data()).createJobCardFromJob(context.userId, jobId));

export const createJobCardFromQuote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((quoteId: string) => quoteId)
  .handler(async ({ context, data: quoteId }) => (await data()).createJobCardFromQuote(context.userId, quoteId));

export const createQuoteFromJobCard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((jobCardId: string) => jobCardId)
  .handler(async ({ context, data: jobCardId }) => (await data()).createQuoteFromJobCard(context.userId, jobCardId));

export const saveJobCard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).saveJobCard(context.userId, input as never));

export const deleteDraftJobCard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((jobCardId: string) => jobCardId)
  .handler(async ({ context, data: jobCardId }) => (await data()).deleteDraftJobCard(context.userId, jobCardId));

export const publicSignJobCard = createServerFn({ method: "POST" })
  .validator(
    (input: {
      shareToken: string;
      clientName: string;
      designation?: string;
      comments?: string;
      signatureData?: string;
      stampData?: string;
    }) => input,
  )
  .handler(async ({ data: input }) =>
    (await data()).publicSignJobCard(
      input.shareToken,
      input.clientName,
      input.designation,
      input.comments,
      input.signatureData,
      input.stampData,
    ),
  );

export const signJobCard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      id: string;
      clientName: string;
      signatureData: string;
      designation?: string;
      comments?: string;
      stampData?: string;
    }) => input,
  )
  .handler(async ({ context, data: input }) =>
    (await data()).signJobCard(
      context.userId,
      input.id,
      input.clientName,
      input.signatureData,
      input.designation,
      input.comments,
      input.stampData,
    ),
  );

export const listInvoices = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listInvoices(context.userId));

export const getInvoice = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).getInvoice(context.userId, id));

export const createInvoice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      quoteId?: string;
      jobId?: string;
      clientId?: string;
      projectTitle?: string;
      division?: "branding" | "signage";
      kind?: string;
      percent?: number;
      dueDate?: string;
      terms?: string;
      lpoNumber?: string;
      preparedBy?: string;
      approvedByName?: string;
      vatMode?: "exclusive" | "inclusive" | "exempt";
      lines?: Array<{
        description: string;
        spec?: string;
        qtyMilli: number;
        unitPriceCents: number;
        unit?: string;
        sectionTitle?: string;
      }>;
    }) => input,
  )
  .handler(async ({ context, data: input }) => (await data()).createInvoice(context.userId, input));

export const saveInvoice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).saveInvoice(context.userId, input as never));

export const deleteDraftInvoice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((invoiceId: string) => invoiceId)
  .handler(async ({ context, data: invoiceId }) => (await data()).deleteDraftInvoice(context.userId, invoiceId));

export const issueInvoice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).issueInvoice(context.userId, id));

export const createCreditNote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { invoiceId: string; amountCents: number; reason: string }) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).createCreditNote(context.userId, input.invoiceId, input.amountCents, input.reason),
  );

export const listPayments = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listPayments(context.userId));

export const recordPayment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { invoiceId: string; amountCents: number; method: string; reference?: string; paidOn?: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).recordPayment(context.userId, input));

export const recordDirectPayment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      clientId: string;
      invoiceId?: string;
      amountCents: number;
      method: string;
      reference?: string;
      paidOn?: string;
    }) => input,
  )
  .handler(async ({ context, data: input }) => (await data()).recordDirectPayment(context.userId, input));

export const listClientUnpaidInvoices = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((clientId: string) => clientId)
  .handler(async ({ context, data: clientId }) => (await data()).listClientUnpaidInvoices(context.userId, clientId));

export const voidReceipt = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { receiptId: string; reason: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).voidReceipt(context.userId, input.receiptId, input.reason));

export const verifyPayment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { paymentId: string; verificationReference: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).verifyPayment(context.userId, input));

export const getReceipt = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).getReceipt(context.userId, id));

export const clientStatement = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).clientStatement(context.userId, id));

export const listRequests = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listRequests(context.userId));

export const createFieldLead = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: {
    contactName: string;
    companyName?: string;
    phone?: string;
    email?: string;
    product: string;
    quantity?: string;
    deadline?: string;
    message?: string;
    division?: "branding" | "signage";
  }) => input)
  .handler(async ({ context, data: input }) => (await data()).createFieldLead(context.userId, input));

export const convertRequest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).convertRequest(context.userId, id));

export const setRequestStatus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; status: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).setRequestStatus(context.userId, input.id, input.status));

export const listSuppliers = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listSuppliers(context.userId));

export const saveSupplier = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).saveSupplier(context.userId, input as never));

export const deleteSupplier = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((supplierId: string) => supplierId)
  .handler(async ({ context, data: supplierId }) => (await data()).deleteSupplier(context.userId, supplierId));

export const savePurchase = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).savePurchase(context.userId, input as never));

export const markPurchaseReceived = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((purchaseId: string) => purchaseId)
  .handler(async ({ context, data: purchaseId }) =>
    (await data()).markPurchaseReceived(context.userId, purchaseId),
  );

export const listOperationalForms = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listOperationalForms(context.userId));

export const getOperationalForm = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((formId: string) => formId)
  .handler(async ({ context, data: formId }) =>
    (await data()).getOperationalForm(context.userId, formId),
  );

export const saveOperationalForm = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).saveOperationalForm(context.userId, input as never),
  );

export const transitionOperationalForm = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).transitionOperationalForm(context.userId, input as never),
  );

export const deleteOperationalForm = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((formId: string) => formId)
  .handler(async ({ context, data: formId }) =>
    (await data()).deleteOperationalForm(context.userId, formId),
  );

export const listCustomFormTemplates = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listCustomFormTemplates(context.userId));

export const listManagedCustomFormTemplates = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listManagedCustomFormTemplates(context.userId));

export const listCustomFormTemplateVersions = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((templateId: string) => templateId)
  .handler(async ({ context, data: templateId }) =>
    (await data()).listCustomFormTemplateVersions(context.userId, templateId),
  );

export const saveCustomFormTemplate = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).saveCustomFormTemplate(context.userId, input),
  );

export const setCustomFormTemplateActive = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).setCustomFormTemplateActive(context.userId, input),
  );

export const setCustomFormTemplatePublished = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).setCustomFormTemplatePublished(context.userId, input),
  );

export const listCustomFormSubmissions = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listCustomFormSubmissions(context.userId));

export const getCustomFormSubmission = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((submissionId: string) => submissionId)
  .handler(async ({ context, data: submissionId }) =>
    (await data()).getCustomFormSubmission(context.userId, submissionId),
  );

export const saveCustomFormSubmission = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).saveCustomFormSubmission(context.userId, input),
  );

export const transitionCustomFormSubmission = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).transitionCustomFormSubmission(context.userId, input),
  );

export const listCompliance = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listCompliance(context.userId));

export const saveCompliance = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).saveCompliance(context.userId, input as never));

export const deleteCompliance = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).deleteCompliance(context.userId, id));

export const listFiles = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: { entity: string; entityId: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).listFiles(context.userId, input.entity, input.entityId));

export const listCatalogThumbnails = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listCatalogThumbnails(context.userId));

export const uploadFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).uploadFile(context.userId, input as never));

export const getFile = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).getFile(context.userId, id));

export const deleteFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((fileId: string) => fileId)
  .handler(async ({ context, data: fileId }) => (await data()).deleteFile(context.userId, fileId));

export const createShareLink = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { kind: string; docId: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).createShareLink(context.userId, input.kind, input.docId));

export const listShareLinks = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: { kind: string; docId: string }) => input)
  .handler(async ({ context, data: input }) => (await data()).listShareLinks(context.userId, input.kind, input.docId));

export const revokeShareLink = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((shareToken: string) => shareToken)
  .handler(async ({ context, data: shareToken }) => (await data()).revokeShareLink(context.userId, shareToken));

export const logSend = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => z.object({
    entity: z.string().min(1).max(40),
    entityId: z.string().min(1).max(100),
    channel: z.string().min(1).max(40),
    recipientEmail: z.string().trim().email().max(254).optional(),
  }).parse(input))
  .handler(async ({ context, data: input }) =>
    (await data()).logSend(
      context.userId,
      input.entity,
      input.entityId,
      input.channel,
      input.recipientEmail,
    ),
  );

export const sendDocumentEmail = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: {
    to: string;
    entity: string;
    entityId: string;
    title: string;
    kind: string;
    message?: string;
  }) => input)
  .handler(async ({ context, data: input }) => {
    const { createShareLink, logSend } = await data();
    const { sendEmail, buildDocumentEmailHtml } = await import("../email.server.ts");
    const { customerPortalRegistrationUrl } = await import("../customer-portal-url.ts");

    const link = await createShareLink(context.userId, input.kind, input.entityId);
    const origin = process.env.BETTER_AUTH_URL || "https://desk.touchlineltd.co.ke";
    const viewUrl = `${origin}${link.path}`;
    const portalUrl = customerPortalRegistrationUrl(input.to);

    const html = buildDocumentEmailHtml({
      title: input.title,
      message: input.message,
      viewUrl,
      docType: input.entity.charAt(0).toUpperCase() + input.entity.slice(1),
      portalUrl,
    });

    const result = await sendEmail({
      to: input.to,
      subject: `${input.title} - Touchline Branding`,
      html,
      text: [
        input.title,
        input.message || "",
        `View document: ${viewUrl}`,
        "Keep your Touchline documents and updates in one place. Create an account using this same email:",
          portalUrl,
      ].filter(Boolean).join("\n\n"),
    });

    if (!result.ok) return result;

    try {
      await logSend(
        context.userId,
        input.entity,
        input.entityId,
        "email",
        input.to,
      );
      return { ...result, portalLinked: true };
    } catch (error) {
      console.error("Document email sent, but its customer-account link could not be recorded:", error);
      return {
        ...result,
        portalLinked: false,
        portalLinkWarning: "We could not confirm the customer-account link. Please check the client record before resending.",
      };
    }
  });

export const loadPublic = createServerFn({ method: "GET" })
  .validator((shareToken: string) => shareToken)
  .handler(async ({ data: shareToken }) => (await data()).loadPublic(shareToken));

export const dashboard = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).dashboard(context.userId));

export const report = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(
    (input?: { from?: string; to?: string; division?: "all" | "branding" | "signage" }) =>
      input ?? {},
  )
  .handler(async ({ context, data: input }) => (await data()).report(context.userId, input));

export const listAudit = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await data()).listAudit(context.userId));

export const checkMpesa = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((code: string) => code)
  .handler(async ({ context, data: code }) => (await data()).checkMpesa(context.userId, code));

// ---------------------------------------------------------------------------
// Rate Cards API
// ---------------------------------------------------------------------------

export const listRateCards = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((clientId?: string) => clientId)
  .handler(async ({ context, data: clientId }) => (await data()).listRateCards(context.userId, clientId));

export const getRateCard = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).getRateCard(context.userId, id));

export const saveRateCard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).saveRateCard(context.userId, input as never));

export const duplicateRateCard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; newTitle?: string }) => input)
  .handler(async ({ context, data: input }) =>
    (await data()).duplicateRateCard(context.userId, input.id, input.newTitle)
  );

export const deleteRateCard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => id)
  .handler(async ({ context, data: id }) => (await data()).deleteRateCard(context.userId, id));

export const saveRateCardItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).saveRateCardItem(context.userId, input as never));

export const importRateCardItems = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data: input }) => (await data()).importRateCardItems(context.userId, input as never));

export const deleteRateCardItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((itemId: string) => itemId)
  .handler(async ({ context, data: itemId }) => (await data()).deleteRateCardItem(context.userId, itemId));

export const createQuoteFromRateCard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      rateCardId: string;
      clientId?: string;
      projectTitle?: string;
      itemQuantities: { itemId: string; quantity: number }[];
    }) => input,
  )
  .handler(async ({ context, data: input }) =>
    (await data()).createQuoteFromRateCard(context.userId, input),
  );

export const getClientActiveRateCard = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((clientId: string) => clientId)
  .handler(async ({ context, data: clientId }) =>
    (await data()).getClientActiveRateCard(context.userId, clientId)
  );

export const createRateCardFromQuote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      quoteId: string;
      title?: string;
      kind?: "master" | "client";
      validFrom?: string;
      validUntil?: string;
    }) => input,
  )
  .handler(async ({ context, data: input }) =>
    (await data()).createRateCardFromQuote(context.userId, input),
  );


