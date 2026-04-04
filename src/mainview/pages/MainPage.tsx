import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Bell, Loader2, MapPin, Search, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { electroview } from '@/lib/ipc';
import iconUrl from '@/assets/logo.png';

const RED = 'oklch(0.62 0.22 25)';

type SyncResult =
	| { ok: true; cityCount: number; pagesFetched: number; totalFromApi: number }
	| { ok: false; error: string };

function isSyncOk(r: SyncResult): r is Extract<SyncResult, { ok: true }> {
	return r.ok === true;
}

export default function MainPage() {
	const [allNames, setAllNames] = useState<string[]>([]);
	const [selected, setSelected] = useState<string[]>([]);
	const [countdownEnabled, setCountdownEnabled] = useState(true);
	const [query, setQuery] = useState('');
	const [openSuggest, setOpenSuggest] = useState(false);
	const [loading, setLoading] = useState(true);
	const [saveError, setSaveError] = useState<string | null>(null);
	const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

	const load = useCallback(async () => {
		const rpc = electroview.rpc;
		if (!rpc) {
			setSaveError('Could not load settings.');
			return;
		}
		setLoading(true);
		setSaveError(null);
		try {
			const [namesRes, prefs] = await Promise.all([
				rpc.request.getCityPickerNames() as Promise<{ names: string[] }>,
				rpc.request.getNotificationPreferences() as Promise<{
					selectedCities: string[];
					countdownEnabled: boolean;
				}>,
			]);
			setAllNames(Array.isArray(namesRes.names) ? namesRes.names : []);
			setSelected(
				Array.isArray(prefs.selectedCities) ? [...prefs.selectedCities] : [],
			);
			setCountdownEnabled(prefs.countdownEnabled !== false);
		} catch {
			setSaveError('Could not load settings.');
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	useEffect(() => {
		let cancelled = false;
		async function ensureCatalog() {
			const rpc = electroview.rpc;
			if (!rpc) return;
			try {
				const file = (await rpc.request.catalogFileExists()) as {
					exists: boolean;
				};
				if (cancelled || file.exists) return;
				const result = (await rpc.request.syncCitiesCatalog()) as SyncResult;
				if (!cancelled && !isSyncOk(result)) {
					console.warn('[MainPage] Catalog sync:', result.error);
				}
				if (!cancelled) {
					const namesRes = (await rpc.request.getCityPickerNames()) as {
						names: string[];
					};
					setAllNames(Array.isArray(namesRes.names) ? namesRes.names : []);
				}
			} catch {
				// background — ignore
			}
		}
		void ensureCatalog();
		return () => {
			cancelled = true;
		};
	}, []);

	const persist = useCallback(
		async (nextSelected: string[], nextCountdown: boolean) => {
			const rpc = electroview.rpc;
			if (!rpc) {
				setSaveError('Could not save settings.');
				return;
			}
			setSaveError(null);
			try {
				const res = (await rpc.request.setNotificationPreferences({
					selectedCities: nextSelected,
					countdownEnabled: nextCountdown,
				})) as { ok?: boolean; error?: string };
				if (res.ok === false) {
					setSaveError(res.error ?? 'Could not save settings.');
				}
			} catch {
				setSaveError('Could not save settings.');
			}
		},
		[],
	);

	const scheduleSave = useCallback(
		(nextSelected: string[], nextCountdown: boolean) => {
			if (saveTimer.current) clearTimeout(saveTimer.current);
			saveTimer.current = setTimeout(() => {
				void persist(nextSelected, nextCountdown);
			}, 400);
		},
		[persist],
	);

	useEffect(() => {
		return () => {
			if (saveTimer.current) clearTimeout(saveTimer.current);
		};
	}, []);

	const suggestions = useMemo(() => {
		const q = query.trim();
		if (!q) return [];
		const lower = q.toLowerCase();
		const selectedSet = new Set(selected);
		return allNames
			.filter((n) => !selectedSet.has(n) && n.toLowerCase().includes(lower))
			.slice(0, 12);
	}, [allNames, query, selected]);

	function addCity(name: string) {
		const t = name.trim();
		if (!t || selected.includes(t)) return;
		const next = [...selected, t];
		setSelected(next);
		setQuery('');
		setOpenSuggest(false);
		scheduleSave(next, countdownEnabled);
	}

	function removeCity(name: string) {
		const next = selected.filter((c) => c !== name);
		setSelected(next);
		scheduleSave(next, countdownEnabled);
	}

	function onCountdownChange(checked: boolean) {
		setCountdownEnabled(checked);
		scheduleSave(selected, checked);
	}

	return (
		<div className="min-h-screen bg-[oklch(0.09_0_0)] text-white flex flex-col overflow-hidden">
			<div
				className="pointer-events-none fixed inset-0 opacity-[0.03]"
				style={{
					backgroundImage:
						'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)',
					backgroundSize: '40px 40px',
				}}
			/>
			<div
				className="pointer-events-none fixed -top-40 -right-40 h-[480px] w-[480px] rounded-full blur-3xl"
				style={{ background: RED, opacity: 0.08 }}
			/>

			<header className="relative z-10 border-b border-white/[0.06] px-6 py-5 lg:px-10">
				<div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
					<div className="flex min-w-0 items-center gap-3">
						<div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
							<span
								className="absolute inset-0 rounded-full animate-ping"
								style={{ background: RED, opacity: 0.2 }}
							/>
							<img
								src={iconUrl}
								alt=""
								className="relative h-9 w-9 rounded-full object-cover"
								onError={(e) => {
									e.currentTarget.style.display = 'none';
								}}
							/>
						</div>
						<div className="min-w-0">
							<p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/35">
								RedAlert Desktop
							</p>
						</div>
					</div>
				</div>
			</header>

			<main className="relative z-10 flex-1 overflow-y-auto px-6 py-10 lg:px-10">
				<div className="mx-auto max-w-2xl space-y-8">
					<motion.div
						initial={{ opacity: 0, y: 12 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.45, ease: 'easeOut' }}
						className="space-y-2"
					>
						<div className="flex items-center gap-2 text-white/90">
							<Bell className="h-5 w-5" style={{ color: RED }} />
							<h2 className="text-xl font-semibold tracking-tight">Notifications</h2>
						</div>
						<p className="max-w-xl text-sm leading-relaxed text-white/45">
							Choose which cities should surface alerts on this device. Leave the list
							empty to receive every city included in incoming alerts. Countdowns use
							your downloaded city catalog.
						</p>
					</motion.div>

					<motion.div
						initial={{ opacity: 0, y: 14 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.45, delay: 0.05, ease: 'easeOut' }}
					>
						<Card className="border-white/[0.08] bg-white/[0.03] text-white ring-white/10">
							<CardHeader className="border-b border-white/[0.06] pb-4">
								<div className="flex items-start gap-3">
									<div
										className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04]"
									>
										<MapPin className="h-5 w-5 text-white/70" />
									</div>
									<div className="min-w-0 flex-1 space-y-1">
										<CardTitle className="text-base text-white">Cities</CardTitle>
										<CardDescription className="text-white/40">
											Search and add cities from your local catalog. Empty selection
											means all cities.
										</CardDescription>
									</div>
								</div>
							</CardHeader>
							<CardContent className="space-y-5 pt-5">
								{loading ? (
									<div className="flex items-center gap-2 text-sm text-white/50">
										<Loader2 className="h-4 w-4 animate-spin" />
										Loading…
									</div>
								) : (
									<>
										<div className="space-y-2">
											<Label className="text-xs text-white/45" htmlFor="city-search">
												Add cities
											</Label>
											<div className="relative">
												<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
												<Input
													id="city-search"
													value={query}
													onChange={(e) => {
														setQuery(e.target.value);
														setOpenSuggest(true);
													}}
													onFocus={() => setOpenSuggest(true)}
													onBlur={() => {
														window.setTimeout(() => setOpenSuggest(false), 120);
													}}
													placeholder="Type to search…"
													autoComplete="off"
													className="h-11 border-white/[0.1] bg-black/25 pl-10 text-white placeholder:text-white/25"
												/>
												{openSuggest && suggestions.length > 0 ? (
													<ul className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-auto rounded-xl border border-white/[0.1] bg-[oklch(0.12_0_0)] py-1 shadow-2xl">
														{suggestions.map((name) => (
															<li key={name}>
																<button
																	type="button"
																	className="w-full px-3 py-2 text-left text-sm text-white/90 hover:bg-white/[0.06]"
																	onMouseDown={(e) => e.preventDefault()}
																	onClick={() => addCity(name)}
																>
																	{name}
																</button>
															</li>
														))}
													</ul>
												) : null}
											</div>
										</div>

										<div className="space-y-2">
											<p className="text-xs text-white/38">
												{selected.length === 0
													? 'No filter — you will receive alerts for all cities in each event.'
													: `Only these ${selected.length} cities will be shown:`}
											</p>
											{selected.length > 0 ? (
												<div className="flex flex-wrap gap-2">
													{selected.map((name) => (
														<Badge
															key={name}
															variant="secondary"
															className="border-white/10 bg-white/[0.06] pr-1 text-white/90"
														>
															<span className="max-w-[200px] truncate">{name}</span>
															<button
																type="button"
																className="electrobun-webkit-app-region-no-drag ml-1 rounded-full p-0.5 text-white/45 hover:bg-white/10 hover:text-white"
																onClick={() => removeCity(name)}
																aria-label={`Remove ${name}`}
															>
																<X className="h-3 w-3" />
															</button>
														</Badge>
													))}
												</div>
											) : null}
										</div>

										<div className="flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-black/20 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
											<div className="space-y-1">
												<p className="text-sm font-medium text-white/90">
													Shelter countdown
												</p>
												<p className="text-xs text-white/38">
													When off, alert lists show city names only — no timers or
													warning icons.
												</p>
											</div>
											<Switch
												checked={countdownEnabled}
												onCheckedChange={(v) => onCountdownChange(Boolean(v))}
												label={countdownEnabled ? 'On' : 'Off'}
												labelSide="left"
												className="shrink-0"
											/>
										</div>

										{saveError ? (
											<p className="text-xs text-red-400/90">{saveError}</p>
										) : null}

										{allNames.length === 0 && !loading ? (
											<p className="text-xs text-white/35">
												City names will appear here after the catalog finishes
												downloading in the background.
											</p>
										) : null}
									</>
								)}
							</CardContent>
						</Card>
					</motion.div>
				</div>
			</main>
		</div>
	);
}
