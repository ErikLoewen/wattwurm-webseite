/* global URL */

export const HERO_PERSON_STATE_REASON = "hero-person-state";

export const HERO_PERSON_STATES = {
  STANDING: "standing",
  FALLING: "falling",
  FALLEN: "fallen",
  GETUP: "getup"
};

const HERO_PERSON_IMAGE_URLS = {
  standing: new URL(
    "../../../../assets/images/person-laptop.avif",
    import.meta.url
  ).href,
  fallingOne: new URL(
    "../../../../assets/images/person-laptop-falling-1.avif",
    import.meta.url
  ).href,
  fallingTwo: new URL(
    "../../../../assets/images/person-laptop-falling-2.avif",
    import.meta.url
  ).href,
  fallen: new URL(
    "../../../../assets/images/person-laptop-fallen.avif",
    import.meta.url
  ).href,
  getupOne: new URL(
    "../../../../assets/images/person-laptop-getup-1.avif",
    import.meta.url
  ).href,
  getupTwo: new URL(
    "../../../../assets/images/person-laptop-getup-2.avif",
    import.meta.url
  ).href
};

export const DEFAULT_HERO_PERSON_STATE_CONFIG = {
  imageSelector: ".hero-person",
  wrapSelector: ".hero-person-wrap",
  targetSelector: ".person-butt-zone",
  targetId: "hero-person-butt-zone",
  hookId: "hero-person-butt",
  sourceBindings: [
    {
      selector: ".text-digitalisierung",
      id: "hero-text-digitalisierung"
    },
    {
      selector: ".text-ampersand",
      id: "hero-text-ampersand"
    },
    {
      selector: ".text-ki",
      id: "hero-text-ki"
    }
  ],
  imageUrls: HERO_PERSON_IMAGE_URLS,
  standingImageUrl: HERO_PERSON_IMAGE_URLS.standing,
  fallenImageUrl: HERO_PERSON_IMAGE_URLS.fallen,
  standingTimeline: [
    createTimelineFrame({
      state: HERO_PERSON_STATES.GETUP,
      imageUrl: HERO_PERSON_IMAGE_URLS.getupOne,
      durationMs: 240,
      offsetX: "0px",
      offsetY: "14px",
      scaleX: 0.96,
      scaleY: 1.06,
      rotate: "8deg",
      transitionDurationMs: 90,
      transitionEasing: "ease-out"
    }),
    createTimelineFrame({
      state: HERO_PERSON_STATES.GETUP,
      imageUrl: HERO_PERSON_IMAGE_URLS.getupTwo,
      durationMs: 210,
      offsetX: "-6px",
      offsetY: "-6px",
      scaleX: 1.04,
      scaleY: 0.97,
      rotate: "3deg",
      transitionDurationMs: 90,
      transitionEasing: "ease-out"
    }),
    createTimelineFrame({
      state: HERO_PERSON_STATES.STANDING,
      imageUrl: HERO_PERSON_IMAGE_URLS.standing,
      durationMs: 120,
      offsetX: "0px",
      offsetY: "0px",
      scaleX: 1,
      scaleY: 1.1,
      rotate: "0deg",
      transitionDurationMs: 120,
      transitionEasing: "ease-out"
    }),
    createTimelineFrame({
      state: HERO_PERSON_STATES.STANDING,
      imageUrl: HERO_PERSON_IMAGE_URLS.standing,
      durationMs: 0,
      offsetX: "0px",
      offsetY: "0px",
      scaleX: 1,
      scaleY: 1,
      rotate: "0deg",
      transitionDurationMs: 120,
      transitionEasing: "ease-out"
    })
  ],
  fallenTimeline: [
    createTimelineFrame({
      state: HERO_PERSON_STATES.STANDING,
      imageUrl: HERO_PERSON_IMAGE_URLS.fallingOne,
      durationMs: 80,
      offsetX: "4px",
      offsetY: "10px",
      scaleX: 1,
      scaleY: 0.9,
      rotate: "-1deg",
      transitionDurationMs: 70,
      transitionEasing: "ease-in"
    }),
    createTimelineFrame({
      state: HERO_PERSON_STATES.FALLING,
      imageUrl: HERO_PERSON_IMAGE_URLS.fallingOne,
      durationMs: 20,
      offsetX: "4px",
      offsetY: "10px",
      scaleX: 0.85,
      scaleY: 1.35,
      rotate: "-1deg",
      transitionDurationMs: 70,
      transitionEasing: "ease-in"
    }),
    createTimelineFrame({
      state: HERO_PERSON_STATES.FALLING,
      imageUrl: HERO_PERSON_IMAGE_URLS.fallingOne,
      durationMs: 80,
      offsetX: "4px",
      offsetY: "10px",
      scaleX: 0.95,
      scaleY: 1.05,
      rotate: "-8deg",
      transitionDurationMs: 70,
      transitionEasing: "ease-in"
    }),
    createTimelineFrame({
      state: HERO_PERSON_STATES.FALLING,
      imageUrl: HERO_PERSON_IMAGE_URLS.fallingTwo,
      durationMs: 120,
      offsetX: "14px",
      offsetY: "24px",
      scaleX: 0.94,
      scaleY: 1.08,
      rotate: "-12deg",
      transitionDurationMs: 80,
      transitionEasing: "ease-in"
    }),
    createTimelineFrame({
      state: HERO_PERSON_STATES.FALLEN,
      imageUrl: HERO_PERSON_IMAGE_URLS.fallen,
      durationMs: 240,
      offsetX: "18px",
      offsetY: "30px",
      scaleX: 1.2,
      scaleY: 0.8,
      rotate: "-12deg",
      transitionDurationMs: 100,
      transitionEasing: "ease-out"
    }),
    createTimelineFrame({
      state: HERO_PERSON_STATES.FALLEN,
      imageUrl: HERO_PERSON_IMAGE_URLS.fallen,
      durationMs: 0,
      offsetX: "18px",
      offsetY: "30px",
      scaleX: 1,
      scaleY: 1,
      rotate: "-4deg",
      transitionDurationMs: 100,
      transitionEasing: "ease-out"
    })
  ]
};

function createTimelineFrame({
  state,
  imageUrl,
  durationMs,
  offsetX = "0px",
  offsetY = "0px",
  scaleX = 1,
  scaleY = 1,
  rotate = "0deg",
  transitionDurationMs = 0,
  transitionEasing = "linear"
}) {
  return {
    state,
    imageUrl,
    durationMs,
    offsetX,
    offsetY,
    scaleX,
    scaleY,
    rotate,
    transitionDurationMs,
    transitionEasing
  };
}
