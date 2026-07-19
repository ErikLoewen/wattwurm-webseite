import {
  layoutNextLineRange,
  materializeLineRange,
  prepareWithSegments
} from "@chenglou/pretext";

const defaultPretextApi = {
  layoutNextLineRange,
  materializeLineRange,
  prepareWithSegments
};

export function createPretextAdapter({
  pretextApi = defaultPretextApi
} = {}) {
  return {
    prepareWithSegments: pretextApi.prepareWithSegments,
    layoutNextLineRange: pretextApi.layoutNextLineRange,
    materializeLineRange: pretextApi.materializeLineRange,

    getCapabilities() {
      return {
        prepareWithSegments: typeof pretextApi.prepareWithSegments === "function",
        layoutNextLineRange: typeof pretextApi.layoutNextLineRange === "function",
        materializeLineRange: typeof pretextApi.materializeLineRange === "function"
      };
    }
  };
}
