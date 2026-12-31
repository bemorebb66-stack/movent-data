import { getStatus } from "./data";
/** Fixed display transform, not a probability or daily cross-sectional rank. */
export function anomalyScore(z:number){return Number.isFinite(z)?Math.round((50+50*Math.tanh(z/3))*10)/10:null}
export { getStatus };
