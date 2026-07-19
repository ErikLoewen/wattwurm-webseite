export function createFontToolbarElement() {
  const toolbar = document.createElement("div");
  const info = document.createElement("div");
  const label = document.createElement("span");
  const fontName = document.createElement("span");
  const previousButton = document.createElement("button");
  const nextButton = document.createElement("button");

  toolbar.classList.add("font-controls-toolbar", "hidden");
  toolbar.dataset.fontControl = "true";

  info.classList.add("font-controls-info");
  info.dataset.fontControlInfo = "true";

  label.classList.add("font-controls-label");
  label.dataset.fontControlLabel = "true";
  label.dataset.xorText = "true";
  label.textContent = "FONT:";

  fontName.classList.add("font-controls-font-name");
  fontName.dataset.fontControlName = "true";
  fontName.dataset.xorText = "true";
  fontName.textContent = "Default";

  previousButton.type = "button";
  previousButton.classList.add("font-controls-button");
  previousButton.dataset.fontAction = "previous";
  previousButton.dataset.fontPrev = "true";
  previousButton.dataset.xorText = "true";
  previousButton.textContent = "▴";
  previousButton.title = "Previous font";
  previousButton.ariaLabel = "Previous font";

  nextButton.type = "button";
  nextButton.classList.add("font-controls-button");
  nextButton.dataset.fontAction = "next";
  nextButton.dataset.fontNext = "true";
  nextButton.dataset.xorText = "true";
  nextButton.textContent = "▾";
  nextButton.title = "Next font";
  nextButton.ariaLabel = "Next font";

  info.append(label, fontName);
  toolbar.append(info, previousButton, nextButton);

  return {
    toolbar,
    previousButton,
    nextButton,
    fontNameElement: fontName
  };
}
