// The web app on a phone is laid out about a third wider than the screen and shrunk to fit (its phone layout script draws a 428 pt iPhone as 570 CSS px). The app does the same so every
// screen has the web's proportions: everything below the root is drawn SCALE times smaller. Sizes read from the window must be divided by SCALE.
import { Dimensions } from "react-native";
export const SCALE = 0.75;
export const vw = () => Dimensions.get("window").width / SCALE;
export const vh = () => Dimensions.get("window").height / SCALE;
