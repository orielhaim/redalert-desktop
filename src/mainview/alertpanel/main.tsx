import { StrictMode, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { AlertTriangle, MapPin, Radio, ShieldOff, X } from "lucide-react";
import "./index.css";
import { electroview, type AlertCard } from "./ipc";

function AlertList() {
	const [alerts, setAlerts] = useState<AlertCard[]>([]);

	useEffect(() => {
		const onSync = (e: Event) => {
			const detail = (e as CustomEvent<AlertCard[]>).detail;
			setAlerts(Array.isArray(detail) ? detail : []);
		};
		window.addEventListener("redalert:sync", onSync);
		return () => window.removeEventListener("redalert:sync", onSync);
	}, []);

	const dismiss = useCallback(async (id: string) => {
		await electroview.rpc.request.dismissAlert({ id });
	}, []);

	return (
		<div className="flex min-h-0 flex-col gap-3 p-3 font-sans antialiased">
			{alerts.length === 0 ? (
				<p className="rounded-2xl border border-white/10 bg-black/40 px-4 py-6 text-center text-sm text-white/60 backdrop-blur-xl">
					No active alerts.
				</p>
			) : (
				alerts.map((a) => (
					<article
						key={a.id}
						className={[
							"relative overflow-hidden rounded-2xl border backdrop-blur-xl shadow-2xl",
							a.source === "end"
								? "border-emerald-400/35 bg-emerald-950/75"
								: a.source === "missiles" || a.alertType === "missiles"
									? "border-amber-400/40 bg-amber-950/80"
									: "border-red-400/45 bg-red-950/85",
						].join(" ")}
					>
						<div
							className={[
								"pointer-events-none absolute inset-0 opacity-[0.12]",
								a.source === "end"
									? "bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-300 via-transparent to-transparent"
									: "bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-red-400 via-amber-200/80 to-transparent",
							].join(" ")}
						/>
						<div className="relative p-4">
							<div className="flex items-start justify-between gap-3">
								<div className="flex items-center gap-2">
									{a.source === "end" ? (
										<ShieldOff
											className="size-5 shrink-0 text-emerald-300"
											strokeWidth={2}
											aria-hidden
										/>
									) : a.source === "missiles" ||
										a.alertType === "missiles" ? (
										<Radio
											className="size-5 shrink-0 text-amber-300"
											strokeWidth={2}
											aria-hidden
										/>
									) : (
										<AlertTriangle
											className="size-5 shrink-0 text-red-300"
											strokeWidth={2}
											aria-hidden
										/>
									)}
									<div>
										<p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/50">
											{a.source === "end"
												? "All clear"
												: a.source === "missiles" ||
														a.alertType === "missiles"
													? "Missile alert"
													: "Emergency alert"}
										</p>
										<h2 className="mt-0.5 text-base font-semibold leading-snug text-white">
											{a.title}
										</h2>
									</div>
								</div>
								<button
									type="button"
									onClick={() => void dismiss(a.id)}
									className="electrobun-webkit-app-region-no-drag rounded-lg p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white"
									aria-label="Dismiss alert"
								>
									<X className="size-4" strokeWidth={2} />
								</button>
							</div>
							{a.cities.length > 0 ? (
								<div className="mt-3 flex flex-wrap items-start gap-1.5">
									<MapPin
										className="mt-0.5 size-3.5 shrink-0 text-white/40"
										strokeWidth={2}
										aria-hidden
									/>
									<p className="text-sm leading-relaxed text-white/85">
										{a.cities.join(", ")}
									</p>
								</div>
							) : null}
							{a.instructions ? (
								<p className="mt-2 border-t border-white/10 pt-2 text-sm leading-relaxed text-white/70">
									{a.instructions}
								</p>
							) : null}
						</div>
					</article>
				))
			)}
		</div>
	);
}

function App() {
	return (
		<div className="flex max-h-[min(100vh,720px)] min-h-0 flex-col">
			<header className="electrobun-webkit-app-region-drag shrink-0 rounded-t-2xl border border-b-0 border-white/10 bg-black/55 px-4 py-2.5 backdrop-blur-xl">
				<p className="text-center text-xs font-semibold tracking-wide text-white/70">
					RedAlert — drag to move
				</p>
			</header>
			<div className="electrobun-webkit-app-region-no-drag min-h-0 flex-1 overflow-y-auto rounded-b-2xl border border-t-0 border-white/10 bg-black/25 backdrop-blur-md">
				<AlertList />
			</div>
		</div>
	);
}

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
