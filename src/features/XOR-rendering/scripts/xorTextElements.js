export function getXorTextElements({
  editableElements
}) {
  return editableElements
    .filter((element) => {
      return element instanceof Element;
    })
    .filter((element) => {
      return element.dataset.xorText === "true";
    });
}
