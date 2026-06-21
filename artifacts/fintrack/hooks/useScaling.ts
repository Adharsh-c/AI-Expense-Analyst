import { useWindowDimensions } from "react-native";

export function useScaling() {
  const { width, height } = useWindowDimensions();

  const isSmall = width < 375;
  const isTiny = width < 340;
  const isCompact = height < 700;

  const fs = (base: number) => {
    if (isTiny) return base - 3;
    if (isSmall) return base - 1;
    return base;
  };

  const sp = (base: number) => {
    if (isTiny) return Math.round(base * 0.75);
    if (isSmall) return Math.round(base * 0.88);
    return base;
  };

  const icon = (base: number) => {
    if (isSmall) return base - 2;
    return base;
  };

  return { width, height, isSmall, isTiny, isCompact, fs, sp, icon };
}
