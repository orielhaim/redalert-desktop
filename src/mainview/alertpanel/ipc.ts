import { Electroview } from "electrobun/view";

export type AlertCard = {
	id: string;
	source: "alert" | "missiles" | "end";
	alertType?: string;
	title: string;
	cities: string[];
	instructions: string;
	receivedAt: number;
};

const rpc = Electroview.defineRPC({
	handlers: {
		requests: {},
		messages: {
			syncAlerts: ({ alerts }: { alerts: AlertCard[] }) => {
				window.dispatchEvent(
					new CustomEvent<AlertCard[]>("redalert:sync", { detail: alerts }),
				);
			},
		},
	},
});

export const electroview = new Electroview({ rpc });
