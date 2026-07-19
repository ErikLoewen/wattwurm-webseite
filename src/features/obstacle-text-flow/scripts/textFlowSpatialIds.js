import {
  TEXT_FLOW_CONTAINER_ROLE,
  TEXT_FLOW_OBSTACLE_ROLE
} from "./textFlowConstants.js";

const CONTAINER_PREFIX = `${TEXT_FLOW_CONTAINER_ROLE}:`;
const OBSTACLE_PREFIX = `${TEXT_FLOW_OBSTACLE_ROLE}:`;

export function getTextFlowContainerItemId(containerId) {
  return `${CONTAINER_PREFIX}${containerId}`;
}

export function getTextFlowObstacleItemId(obstacleId) {
  return `${OBSTACLE_PREFIX}${obstacleId}`;
}

export function isTextFlowSpatialItemId(itemId) {
  return (
    isTextFlowContainerItemId(itemId) ||
    isTextFlowObstacleItemId(itemId)
  );
}

export function isTextFlowContainerItemId(itemId) {
  return typeof itemId === "string" && itemId.startsWith(CONTAINER_PREFIX);
}

export function isTextFlowObstacleItemId(itemId) {
  return typeof itemId === "string" && itemId.startsWith(OBSTACLE_PREFIX);
}
