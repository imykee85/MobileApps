// The web app on a phone is laid out about a third wider than the screen and shrunk to fit (its phone layout script draws a 428 pt iPhone as 570 CSS px). The app does the same so every
// screen has the web's proportions: everything below the root is drawn SCALE times smaller. Sizes read from the window must be divided by SCALE.
import { Dimensions } from "react-native";
export const SCALE = 428 / 570;
export const vw = () => Dimensions.get("window").width / SCALE;
export const vh = () => Dimensions.get("window").height / SCALE;
// The web pages pad their sides with clamp(16px, 4%, 48px) of the page width.
export const sidePad = () => Math.min(48, Math.max(16, vw() * 0.04));
// An iOS point size written as the CSS value the scaled app needs (Apple's sizes stay exact after the snap in AppText).
export const pt = (n: number) => n / SCALE;
