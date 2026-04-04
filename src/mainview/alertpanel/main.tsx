import { StrictMode, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
	AlertTriangle,
	Bell,
	MapPin,
	Radio,
	ShieldOff,
	Timer,
	X,
} from "lucide-react";
import "./index.css";
import { electroview, type AlertPanelSnapshot } from "./ipc";

function formatDuration(totalSeconds: number) {
	const s = Math.max(0, Math.floor(totalSeconds));
	const m = Math.floor(s / 60);
	const r = s % 60;
	return `${m}:${r.toString().padStart(2, "0")}`;
}

function formatTypeLabel(type: string) {
	const t = type.toLowerCase();
	if (t === "missiles") return "Missile alert";
	if (t === "newsflash") return "Early warning";
	return `${type} alert`;
}

function AlertPanel() {
	const [snapshot, setSnapshot] = useState<AlertPanelSnapshot | null>(null);

	useEffect(() => {
		const onState = (e: Event) => {
			const detail = (e as CustomEvent<AlertPanelSnapshot>).detail;
			setSnapshot(detail && typeof detail === "object" ? detail : null);
		};
		window.addEventListener("redalert:state", onState);
		return () => window.removeEventListener("redalert:state", onState);
	}, []);

	const countdownOn = snapshot?.countdownEnabled !== false;

	const hasAnything = useMemo(() => {
		if (!snapshot) return false;
		if (snapshot.newsFlash && snapshot.newsFlash.cities.length > 0) return true;
		if (snapshot.alerts.some((a) => a.cities.length > 0)) return true;
		if (snapshot.ending && snapshot.ending.cities.length > 0) return true;
		return false;
	}, [snapshot]);

	return (
		<div className="flex min-h-0 flex-col gap-3 p-3 font-sans antialiased">
			{!hasAnything ? (
				<p className="rounded-2xl border border-white/10 bg-black/40 px-4 py-6 text-center text-sm text-white/60 backdrop-blur-xl">
					No active alerts.
				</p>
			) : (
				<>
					{snapshot?.newsFlash && snapshot.newsFlash.cities.length > 0 ? (
						<section className="relative overflow-hidden rounded-2xl border border-sky-400/40 bg-sky-950/80 backdrop-blur-xl shadow-2xl">
							<div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,var(--tw-gradient-stops))] from-sky-300/20 via-transparent to-transparent opacity-30" />
							<div className="relative space-y-3 p-4">
								<div className="flex items-start justify-between gap-2">
									<div className="flex items-center gap-2">
										<Bell
											className="size-5 shrink-0 text-sky-300"
											strokeWidth={2}
											aria-hidden
										/>
										<div>
											<p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-sky-200/70">
												Early warning
											</p>
											<h2 className="text-base font-semibold leading-snug text-white">
												{snapshot.newsFlash.title || "Early warning"}
											</h2>
										</div>
									</div>
								</div>
								<div className="flex flex-wrap items-start gap-1.5">
									<MapPin
										className="mt-0.5 size-3.5 shrink-0 text-white/40"
										strokeWidth={2}
										aria-hidden
									/>
									<p className="text-sm leading-relaxed text-white/85">
										{snapshot.newsFlash.cities.join(", ")}
									</p>
								</div>
								{snapshot.newsFlash.instructions ? (
									<p className="border-t border-white/10 pt-2 text-sm leading-relaxed text-white/65">
										{snapshot.newsFlash.instructions}
									</p>
								) : null}
							</div>
						</section>
					) : null}

					{(snapshot?.alerts ?? []).map((block) => (
						<section
							key={block.type}
							className={[
								"relative overflow-hidden rounded-2xl border backdrop-blur-xl shadow-2xl",
								block.type.toLowerCase() === "missiles"
									? "border-amber-400/40 bg-amber-950/80"
									: "border-red-400/45 bg-red-950/85",
							].join(" ")}
						>
							<div
								className={[
									"pointer-events-none absolute inset-0 opacity-[0.12]",
									block.type.toLowerCase() === "missiles"
										? "bg-[radial-gradient(ellipse_at_top_right,var(--tw-gradient-stops))] from-amber-300 via-transparent to-transparent"
										: "bg-[radial-gradient(ellipse_at_top_right,var(--tw-gradient-stops))] from-red-400 via-amber-200/80 to-transparent",
								].join(" ")}
							/>
							<div className="relative space-y-3 p-4">
								<div className="flex items-center gap-2">
									{block.type.toLowerCase() === "missiles" ? (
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
											{formatTypeLabel(block.type)}
										</p>
										<h2 className="text-base font-semibold leading-snug text-white">
											{block.title || formatTypeLabel(block.type)}
										</h2>
									</div>
								</div>
								{block.cities.length > 0 ? (
									countdownOn ? (
										<ul className="space-y-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
											{block.cities.map((row) => (
												<li
													key={`${block.type}-${row.name}`}
													className="flex items-center justify-between gap-3 border-b border-white/[0.06] py-1.5 last:border-0 last:pb-0"
												>
													<span className="min-w-0 truncate text-sm text-white/85">
														{row.name}
													</span>
													<span className="flex shrink-0 items-center gap-1.5 tabular-nums text-sm text-amber-100/95">
														{row.expired ? (
															<>
																<AlertTriangle
																	className="size-4 text-amber-300"
																	strokeWidth={2}
																	aria-hidden
																/>
																<span className="sr-only">Timer ended</span>
															</>
														) : (
															<>
																<Timer className="size-3.5 text-amber-200/90" aria-hidden />
																{formatDuration(row.remainingSeconds)}
															</>
														)}
													</span>
												</li>
											))}
										</ul>
									) : (
										<ul className="space-y-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
											{block.cities.map((row) => (
												<li
													key={`${block.type}-${row.name}`}
													className="border-b border-white/[0.06] py-1 text-sm text-white/85 last:border-0 last:pb-0"
												>
													{row.name}
												</li>
											))}
										</ul>
									)
								) : null}
								{block.instructions ? (
									<p className="border-t border-white/10 pt-2 text-sm leading-relaxed text-white/70">
										{block.instructions}
									</p>
								) : null}
							</div>
						</section>
					))}

					{snapshot?.ending && snapshot.ending.cities.length > 0 ? (
						<section className="relative overflow-hidden rounded-2xl border border-emerald-400/35 bg-emerald-950/75 backdrop-blur-xl shadow-2xl">
							<div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,var(--tw-gradient-stops))] from-emerald-300/15 via-transparent to-transparent opacity-25" />
							<div className="relative space-y-3 p-4">
								<div className="flex items-center gap-2">
									<ShieldOff
										className="size-5 shrink-0 text-emerald-300"
										strokeWidth={2}
										aria-hidden
									/>
									<div>
										<p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-200/75">
											All clear
										</p>
										<h2 className="text-base font-semibold leading-snug text-white">
											{snapshot.ending.title || "End of alert"}
										</h2>
									</div>
								</div>
								<div className="flex flex-wrap items-start gap-1.5">
									<MapPin
										className="mt-0.5 size-3.5 shrink-0 text-white/40"
										strokeWidth={2}
										aria-hidden
									/>
									<p className="text-sm leading-relaxed text-white/85">
										{snapshot.ending.cities.map((c) => c.name).join(", ")}
									</p>
								</div>
								{snapshot.ending.instructions ? (
									<p className="border-t border-white/10 pt-2 text-sm leading-relaxed text-white/65">
										{snapshot.ending.instructions}
									</p>
								) : null}
							</div>
						</section>
					) : null}
				</>
			)}
		</div>
	);
}

function App() {
	return (
		<div className="flex max-h-[min(100vh,720px)] min-h-0 flex-col">
			<header className="electrobun-webkit-app-region-drag flex shrink-0 items-center justify-between gap-2 rounded-t-2xl border border-b-0 border-white/10 bg-black/55 px-3 py-2.5 backdrop-blur-xl">
				<p className="flex-1 text-center text-xs font-semibold tracking-wide text-white/70">
					RedAlert — drag to move
				</p>
				<button
					type="button"
					onClick={() => void electroview.rpc.request.dismissAlert({})}
					className="electrobun-webkit-app-region-no-drag rounded-lg p-1.5 text-white/45 transition hover:bg-white/10 hover:text-white"
					aria-label="Close alerts"
				>
					<X className="size-4" strokeWidth={2} />
				</button>
			</header>
			<div className="electrobun-webkit-app-region-no-drag min-h-0 flex-1 overflow-y-auto rounded-b-2xl border border-t-0 border-white/10 bg-black/25 backdrop-blur-md">
				<AlertPanel />
			</div>
		</div>
	);
}

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
