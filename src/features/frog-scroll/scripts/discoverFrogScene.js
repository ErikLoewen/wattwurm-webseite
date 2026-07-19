const SELECTORS = Object.freeze({
  scene: "[data-frog-scene]",
  hero: ".hero-section",
  landingSection: "[data-frog-landing-section]",
  actor: "[data-frog-actor='real']",
  sketchActor: "[data-frog-actor='sketch']",
  viewport: ".frog-scroll__viewport",
  realLayer: ".frog-scroll__layer--real",
  sketchLayer: ".frog-scroll__layer--sketch"
});

export function discoverFrogScene({ root } = {}) {
  const scene = findScene(root);
  const actor = scene?.querySelector?.(SELECTORS.actor) || scene?.querySelector?.("[data-frog-actor]") || null;
  const elements = {
    scene,
    hero: scene?.querySelector?.(SELECTORS.hero) || null,
    landingSection: scene?.querySelector?.(SELECTORS.landingSection) || null,
    actor,
    sketchActor: scene?.querySelector?.(SELECTORS.sketchActor) || actor
  };

  elements.viewport = elements.actor?.querySelector?.(SELECTORS.viewport) || null;
  elements.realLayer = elements.viewport?.querySelector?.(SELECTORS.realLayer) || null;
  elements.sketchViewport = elements.sketchActor === elements.actor ? elements.viewport : elements.sketchActor?.querySelector?.(SELECTORS.viewport) || null;
  elements.sketchLayer = elements.sketchViewport?.querySelector?.(SELECTORS.sketchLayer) || null;

  const errors = validateElements(elements);

  return Object.freeze({
    valid: errors.length === 0,
    elements: Object.freeze(elements),
    errors: Object.freeze(errors)
  });
}

function findScene(root) {
  if (root?.matches?.(SELECTORS.scene)) {
    return root;
  }

  return root?.querySelector?.(SELECTORS.scene) || null;
}

function validateElements(elements) {
  const errors = [];

  addMissingError(errors, elements.scene, "scene");
  addMissingError(errors, elements.hero, "hero");
  addMissingError(errors, elements.landingSection, "landing section");
  addMissingError(errors, elements.actor, "actor");
  addMissingError(errors, elements.sketchActor, "sketch actor");
  addMissingError(errors, elements.viewport, "viewport");
  addMissingError(errors, elements.realLayer, "real layer");
  addMissingError(errors, elements.sketchLayer, "sketch layer");

  if (elements.scene && elements.hero && elements.hero.parentElement !== elements.scene) {
    errors.push("Hero must be a direct child of the frog scene.");
  }

  if (elements.scene && elements.landingSection?.parentElement !== elements.scene) {
    errors.push("Landing section must be a direct child of the frog scene.");
  }

  if (elements.actor && elements.viewport?.parentElement !== elements.actor) {
    errors.push("Viewport must be a direct child of the frog actor.");
  }

  if (elements.viewport && elements.realLayer?.parentElement !== elements.viewport) {
    errors.push("Real layer must be a direct child of the frog viewport.");
  }

  if (elements.sketchViewport && elements.sketchLayer?.parentElement !== elements.sketchViewport) {
    errors.push("Sketch layer must be a direct child of the frog viewport.");
  }

  return errors;
}

function addMissingError(errors, element, name) {
  if (!element) {
    errors.push(`Missing frog ${name}.`);
  }
}
