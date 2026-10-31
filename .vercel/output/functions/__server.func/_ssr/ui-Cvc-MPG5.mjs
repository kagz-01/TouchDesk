import { o as __toESM } from "../_runtime.mjs";
import { S as Navigate, Z as require_react, m as useRouterState, w as require_jsx_runtime, x as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as getServerFnById, i as TSS_SERVER_FUNCTION, r as createServerFn } from "./ssr.mjs";
import { t as authMiddleware } from "./middleware-sOCpbr9Q.mjs";
import { i as signOut, t as authClient } from "./client-1vAx-gM_.mjs";
import { a as hasGateSessionMarker } from "./server-BYPFpqSZ.mjs";
import { i as Menu, n as Sun, r as Moon } from "../_libs/lucide-react.mjs";
import "../_libs/sonner.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/ui-Cvc-MPG5.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
/**
* Current user + loading state. Same behavior in live preview and when deployed:
*   - Auth enabled -> the real signed-in user; `user` is `null` while
*                            the session resolves (`isPending: true`) and when
*                            signed out (`isPending: false`). Session comes from
*                            Better Auth `useSession()` → `/api/auth/get-session`
*                            (cookie when deployed; bearer in live preview).
*   - Auth disabled (`VITE_AUTH_ENABLED=false`) -> `DEV_USER`, never pending.
*
* Protect a route by waiting out `isPending` before acting on `user` —
* redirecting on `user: null` alone bounces signed-in visitors to sign-in on
* every hard reload:
*
*   import { RedirectToSignIn } from "@/lib/auth/gates";
*   const { user, isPending } = useCurrentUserState();
*   if (isPending) return null;              // still resolving — don't redirect yet
*   if (!user) return <RedirectToSignIn />;  // definitely signed out
*
* `authEnabled` is a module-level constant fixed at load, so the guarded hook
* call keeps a stable hook order across every render of a given component.
*/
function useCurrentUserState() {
	return useSessionUserState();
}
function useSessionUserState() {
	const { data, isPending } = authClient.useSession();
	const id = data?.user.id;
	const displayName = data?.user.name ?? null;
	const primaryEmail = data?.user.email ?? null;
	const profileImageUrl = data?.user.image ?? null;
	const user = (0, import_react.useMemo)(() => id ? {
		id,
		displayName,
		primaryEmail,
		profileImageUrl,
		isDevFallback: false
	} : null, [
		id,
		displayName,
		primaryEmail,
		profileImageUrl
	]);
	return (0, import_react.useMemo)(() => ({
		user,
		isPending
	}), [user, isPending]);
}
/**
* Convenience view of `useCurrentUserState().user` for display (e.g.
* `user?.displayName ?? "Guest"`). NOTE: `null` means *loading OR signed out* —
* for redirects/guards use `useCurrentUserState()` and check `isPending`.
*/
function useCurrentUser() {
	return useCurrentUserState().user;
}
var subscribeToNothing = () => () => {};
var noGateSessionOnServer = () => false;
/**
* Auth state components — plain wrappers around `useCurrentUserState()`.
*
* With auth on, visitors are signed out until they authenticate — in the sandbox
* live preview too, which does real sign-in. The shared dev user appears only
* when auth is disabled (`VITE_AUTH_ENABLED=false`, the shipped default).
* While the session is still resolving, gates that care about signed-out state
* render nothing so there's no signed-out flash on hard reload.
*/
/** Where `RedirectToSignIn` sends signed-out visitors. Create this route. */
var SIGN_IN_PATH = "/login";
/**
* Client-side redirect to the sign-in route (TanStack `<Navigate>` — NOT a full
* `window.location` reload). A hard navigation re-bootstraps the SPA and re-runs
* session loading, which feels like a second "Loading…" on /login.
*
* Guard routes by waiting out `isPending` first (see `use-current-user`), then
* render this.
*/
function RedirectToSignIn({ to = SIGN_IN_PATH }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Navigate, { to });
}
/**
* Minimal signed-in identity chip + sign-out. Restyle freely (see the
* `design-ui` skill). Sign-out is only shown when auth is enabled (the
* disabled-auth dev user has nothing to sign out of) and the session is not
* gate-materialized — behind the gate the next request signs the viewer
* straight back in, so a sign-out control there is a broken loop.
*/
function UserButton() {
	const user = useCurrentUser();
	const [signingOut, setSigningOut] = (0, import_react.useState)(false);
	const gateSession = (0, import_react.useSyncExternalStore)(subscribeToNothing, hasGateSessionMarker, noGateSessionOnServer);
	if (!user) return null;
	const label = user.displayName ?? user.primaryEmail ?? "Account";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex items-center gap-2",
		children: [
			user.profileImageUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
				src: user.profileImageUrl,
				alt: "",
				className: "h-8 w-8 rounded-full object-cover"
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "grid h-8 w-8 place-items-center rounded-full bg-black/10 text-sm font-medium dark:bg-white/20",
				children: label.charAt(0).toUpperCase()
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-sm font-medium",
				children: label
			}),
			!gateSession && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				disabled: signingOut,
				onClick: () => {
					setSigningOut(true);
					signOut().catch(() => setSigningOut(false));
				},
				className: "cursor-pointer text-sm underline-offset-4 opacity-70 hover:underline disabled:cursor-wait disabled:no-underline",
				children: signingOut ? "Signing out…" : "Sign out"
			})
		]
	});
}
var createSsrRpc = (functionId) => {
	const url = "/_serverFn/" + functionId;
	const serverFnMeta = { id: functionId };
	const fn = async (...args) => {
		return (await getServerFnById(functionId, { origin: "server" }))(...args);
	};
	return Object.assign(fn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
var getWorkspace = createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("4f145993ab5ba30ba898901935d15f99606acfc55aaa957dc55c940cf7844e55"));
var noteLogin = createServerFn({ method: "POST" }).middleware([authMiddleware]).handler(createSsrRpc("ec0405fb1ad3bcbb0bd295190c5610794130a286e05dc9d5b12403d6b9fbcab1"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("1f68af44b83de7708854a4f53fdbd989dc2c96f2ae5091eb1939253dd9e9b868"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("a9ee51627f48b308235b17701b38b924a6c389caf7415f6f24746e1d2c3940be"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("29241d2ecb013b30e9d0c3e40b06d48dd4d8b6a8ce2e2b7911a821ce5833be31"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("d3ed1645aaa32609b46d3490f3806815511d01897fc14a4fd96cd8cff9697505"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((q) => typeof q === "string" ? q : "").handler(createSsrRpc("f3d655e783f6e44ab2489271d6176b33869b99ba9f8fc0bde76d1e812a70edcf"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("644b62e46042266985905dca1a88f4358cf9c87750a7bf0a24ed65ffa563e7ec"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("99a9f1805e662625149849f69ac4d8ecb6c80c0b3de222fe9aee4a14ed39d956"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("0fa4d1a7ed7f3bf395f6129c38d267f605b745ce706c3ac27d9735f8f01ec8f6"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("cfea086ca48772e202a0bb86c1fb4909bdf11f8c8af72047453d375fdefbf062"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("6d22e221a97b2a693292dc3a83ea4d3a5515a77ef1fe309bd66d588b978918a5"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("3c45f4636b5d1174691bed890e4958e93ee3254ed4f28c77487824df1f2513e8"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("cc8843423df256bebacecfd5e712bfb60b7dc8530b4f177c0469bbca6263df17"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("9b92663e7973016937823d984a2e2b3cfe4cb8981504097c7a0cd8a9d8268260"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("78c3ff658dfe2a11303dabdcb1d04d5d69323134d126814de54a4730796a9f93"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("018b38a8f00580ae4536d3895cd2c26e67cfc0878d89d6007c8669a100e8a77d"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("9e1a36ff04339aa0577754a996fd7c5c7bb80cc45d8a83e92e9065d6e8e5e606"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("94adf614e8663ff3bae02ced3a6f635f2dd05768cca8f43c90b2644b6ad38a05"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("ac11fbfb1243a10122fd2642ca30ccc91130e6be711a241762181f59595f6360"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("1dcc3da6a718ee143f9cf79ec2e6417dec7e6d68bc3d6f6a29fe9a1d4820b3f4"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("44429b3507be3b392e60bca01d7341efa4daa24bf2d2207ad7473f1007bee71e"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("fd7d1e320d5293c40a020a1102441863c47c3620e7f7ad538990d1ce7a286c79"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("2f48b53412b7775d3020430f2b55447d01fda3d9be163a69e2428f8db3d62ed2"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("c4369b02f8265cafb9b94ab799313d2eed3137ca9bdca371b1c6ab5a5dd86e70"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("fb2b2b2c3ab43e57c77508459e30a8e033ea4d07fd87bc5130b9d0af31b894fa"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("07bf54d358800b47482cfa2501c544d56336f3d8c892607291e1fe4c2da52604"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("ae3874751717fc6a8aef5772b16b68ba22a0c5e473e91ea01b21024bc51eb418"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((jobId) => jobId).handler(createSsrRpc("43679c23e03180027c9ec13244e2ac034201801e6cbc2ae1924f421dcf3c42d0"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("a94925cc1ffe7f35216ab980bc36e61065b1f90800f5590fa6765225b584f290"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("7049648cb86d4db11c23eac70a62fd239f4d9239ba0375390a0f1ee944474b9c"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("e512065f5f0fc169a178bc41f720daa181e4bcdd53826dd6a7398dd0a98f3206"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("c27d988c0ee938661cdf8347bc3da49bd9b50051b87d50fef947cdff6b5f88cb"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("dd477133c3af03743ad75d76560a188f53976d58db890c1bda15fd23b6c82ff1"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("f14ce0638f532a3cd4613aae0adfa3c81d808c83ec9c67cc0c6c57ec869d8e2a"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("af5623e2fd2edbec65064f55ca4fa93c410575fe4afa004bf589d31072ee1be5"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("d85561ccc58fda9978e44796e97a3db7ec08e78f8aaabc44f3d57b3a292d871c"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("616677f959ab4b3065bf283ca8d26ada1c51dd569c08fb5ae5f77ff1ce3079e2"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("e0952aef31824ccc89b70b9b0dc2ae8c31d0ad1cd8450f6940b402c1cbf1f191"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("13ef7a8476e64286ea271819a846d84b8ce7fdf2f01fd49b5a6fe9d2b491e318"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("3e9f4b91aa5b5c042efddee1ff7e75c5b97d1b81309460fefb7d6ee49d8122df"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("69714c61506e9c91ad6d82dbc50c708d1e6e866d81baca04fa5ed7873658da2a"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("00783d5f4832ca1f944c1744f8b38daae304209db2d68a48b71c6e9cd9878bb8"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("4614cd8f9887aa8b153908b46b4716e9facf817fb6f73d4cee42b74ee1f48d98"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("feff82a816be9d9633ff8dd56ec4235081951aa962d116c4c6777087b0e971fa"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("bdbd6393669f101eedc07f453e197df24644d481a41ab8ebb4c23b86efc54bcd"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("fbb4ae4294964f27bf986bb4d29fe5cfb41bd38a112767fcd4adbd1ef6347b41"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("8cadfa7e590ff0c49cd1e87b9cdde34967aba27d980cf3f9ef9eba272eb51a4f"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("c25e0d0d71f3bbfad30b5deac4cd11a4192398af3ba0aaf46b4ef0b10a8dfb47"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("fda7fec726f359806a6afc85b468334ff8df3a925afeadd0b5c92c8f0b15cd80"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("e3862cd8cffcdc9fd7f0f089ab09a8f1277317ba5e0cd9139c59c9396db7eccc"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("1e46687f9684f46592022652985e128c34510e56138e5eb8051bf13e8be3b61d"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).validator((id) => id).handler(createSsrRpc("0874eede7a9a68c62ff66cdd6911d747882b71ac6ef21d088c14e2c5c4c03766"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("d8c4ae02075f5e93d205f9411751e8a76cac83aace63fe78a9d0ea13a393b630"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((input) => input).handler(createSsrRpc("753c35fe694eaaf092046408267ab0afe8695485c9aa40bc4e8c513be829650a"));
createServerFn({ method: "GET" }).validator((shareToken) => shareToken).handler(createSsrRpc("cef00129ff83b23138e1d6f3e1079f2d85ea031b7500db91e8e65490c852d23a"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("48696bc43a255579e9634e20a52608597a41f1872bd898bb9245f251620b260d"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("be7314e3c286f5187d801ad2bbb705787dacdc36e2c43d3837d5a51e00476712"));
createServerFn({ method: "GET" }).middleware([authMiddleware]).handler(createSsrRpc("5b91b152408572931549d40bdf3899135a1ac3214284fa235875d5d33d5008c0"));
createServerFn({ method: "POST" }).middleware([authMiddleware]).validator((code) => code).handler(createSsrRpc("b5b6d6a0844de064e03a0a11a45b80b4b894ad7b3f7ab3d87004a442f682b9ed"));
var LINKS = [
	["/", "Dashboard"],
	["/requests", "Requests"],
	["/clients", "Clients"],
	["/quotes", "Quotations"],
	["/jobs", "Jobs"],
	["/deliveries", "Deliveries"],
	["/invoices", "Invoices"],
	["/payments", "Payments"],
	["/catalog", "Catalog"],
	["/suppliers", "Suppliers"],
	["/reports", "Reports"],
	["/compliance", "Compliance"],
	["/settings", "Settings"],
	["/guide", "Guide"]
];
function Splash() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "grid min-h-screen place-items-center px-6",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "text-center",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: "/brand/touchline-dark.png",
					alt: "Touchline",
					className: "theme-light-only mx-auto h-16 w-auto"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: "/brand/touchline-light.png",
					alt: "Touchline",
					className: "theme-dark-only mx-auto h-16 w-auto"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-4 font-display text-sm tracking-[0.3em] text-muted",
					children: "YOUR IMAGE . YOUR SUCCESS"
				})
			]
		})
	});
}
function Shell({ children }) {
	const { user, isPending } = useCurrentUserState();
	const [ws, setWs] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)("");
	const [open, setOpen] = (0, import_react.useState)(false);
	const path = useRouterState({ select: (s) => s.location.pathname });
	(0, import_react.useEffect)(() => {
		if (!user?.id) return;
		let gone = false;
		getWorkspace().then((next) => {
			if (!gone) setWs(next);
		}).catch((err) => {
			if (!gone) setError(err instanceof Error ? err.message : "Could not open Touchline");
		});
		if (!sessionStorage.getItem("tl-login-noted")) {
			sessionStorage.setItem("tl-login-noted", "1");
			noteLogin().catch(() => void 0);
		}
		return () => {
			gone = true;
		};
	}, [user?.id]);
	(0, import_react.useEffect)(() => {
		if (!ws) return;
		let timer = 0;
		const reset = () => {
			window.clearTimeout(timer);
			timer = window.setTimeout(() => {
				signOut().catch(() => void 0);
			}, ws.company.sessionIdleMinutes * 60 * 1e3);
		};
		reset();
		const events = ["pointerdown", "keydown"];
		events.forEach((event) => window.addEventListener(event, reset));
		return () => {
			window.clearTimeout(timer);
			events.forEach((event) => window.removeEventListener(event, reset));
		};
	}, [ws]);
	if (isPending || user && !ws && !error) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Splash, {});
	if (!user) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RedirectToSignIn, {});
	if (error) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "grid min-h-screen place-items-center px-6",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-md text-center",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "font-display text-2xl font-bold",
					children: "Touchline"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-3 text-muted",
					children: error
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-4 flex justify-center",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserButton, {})
				})
			]
		})
	});
	const toggleTheme = () => {
		const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
		document.documentElement.setAttribute("data-theme", next);
		localStorage.setItem("tl-theme", next);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-h-screen pb-24 lg:pb-0",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "lg:grid lg:grid-cols-[240px_1fr]",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
				className: `${open ? "block" : "hidden"} border-line bg-card lg:block lg:min-h-screen lg:border-r`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "px-4 py-5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/brand/touchline-dark.png",
							alt: "Touchline",
							className: "theme-light-only h-10 w-auto"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: "/brand/touchline-light.png",
							alt: "Touchline",
							className: "theme-dark-only h-10 w-auto"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-2 text-xs text-muted",
							children: ws?.role === "boss" ? "Boss" : ws?.role === "admin" ? "Admin" : "Viewer"
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
					className: "grid gap-1 px-3 pb-6",
					children: LINKS.map(([href, label]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: href,
						onClick: () => setOpen(false),
						className: `rounded-xl px-3 py-2 text-sm font-medium ${path === href ? "bg-action text-on-action" : "text-ink hover:bg-paper"}`,
						children: label
					}, href))
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "grid h-11 w-11 place-items-center rounded-xl border border-line lg:hidden",
						onClick: () => setOpen((v) => !v),
						"aria-label": "Menu",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Menu, { className: "size-5" })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "font-display text-sm font-semibold tracking-wide",
						children: "Touchline Branding Limited"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "grid h-11 w-11 place-items-center rounded-xl border border-line",
							onClick: toggleTheme,
							"aria-label": "Toggle colour mode",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sun, { className: "theme-dark-only size-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Moon, { className: "theme-light-only size-4" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserButton, {})]
					})
				]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "px-4 py-5 sm:px-6",
				children
			})] })]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("nav", {
			className: "no-print fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-card lg:hidden",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/",
					className: "grid min-h-14 place-items-center text-xs font-semibold",
					children: "Home"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/quotes/new",
					className: "grid min-h-14 place-items-center text-xs font-semibold",
					children: "Quote"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/invoices",
					className: "grid min-h-14 place-items-center text-xs font-semibold",
					children: "Invoice"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/clients",
					className: "grid min-h-14 place-items-center text-xs font-semibold",
					children: "Clients"
				})
			]
		})]
	});
}
function PageTitle({ title, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mb-5 flex flex-wrap items-end justify-between gap-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
			className: "font-display text-3xl font-extrabold tracking-tight text-balance",
			children: title
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "flex flex-wrap gap-2",
			children
		})]
	});
}
function Button({ variant = "primary", className = "", ...props }) {
	const look = {
		primary: "bg-action text-on-action",
		gold: "bg-gold text-on-gold",
		ghost: "border border-line bg-card text-ink",
		danger: "bg-danger text-on-action"
	}[variant];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		...props,
		className: `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-display text-sm font-semibold tracking-wide transition hover:opacity-90 disabled:opacity-50 ${look} ${className}`
	});
}
function Field({ label, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
		className: "grid gap-1 text-sm",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "font-medium text-muted",
			children: label
		}), children]
	});
}
var control = "min-h-11 w-full rounded-xl border border-line bg-card px-3 text-ink outline-none focus:border-gold";
function TextInput(props) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
		...props,
		className: `${control} ${props.className ?? ""}`
	});
}
//#endregion
export { Splash as a, useCurrentUserState as c, Shell as i, Field as n, TextInput as o, PageTitle as r, getWorkspace as s, Button as t };
