export const VIDEO_WIDTH = 720;
export const VIDEO_HEIGHT = 1280;
export const FPS = 30;
export const DURATION_FRAMES = 480;

export const SCENES = {
  intro: { from: 0, duration: 150 },
  step1: { from: 150, duration: 48 },
  step2: { from: 198, duration: 48 },
  step3: { from: 246, duration: 48 },
  step4: { from: 294, duration: 48 },
  step5: { from: 342, duration: 48 },
  cta: { from: 390, duration: 90 },
} as const;

export const SPRING_CONFIG = {
  damping: 12,
  stiffness: 100,
  mass: 0.8,
};

export const SUBTITLE_DELAY = 8;
export const GRAPHIC_DELAY = 12;
export const FADE_OUT_DURATION = 8;

export const STEPS = [
  {
    number: "1",
    title: "The contract sets your power",
    subtitle: "Clients test you before they trust you",
    graphics: ["moregraphic/1.png", "moregraphic/2.png"],
  },
  {
    number: "2",
    title: "Payment before work starts",
    subtitle: "Protect your time from day one",
    graphics: ["moregraphic/3.png"],
  },
  {
    number: "3",
    title: "The kickoff call changes everything",
    subtitle: "This is where real trust is built",
    graphics: ["moregraphic/4.png"],
  },
  {
    number: "4",
    title: "Expectations prevent 90% of conflicts",
    subtitle: "Set them in writing on day one",
    graphics: ["moregraphic/5.png", "moregraphic/6.png", "moregraphic/7.png", "moregraphic/8.png", "moregraphic/1.png"],
  },
  {
    number: "5",
    title: "The thank-you doc is your retention play",
    subtitle: "Most people skip it, then wonder why clients leave",
    graphics: ["moregraphic/2.png"],
  },
] as const;
