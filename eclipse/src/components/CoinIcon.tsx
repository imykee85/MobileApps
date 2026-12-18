import Svg, { Circle } from "react-native-svg";

// One coin, drawn exactly like the website's CoinIcon: two rings, the credit symbol everywhere credits or prices are shown.
export default function CoinIcon({ size = 16, color = "#000", strokeWidth = 2 }: { size?: number; color?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="12" r="9.5" />
      <Circle cx="12" cy="12" r="6" />
    </Svg>
  );
}
