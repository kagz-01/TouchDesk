import { i as TSS_SERVER_FUNCTION, r as createServerFn } from "./ssr.mjs";
import { t as authMiddleware } from "./middleware-sOCpbr9Q.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/api-CMePpehu.js
var createServerRpc = (serverFnMeta, splitImportFn) => {
	const url = "/_serverFn/" + serverFnMeta.id;
	return Object.assign(splitImportFn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
async function data() {
	return import("./data.server-osRFsubg.mjs");
}
var getWorkspace_createServerFn_handler = createServerRpc({
	id: "4f145993ab5ba30ba898901935d15f99606acfc55aaa957dc55c940cf7844e55",
	name: "getWorkspace",
	filename: "src/lib/touchline/api.ts"
}, (opts) => getWorkspace.__executeServer(opts));
var getWorkspace = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(getWorkspace_createServerFn_handler, async ({ context }) => (await data()).loadWorkspace(context.userId));
var noteLogin_createServerFn_handler = createServerRpc({
	id: "ec0405fb1ad3bcbb0bd295190c5610794130a286e05dc9d5b12403d6b9fbcab1",
	name: "noteLogin",
	filename: "src/lib/touchline/api.ts"
}, (opts) => noteLogin.__executeServer(opts));
var noteLogin = createServerFn({ method: "POST" }).middleware([authMiddleware]).handler(noteLogin_createServerFn_handler, async ({ context }) => (await data()).noteLogin(context.userId));
var saveCompany_createServerFn_handler = createServerRpc({
	id: "1f68af44b83de7708854a4f53fdbd989dc2c96f2ae5091eb1939253dd9e9b868",
	name: "saveCompany",
	filename: "src/lib/touchline/api.ts"
}, (opts) => saveCompany.__executeServer(opts));
var saveCompany = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(saveCompany_createServerFn_handler, async ({ context, data: input }) => (await data()).saveCompany(context.userId, input));
var saveLogo_createServerFn_handler = createServerRpc({
	id: "a9ee51627f48b308235b17701b38b924a6c389caf7415f6f24746e1d2c3940be",
	name: "saveLogo",
	filename: "src/lib/touchline/api.ts"
}, (opts) => saveLogo.__executeServer(opts));
var saveLogo = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(saveLogo_createServerFn_handler, async ({ context, data: input }) => (await data()).saveLogo(context.userId, input.slot, input.dataUrl));
var listTeam_createServerFn_handler = createServerRpc({
	id: "29241d2ecb013b30e9d0c3e40b06d48dd4d8b6a8ce2e2b7911a821ce5833be31",
	name: "listTeam",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listTeam.__executeServer(opts));
var listTeam = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listTeam_createServerFn_handler, async ({ context }) => (await data()).listTeam(context.userId));
var addTeammate_createServerFn_handler = createServerRpc({
	id: "d3ed1645aaa32609b46d3490f3806815511d01897fc14a4fd96cd8cff9697505",
	name: "addTeammate",
	filename: "src/lib/touchline/api.ts"
}, (opts) => addTeammate.__executeServer(opts));
var addTeammate = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(addTeammate_createServerFn_handler, async ({ context, data: input }) => (await data()).addTeammate(context.userId, input.email, input.role));
var listClients_createServerFn_handler = createServerRpc({
	id: "f3d655e783f6e44ab2489271d6176b33869b99ba9f8fc0bde76d1e812a70edcf",
	name: "listClients",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listClients.__executeServer(opts));
var listClients = createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((q) => typeof q === "string" ? q : "").handler(listClients_createServerFn_handler, async ({ context, data: q }) => (await data()).listClients(context.userId, q));
var getClient_createServerFn_handler = createServerRpc({
	id: "644b62e46042266985905dca1a88f4358cf9c87750a7bf0a24ed65ffa563e7ec",
	name: "getClient",
	filename: "src/lib/touchline/api.ts"
}, (opts) => getClient.__executeServer(opts));
var getClient = createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(getClient_createServerFn_handler, async ({ context, data: id }) => (await data()).getClient(context.userId, id));
var saveClient_createServerFn_handler = createServerRpc({
	id: "99a9f1805e662625149849f69ac4d8ecb6c80c0b3de222fe9aee4a14ed39d956",
	name: "saveClient",
	filename: "src/lib/touchline/api.ts"
}, (opts) => saveClient.__executeServer(opts));
var saveClient = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(saveClient_createServerFn_handler, async ({ context, data: input }) => (await data()).saveClient(context.userId, input));
var saveContact_createServerFn_handler = createServerRpc({
	id: "0fa4d1a7ed7f3bf395f6129c38d267f605b745ce706c3ac27d9735f8f01ec8f6",
	name: "saveContact",
	filename: "src/lib/touchline/api.ts"
}, (opts) => saveContact.__executeServer(opts));
var saveContact = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(saveContact_createServerFn_handler, async ({ context, data: input }) => (await data()).saveContact(context.userId, input));
var deleteContact_createServerFn_handler = createServerRpc({
	id: "cfea086ca48772e202a0bb86c1fb4909bdf11f8c8af72047453d375fdefbf062",
	name: "deleteContact",
	filename: "src/lib/touchline/api.ts"
}, (opts) => deleteContact.__executeServer(opts));
var deleteContact = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => id).handler(deleteContact_createServerFn_handler, async ({ context, data: id }) => (await data()).deleteContact(context.userId, id));
var saveSite_createServerFn_handler = createServerRpc({
	id: "6d22e221a97b2a693292dc3a83ea4d3a5515a77ef1fe309bd66d588b978918a5",
	name: "saveSite",
	filename: "src/lib/touchline/api.ts"
}, (opts) => saveSite.__executeServer(opts));
var saveSite = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(saveSite_createServerFn_handler, async ({ context, data: input }) => (await data()).saveSite(context.userId, input));
var deleteSite_createServerFn_handler = createServerRpc({
	id: "3c45f4636b5d1174691bed890e4958e93ee3254ed4f28c77487824df1f2513e8",
	name: "deleteSite",
	filename: "src/lib/touchline/api.ts"
}, (opts) => deleteSite.__executeServer(opts));
var deleteSite = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => id).handler(deleteSite_createServerFn_handler, async ({ context, data: id }) => (await data()).deleteSite(context.userId, id));
var listCatalog_createServerFn_handler = createServerRpc({
	id: "cc8843423df256bebacecfd5e712bfb60b7dc8530b4f177c0469bbca6263df17",
	name: "listCatalog",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listCatalog.__executeServer(opts));
var listCatalog = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listCatalog_createServerFn_handler, async ({ context }) => (await data()).listCatalog(context.userId));
var saveCatalogItem_createServerFn_handler = createServerRpc({
	id: "9b92663e7973016937823d984a2e2b3cfe4cb8981504097c7a0cd8a9d8268260",
	name: "saveCatalogItem",
	filename: "src/lib/touchline/api.ts"
}, (opts) => saveCatalogItem.__executeServer(opts));
var saveCatalogItem = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(saveCatalogItem_createServerFn_handler, async ({ context, data: input }) => (await data()).saveCatalogItem(context.userId, input));
var listQuotes_createServerFn_handler = createServerRpc({
	id: "78c3ff658dfe2a11303dabdcb1d04d5d69323134d126814de54a4730796a9f93",
	name: "listQuotes",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listQuotes.__executeServer(opts));
var listQuotes = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listQuotes_createServerFn_handler, async ({ context }) => (await data()).listQuotes(context.userId));
var getQuote_createServerFn_handler = createServerRpc({
	id: "018b38a8f00580ae4536d3895cd2c26e67cfc0878d89d6007c8669a100e8a77d",
	name: "getQuote",
	filename: "src/lib/touchline/api.ts"
}, (opts) => getQuote.__executeServer(opts));
var getQuote = createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(getQuote_createServerFn_handler, async ({ context, data: id }) => (await data()).getQuote(context.userId, id));
var saveQuote_createServerFn_handler = createServerRpc({
	id: "9e1a36ff04339aa0577754a996fd7c5c7bb80cc45d8a83e92e9065d6e8e5e606",
	name: "saveQuote",
	filename: "src/lib/touchline/api.ts"
}, (opts) => saveQuote.__executeServer(opts));
var saveQuote = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(saveQuote_createServerFn_handler, async ({ context, data: input }) => (await data()).saveQuote(context.userId, input));
var setQuoteStatus_createServerFn_handler = createServerRpc({
	id: "94adf614e8663ff3bae02ced3a6f635f2dd05768cca8f43c90b2644b6ad38a05",
	name: "setQuoteStatus",
	filename: "src/lib/touchline/api.ts"
}, (opts) => setQuoteStatus.__executeServer(opts));
var setQuoteStatus = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(setQuoteStatus_createServerFn_handler, async ({ context, data: input }) => (await data()).setQuoteStatus(context.userId, input.id, input.status));
var reviseQuote_createServerFn_handler = createServerRpc({
	id: "ac11fbfb1243a10122fd2642ca30ccc91130e6be711a241762181f59595f6360",
	name: "reviseQuote",
	filename: "src/lib/touchline/api.ts"
}, (opts) => reviseQuote.__executeServer(opts));
var reviseQuote = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => id).handler(reviseQuote_createServerFn_handler, async ({ context, data: id }) => (await data()).reviseQuote(context.userId, id));
var duplicateQuote_createServerFn_handler = createServerRpc({
	id: "1dcc3da6a718ee143f9cf79ec2e6417dec7e6d68bc3d6f6a29fe9a1d4820b3f4",
	name: "duplicateQuote",
	filename: "src/lib/touchline/api.ts"
}, (opts) => duplicateQuote.__executeServer(opts));
var duplicateQuote = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => id).handler(duplicateQuote_createServerFn_handler, async ({ context, data: id }) => (await data()).duplicateQuote(context.userId, id));
var listJobs_createServerFn_handler = createServerRpc({
	id: "44429b3507be3b392e60bca01d7341efa4daa24bf2d2207ad7473f1007bee71e",
	name: "listJobs",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listJobs.__executeServer(opts));
var listJobs = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listJobs_createServerFn_handler, async ({ context }) => (await data()).listJobs(context.userId));
var getJob_createServerFn_handler = createServerRpc({
	id: "fd7d1e320d5293c40a020a1102441863c47c3620e7f7ad538990d1ce7a286c79",
	name: "getJob",
	filename: "src/lib/touchline/api.ts"
}, (opts) => getJob.__executeServer(opts));
var getJob = createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(getJob_createServerFn_handler, async ({ context, data: id }) => (await data()).getJob(context.userId, id));
var openJob_createServerFn_handler = createServerRpc({
	id: "2f48b53412b7775d3020430f2b55447d01fda3d9be163a69e2428f8db3d62ed2",
	name: "openJob",
	filename: "src/lib/touchline/api.ts"
}, (opts) => openJob.__executeServer(opts));
var openJob = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(openJob_createServerFn_handler, async ({ context, data: input }) => (await data()).openJob(context.userId, input.quoteId, input.lpoNumber));
var updateJob_createServerFn_handler = createServerRpc({
	id: "c4369b02f8265cafb9b94ab799313d2eed3137ca9bdca371b1c6ab5a5dd86e70",
	name: "updateJob",
	filename: "src/lib/touchline/api.ts"
}, (opts) => updateJob.__executeServer(opts));
var updateJob = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(updateJob_createServerFn_handler, async ({ context, data: input }) => (await data()).updateJob(context.userId, input));
var addExpense_createServerFn_handler = createServerRpc({
	id: "fb2b2b2c3ab43e57c77508459e30a8e033ea4d07fd87bc5130b9d0af31b894fa",
	name: "addExpense",
	filename: "src/lib/touchline/api.ts"
}, (opts) => addExpense.__executeServer(opts));
var addExpense = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(addExpense_createServerFn_handler, async ({ context, data: input }) => (await data()).addExpense(context.userId, input));
var listDeliveries_createServerFn_handler = createServerRpc({
	id: "07bf54d358800b47482cfa2501c544d56336f3d8c892607291e1fe4c2da52604",
	name: "listDeliveries",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listDeliveries.__executeServer(opts));
var listDeliveries = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listDeliveries_createServerFn_handler, async ({ context }) => (await data()).listDeliveries(context.userId));
var getDelivery_createServerFn_handler = createServerRpc({
	id: "ae3874751717fc6a8aef5772b16b68ba22a0c5e473e91ea01b21024bc51eb418",
	name: "getDelivery",
	filename: "src/lib/touchline/api.ts"
}, (opts) => getDelivery.__executeServer(opts));
var getDelivery = createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(getDelivery_createServerFn_handler, async ({ context, data: id }) => (await data()).getDelivery(context.userId, id));
var createDelivery_createServerFn_handler = createServerRpc({
	id: "43679c23e03180027c9ec13244e2ac034201801e6cbc2ae1924f421dcf3c42d0",
	name: "createDelivery",
	filename: "src/lib/touchline/api.ts"
}, (opts) => createDelivery.__executeServer(opts));
var createDelivery = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((jobId) => jobId).handler(createDelivery_createServerFn_handler, async ({ context, data: jobId }) => (await data()).createDelivery(context.userId, jobId));
var saveDelivery_createServerFn_handler = createServerRpc({
	id: "a94925cc1ffe7f35216ab980bc36e61065b1f90800f5590fa6765225b584f290",
	name: "saveDelivery",
	filename: "src/lib/touchline/api.ts"
}, (opts) => saveDelivery.__executeServer(opts));
var saveDelivery = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(saveDelivery_createServerFn_handler, async ({ context, data: input }) => (await data()).saveDelivery(context.userId, input));
var signDelivery_createServerFn_handler = createServerRpc({
	id: "7049648cb86d4db11c23eac70a62fd239f4d9239ba0375390a0f1ee944474b9c",
	name: "signDelivery",
	filename: "src/lib/touchline/api.ts"
}, (opts) => signDelivery.__executeServer(opts));
var signDelivery = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(signDelivery_createServerFn_handler, async ({ context, data: input }) => (await data()).signDelivery(context.userId, input.id, input.signedName, input.signatureData));
var listInvoices_createServerFn_handler = createServerRpc({
	id: "e512065f5f0fc169a178bc41f720daa181e4bcdd53826dd6a7398dd0a98f3206",
	name: "listInvoices",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listInvoices.__executeServer(opts));
var listInvoices = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listInvoices_createServerFn_handler, async ({ context }) => (await data()).listInvoices(context.userId));
var getInvoice_createServerFn_handler = createServerRpc({
	id: "c27d988c0ee938661cdf8347bc3da49bd9b50051b87d50fef947cdff6b5f88cb",
	name: "getInvoice",
	filename: "src/lib/touchline/api.ts"
}, (opts) => getInvoice.__executeServer(opts));
var getInvoice = createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(getInvoice_createServerFn_handler, async ({ context, data: id }) => (await data()).getInvoice(context.userId, id));
var createInvoice_createServerFn_handler = createServerRpc({
	id: "dd477133c3af03743ad75d76560a188f53976d58db890c1bda15fd23b6c82ff1",
	name: "createInvoice",
	filename: "src/lib/touchline/api.ts"
}, (opts) => createInvoice.__executeServer(opts));
var createInvoice = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createInvoice_createServerFn_handler, async ({ context, data: input }) => (await data()).createInvoice(context.userId, input));
var saveInvoice_createServerFn_handler = createServerRpc({
	id: "f14ce0638f532a3cd4613aae0adfa3c81d808c83ec9c67cc0c6c57ec869d8e2a",
	name: "saveInvoice",
	filename: "src/lib/touchline/api.ts"
}, (opts) => saveInvoice.__executeServer(opts));
var saveInvoice = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(saveInvoice_createServerFn_handler, async ({ context, data: input }) => (await data()).saveInvoice(context.userId, input));
var issueInvoice_createServerFn_handler = createServerRpc({
	id: "af5623e2fd2edbec65064f55ca4fa93c410575fe4afa004bf589d31072ee1be5",
	name: "issueInvoice",
	filename: "src/lib/touchline/api.ts"
}, (opts) => issueInvoice.__executeServer(opts));
var issueInvoice = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => id).handler(issueInvoice_createServerFn_handler, async ({ context, data: id }) => (await data()).issueInvoice(context.userId, id));
var createCreditNote_createServerFn_handler = createServerRpc({
	id: "d85561ccc58fda9978e44796e97a3db7ec08e78f8aaabc44f3d57b3a292d871c",
	name: "createCreditNote",
	filename: "src/lib/touchline/api.ts"
}, (opts) => createCreditNote.__executeServer(opts));
var createCreditNote = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createCreditNote_createServerFn_handler, async ({ context, data: input }) => (await data()).createCreditNote(context.userId, input.invoiceId, input.amountCents, input.reason));
var listPayments_createServerFn_handler = createServerRpc({
	id: "616677f959ab4b3065bf283ca8d26ada1c51dd569c08fb5ae5f77ff1ce3079e2",
	name: "listPayments",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listPayments.__executeServer(opts));
var listPayments = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listPayments_createServerFn_handler, async ({ context }) => (await data()).listPayments(context.userId));
var recordPayment_createServerFn_handler = createServerRpc({
	id: "e0952aef31824ccc89b70b9b0dc2ae8c31d0ad1cd8450f6940b402c1cbf1f191",
	name: "recordPayment",
	filename: "src/lib/touchline/api.ts"
}, (opts) => recordPayment.__executeServer(opts));
var recordPayment = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(recordPayment_createServerFn_handler, async ({ context, data: input }) => (await data()).recordPayment(context.userId, input));
var voidReceipt_createServerFn_handler = createServerRpc({
	id: "13ef7a8476e64286ea271819a846d84b8ce7fdf2f01fd49b5a6fe9d2b491e318",
	name: "voidReceipt",
	filename: "src/lib/touchline/api.ts"
}, (opts) => voidReceipt.__executeServer(opts));
var voidReceipt = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(voidReceipt_createServerFn_handler, async ({ context, data: input }) => (await data()).voidReceipt(context.userId, input.receiptId, input.reason));
var getReceipt_createServerFn_handler = createServerRpc({
	id: "3e9f4b91aa5b5c042efddee1ff7e75c5b97d1b81309460fefb7d6ee49d8122df",
	name: "getReceipt",
	filename: "src/lib/touchline/api.ts"
}, (opts) => getReceipt.__executeServer(opts));
var getReceipt = createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(getReceipt_createServerFn_handler, async ({ context, data: id }) => (await data()).getReceipt(context.userId, id));
var clientStatement_createServerFn_handler = createServerRpc({
	id: "69714c61506e9c91ad6d82dbc50c708d1e6e866d81baca04fa5ed7873658da2a",
	name: "clientStatement",
	filename: "src/lib/touchline/api.ts"
}, (opts) => clientStatement.__executeServer(opts));
var clientStatement = createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(clientStatement_createServerFn_handler, async ({ context, data: id }) => (await data()).clientStatement(context.userId, id));
var listRequests_createServerFn_handler = createServerRpc({
	id: "00783d5f4832ca1f944c1744f8b38daae304209db2d68a48b71c6e9cd9878bb8",
	name: "listRequests",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listRequests.__executeServer(opts));
var listRequests = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listRequests_createServerFn_handler, async ({ context }) => (await data()).listRequests(context.userId));
var convertRequest_createServerFn_handler = createServerRpc({
	id: "4614cd8f9887aa8b153908b46b4716e9facf817fb6f73d4cee42b74ee1f48d98",
	name: "convertRequest",
	filename: "src/lib/touchline/api.ts"
}, (opts) => convertRequest.__executeServer(opts));
var convertRequest = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => id).handler(convertRequest_createServerFn_handler, async ({ context, data: id }) => (await data()).convertRequest(context.userId, id));
var setRequestStatus_createServerFn_handler = createServerRpc({
	id: "feff82a816be9d9633ff8dd56ec4235081951aa962d116c4c6777087b0e971fa",
	name: "setRequestStatus",
	filename: "src/lib/touchline/api.ts"
}, (opts) => setRequestStatus.__executeServer(opts));
var setRequestStatus = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(setRequestStatus_createServerFn_handler, async ({ context, data: input }) => (await data()).setRequestStatus(context.userId, input.id, input.status));
var listSuppliers_createServerFn_handler = createServerRpc({
	id: "bdbd6393669f101eedc07f453e197df24644d481a41ab8ebb4c23b86efc54bcd",
	name: "listSuppliers",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listSuppliers.__executeServer(opts));
var listSuppliers = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listSuppliers_createServerFn_handler, async ({ context }) => (await data()).listSuppliers(context.userId));
var saveSupplier_createServerFn_handler = createServerRpc({
	id: "fbb4ae4294964f27bf986bb4d29fe5cfb41bd38a112767fcd4adbd1ef6347b41",
	name: "saveSupplier",
	filename: "src/lib/touchline/api.ts"
}, (opts) => saveSupplier.__executeServer(opts));
var saveSupplier = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(saveSupplier_createServerFn_handler, async ({ context, data: input }) => (await data()).saveSupplier(context.userId, input));
var savePurchase_createServerFn_handler = createServerRpc({
	id: "8cadfa7e590ff0c49cd1e87b9cdde34967aba27d980cf3f9ef9eba272eb51a4f",
	name: "savePurchase",
	filename: "src/lib/touchline/api.ts"
}, (opts) => savePurchase.__executeServer(opts));
var savePurchase = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(savePurchase_createServerFn_handler, async ({ context, data: input }) => (await data()).savePurchase(context.userId, input));
var listCompliance_createServerFn_handler = createServerRpc({
	id: "c25e0d0d71f3bbfad30b5deac4cd11a4192398af3ba0aaf46b4ef0b10a8dfb47",
	name: "listCompliance",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listCompliance.__executeServer(opts));
var listCompliance = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listCompliance_createServerFn_handler, async ({ context }) => (await data()).listCompliance(context.userId));
var saveCompliance_createServerFn_handler = createServerRpc({
	id: "fda7fec726f359806a6afc85b468334ff8df3a925afeadd0b5c92c8f0b15cd80",
	name: "saveCompliance",
	filename: "src/lib/touchline/api.ts"
}, (opts) => saveCompliance.__executeServer(opts));
var saveCompliance = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(saveCompliance_createServerFn_handler, async ({ context, data: input }) => (await data()).saveCompliance(context.userId, input));
var listFiles_createServerFn_handler = createServerRpc({
	id: "e3862cd8cffcdc9fd7f0f089ab09a8f1277317ba5e0cd9139c59c9396db7eccc",
	name: "listFiles",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listFiles.__executeServer(opts));
var listFiles = createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((input) => input).handler(listFiles_createServerFn_handler, async ({ context, data: input }) => (await data()).listFiles(context.userId, input.entity, input.entityId));
var uploadFile_createServerFn_handler = createServerRpc({
	id: "1e46687f9684f46592022652985e128c34510e56138e5eb8051bf13e8be3b61d",
	name: "uploadFile",
	filename: "src/lib/touchline/api.ts"
}, (opts) => uploadFile.__executeServer(opts));
var uploadFile = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(uploadFile_createServerFn_handler, async ({ context, data: input }) => (await data()).uploadFile(context.userId, input));
var getFile_createServerFn_handler = createServerRpc({
	id: "0874eede7a9a68c62ff66cdd6911d747882b71ac6ef21d088c14e2c5c4c03766",
	name: "getFile",
	filename: "src/lib/touchline/api.ts"
}, (opts) => getFile.__executeServer(opts));
var getFile = createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(getFile_createServerFn_handler, async ({ context, data: id }) => (await data()).getFile(context.userId, id));
var createShareLink_createServerFn_handler = createServerRpc({
	id: "d8c4ae02075f5e93d205f9411751e8a76cac83aace63fe78a9d0ea13a393b630",
	name: "createShareLink",
	filename: "src/lib/touchline/api.ts"
}, (opts) => createShareLink.__executeServer(opts));
var createShareLink = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createShareLink_createServerFn_handler, async ({ context, data: input }) => (await data()).createShareLink(context.userId, input.kind, input.docId));
var logSend_createServerFn_handler = createServerRpc({
	id: "753c35fe694eaaf092046408267ab0afe8695485c9aa40bc4e8c513be829650a",
	name: "logSend",
	filename: "src/lib/touchline/api.ts"
}, (opts) => logSend.__executeServer(opts));
var logSend = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(logSend_createServerFn_handler, async ({ context, data: input }) => (await data()).logSend(context.userId, input.entity, input.entityId, input.channel));
var loadPublic_createServerFn_handler = createServerRpc({
	id: "cef00129ff83b23138e1d6f3e1079f2d85ea031b7500db91e8e65490c852d23a",
	name: "loadPublic",
	filename: "src/lib/touchline/api.ts"
}, (opts) => loadPublic.__executeServer(opts));
var loadPublic = createServerFn({ method: "GET" }).validator((shareToken) => shareToken).handler(loadPublic_createServerFn_handler, async ({ data: shareToken }) => (await data()).loadPublic(shareToken));
var dashboard_createServerFn_handler = createServerRpc({
	id: "48696bc43a255579e9634e20a52608597a41f1872bd898bb9245f251620b260d",
	name: "dashboard",
	filename: "src/lib/touchline/api.ts"
}, (opts) => dashboard.__executeServer(opts));
var dashboard = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(dashboard_createServerFn_handler, async ({ context }) => (await data()).dashboard(context.userId));
var report_createServerFn_handler = createServerRpc({
	id: "be7314e3c286f5187d801ad2bbb705787dacdc36e2c43d3837d5a51e00476712",
	name: "report",
	filename: "src/lib/touchline/api.ts"
}, (opts) => report.__executeServer(opts));
var report = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(report_createServerFn_handler, async ({ context }) => (await data()).report(context.userId));
var listAudit_createServerFn_handler = createServerRpc({
	id: "5b91b152408572931549d40bdf3899135a1ac3214284fa235875d5d33d5008c0",
	name: "listAudit",
	filename: "src/lib/touchline/api.ts"
}, (opts) => listAudit.__executeServer(opts));
var listAudit = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(listAudit_createServerFn_handler, async ({ context }) => (await data()).listAudit(context.userId));
var checkMpesa_createServerFn_handler = createServerRpc({
	id: "b5b6d6a0844de064e03a0a11a45b80b4b894ad7b3f7ab3d87004a442f682b9ed",
	name: "checkMpesa",
	filename: "src/lib/touchline/api.ts"
}, (opts) => checkMpesa.__executeServer(opts));
var checkMpesa = createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((code) => code).handler(checkMpesa_createServerFn_handler, async ({ context, data: code }) => (await data()).checkMpesa(context.userId, code));
//#endregion
export { addExpense_createServerFn_handler, addTeammate_createServerFn_handler, checkMpesa_createServerFn_handler, clientStatement_createServerFn_handler, convertRequest_createServerFn_handler, createCreditNote_createServerFn_handler, createDelivery_createServerFn_handler, createInvoice_createServerFn_handler, createShareLink_createServerFn_handler, dashboard_createServerFn_handler, deleteContact_createServerFn_handler, deleteSite_createServerFn_handler, duplicateQuote_createServerFn_handler, getClient_createServerFn_handler, getDelivery_createServerFn_handler, getFile_createServerFn_handler, getInvoice_createServerFn_handler, getJob_createServerFn_handler, getQuote_createServerFn_handler, getReceipt_createServerFn_handler, getWorkspace_createServerFn_handler, issueInvoice_createServerFn_handler, listAudit_createServerFn_handler, listCatalog_createServerFn_handler, listClients_createServerFn_handler, listCompliance_createServerFn_handler, listDeliveries_createServerFn_handler, listFiles_createServerFn_handler, listInvoices_createServerFn_handler, listJobs_createServerFn_handler, listPayments_createServerFn_handler, listQuotes_createServerFn_handler, listRequests_createServerFn_handler, listSuppliers_createServerFn_handler, listTeam_createServerFn_handler, loadPublic_createServerFn_handler, logSend_createServerFn_handler, noteLogin_createServerFn_handler, openJob_createServerFn_handler, recordPayment_createServerFn_handler, report_createServerFn_handler, reviseQuote_createServerFn_handler, saveCatalogItem_createServerFn_handler, saveClient_createServerFn_handler, saveCompany_createServerFn_handler, saveCompliance_createServerFn_handler, saveContact_createServerFn_handler, saveDelivery_createServerFn_handler, saveInvoice_createServerFn_handler, saveLogo_createServerFn_handler, savePurchase_createServerFn_handler, saveQuote_createServerFn_handler, saveSite_createServerFn_handler, saveSupplier_createServerFn_handler, setQuoteStatus_createServerFn_handler, setRequestStatus_createServerFn_handler, signDelivery_createServerFn_handler, updateJob_createServerFn_handler, uploadFile_createServerFn_handler, voidReceipt_createServerFn_handler };
