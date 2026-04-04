import { Electroview } from "electrobun/view";

export type AlertCityTimer = {
	name: string;
	remainingSeconds: number;
	expired: boolean;
};

export type AlertPanelSnapshot = {
	newsFlash: {
		title: string;
		instructions: string;
		cities: string[];
	} | null;
	alerts: Array<{
		type: string;
		title: string;
		instructions: string;
		cities: AlertCityTimer[];
	}>;
	ending: {
		title: string;
		instructions: string;
		cities: Array<{ name: string; removeAt: number }>;
	} | null;
	countdownEnabled: boolean;
};

const rpc = Electroview.defineRPC({
	handlers: {
		requests: {},
		messages: {
			syncAlertState: ({ state }: { state: AlertPanelSnapshot }) => {
				window.dispatchEvent(
					new CustomEvent<AlertPanelSnapshot>("redalert:state", { detail: state }),
				);
			},
		},
	},
});

export const electroview = new Electroview({ rpc });
