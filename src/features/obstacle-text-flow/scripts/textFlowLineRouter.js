const INITIAL_CURSOR = {
  segmentIndex: 0,
  graphemeIndex: 0
};
const MAX_LAYOUT_ITERATIONS = 500;
const MIN_SLOT_WIDTH = 1;

export function createObstacleAwareTextLayout({
  pretextAdapter,
  preparedEntry,
  typographySnapshot,
  containerRect,
  activePairs = []
} = {}) {
  const width = normalizePositiveNumber(containerRect?.width);
  const prepared = preparedEntry?.prepared;

  if (!width || !prepared || typeof pretextAdapter?.layoutNextLineRange !== "function") {
    return createEmptyLayout();
  }

  const lineHeight = getLineHeightPx(typographySnapshot);
  const lines = [];
  let cursor = {
    ...INITIAL_CURSOR
  };
  let y = 0;
  let iterationCount = 0;

  while (iterationCount < MAX_LAYOUT_ITERATIONS) {
    iterationCount += 1;

    const slot = selectFreeSlot({
      width,
      top: y,
      bottom: y + lineHeight,
      activePairs
    });

    if (!slot) {
      y += lineHeight;
      continue;
    }

    const range = pretextAdapter.layoutNextLineRange(
      prepared,
      cursor,
      Math.max(MIN_SLOT_WIDTH, slot.width)
    );

    if (!range) {
      break;
    }

    const line = pretextAdapter.materializeLineRange?.(prepared, range) || {};

    lines.push({
      text: line.text || "",
      x: slot.start,
      y,
      availableWidth: slot.width,
      occupiedWidth: Number.isFinite(line.width) ? line.width : range.width,
      lineHeight
    });

    if (cursorsEqual(cursor, range.end)) {
      break;
    }

    cursor = {
      ...range.end
    };
    y += lineHeight;
  }

  return {
    lines,
    contentHeight: lines.length ? y : 0,
    complete: iterationCount < MAX_LAYOUT_ITERATIONS,
    iterationCount
  };
}

function createEmptyLayout() {
  return {
    lines: [],
    contentHeight: 0,
    complete: true,
    iterationCount: 0
  };
}

function selectFreeSlot({
  width,
  top,
  bottom,
  activePairs
}) {
  const blockedIntervals = activePairs.map((pair) => {
    return getBlockedInterval({
      pair,
      top,
      bottom,
      width
    });
  }).filter(Boolean);
  const freeSlots = subtractBlockedIntervals({
    width,
    intervals: blockedIntervals
  });

  return pickWidestSlot(freeSlots);
}

function getBlockedInterval({
  pair,
  top,
  bottom,
  width
}) {
  const rect = pair?.localRect;

  if (!rect || rect.bottom <= top || rect.top >= bottom) {
    return null;
  }

  const start = clamp(rect.left, 0, width);
  const end = clamp(rect.right, 0, width);

  if (end <= start) {
    return null;
  }

  return {
    start,
    end
  };
}

function subtractBlockedIntervals({
  width,
  intervals
}) {
  const mergedIntervals = mergeIntervals(intervals);
  const slots = [];
  let cursor = 0;

  mergedIntervals.forEach((interval) => {
    if (interval.start > cursor) {
      slots.push(createSlot(cursor, interval.start));
    }

    cursor = Math.max(cursor, interval.end);
  });

  if (cursor < width) {
    slots.push(createSlot(cursor, width));
  }

  return slots.filter((slot) => {
    return slot.width > 0;
  });
}

function mergeIntervals(intervals) {
  return intervals.slice().sort((first, second) => {
    return first.start - second.start;
  }).reduce((mergedIntervals, interval) => {
    const previous = mergedIntervals.at(-1);

    if (!previous || interval.start > previous.end) {
      mergedIntervals.push({
        ...interval
      });
      return mergedIntervals;
    }

    previous.end = Math.max(previous.end, interval.end);
    return mergedIntervals;
  }, []);
}

function pickWidestSlot(slots) {
  return slots.slice().sort((first, second) => {
    if (second.width !== first.width) {
      return second.width - first.width;
    }

    return first.start - second.start;
  })[0] || null;
}

function createSlot(start, end) {
  return {
    start,
    end,
    width: end - start
  };
}

function getLineHeightPx(typographySnapshot = {}) {
  const fontSize = parseCssLength(typographySnapshot.fontSize) || 16;
  const lineHeight = typographySnapshot.lineHeight;

  if (typeof lineHeight === "number" && lineHeight > 0) {
    return lineHeight;
  }

  const lineHeightText = String(lineHeight || "").trim();
  const unitlessLineHeight = Number.parseFloat(lineHeightText);

  if (lineHeightText.endsWith("px") && unitlessLineHeight > 0) {
    return unitlessLineHeight;
  }

  if (
    unitlessLineHeight > 0 &&
    String(unitlessLineHeight) === lineHeightText
  ) {
    return unitlessLineHeight * fontSize;
  }

  return fontSize * 1.2;
}

function parseCssLength(value) {
  const parsedValue = Number.parseFloat(value);

  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : 0;
}

function normalizePositiveNumber(value) {
  const parsedValue = Number(value);

  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : 0;
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) {
    return min;
  }

  return Math.min(Math.max(value, min), max);
}

function cursorsEqual(firstCursor, secondCursor) {
  return (
    firstCursor?.segmentIndex === secondCursor?.segmentIndex &&
    firstCursor?.graphemeIndex === secondCursor?.graphemeIndex
  );
}
