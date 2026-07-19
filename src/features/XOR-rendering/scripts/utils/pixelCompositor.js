const SAME_COLOR_TOLERANCE = 8;
const MIN_VISIBLE_ALPHA = 8;

export function compositeMaskIntoOutput({
  outputImageData,
  maskImageData,
  leftPx,
  topPx,
  color
}) {
  const outputData = outputImageData.data;
  const maskData = maskImageData.data;

  const outputWidth = outputImageData.width;
  const outputHeight = outputImageData.height;

  const maskWidth = maskImageData.width;
  const maskHeight = maskImageData.height;

  for (let maskY = 0; maskY < maskHeight; maskY += 1) {
    const outputY = topPx + maskY;

    if (outputY < 0 || outputY >= outputHeight) {
      continue;
    }

    for (let maskX = 0; maskX < maskWidth; maskX += 1) {
      const outputX = leftPx + maskX;

      if (outputX < 0 || outputX >= outputWidth) {
        continue;
      }

      const maskIndex = (maskY * maskWidth + maskX) * 4;
      const maskAlpha = maskData[maskIndex + 3];

      if (maskAlpha <= MIN_VISIBLE_ALPHA) {
        continue;
      }

      const outputIndex = (outputY * outputWidth + outputX) * 4;

      compositeColorIntoPixel({
        data: outputData,
        index: outputIndex,
        color,
        alpha: maskAlpha
      });
    }
  }
}

function compositeColorIntoPixel({
  data,
  index,
  color,
  alpha
}) {
  const outputAlpha = data[index + 3];

  if (outputAlpha <= MIN_VISIBLE_ALPHA) {
    setPixelColor({
      data,
      index,
      color,
      alpha
    });

    return;
  }

  const outputColor = {
    red: data[index],
    green: data[index + 1],
    blue: data[index + 2]
  };

  if (isSameColor(outputColor, color)) {
    clearPixel({
      data,
      index
    });

    return;
  }

  setPixelColor({
    data,
    index,
    color: mixColors(outputColor, color),
    alpha: Math.max(outputAlpha, alpha)
  });
}

function setPixelColor({
  data,
  index,
  color,
  alpha
}) {
  data[index] = color.red;
  data[index + 1] = color.green;
  data[index + 2] = color.blue;
  data[index + 3] = alpha;
}

function clearPixel({
  data,
  index
}) {
  data[index] = 0;
  data[index + 1] = 0;
  data[index + 2] = 0;
  data[index + 3] = 0;
}

function isSameColor(firstColor, secondColor) {
  return (
    Math.abs(firstColor.red - secondColor.red) <= SAME_COLOR_TOLERANCE &&
    Math.abs(firstColor.green - secondColor.green) <= SAME_COLOR_TOLERANCE &&
    Math.abs(firstColor.blue - secondColor.blue) <= SAME_COLOR_TOLERANCE
  );
}

function mixColors(firstColor, secondColor) {
  return {
    red: Math.round((firstColor.red + secondColor.red) / 2),
    green: Math.round((firstColor.green + secondColor.green) / 2),
    blue: Math.round((firstColor.blue + secondColor.blue) / 2)
  };
}