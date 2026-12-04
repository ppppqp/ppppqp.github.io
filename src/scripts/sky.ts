// Some browsers restart CSS animations when a persisted node is reparented.
// Restore the running times as well as retaining the actual scene elements.
let cloudTimes: { element: Element; name: string; time: number; running: boolean }[] = [];
let swapStarted = 0;
document.addEventListener('astro:before-swap', () => {
  const scene = document.querySelector<HTMLElement>('#sky');
  swapStarted = performance.now();
  cloudTimes = (scene?.getAnimations({ subtree: true }) ?? [])
    .filter((animation): animation is CSSAnimation => animation instanceof CSSAnimation && animation.animationName.startsWith('cloud-'))
    .flatMap(animation => {
      const element = (animation.effect as KeyframeEffect | null)?.target;
      return element instanceof Element ? [{ element, name: animation.animationName, time: Number(animation.currentTime ?? 0), running: animation.playState === 'running' }] : [];
    });
});
document.addEventListener('astro:after-swap', () => {
  const elapsed = performance.now() - swapStarted;
  for (const { element, name, time, running } of cloudTimes) {
    const animation = element.getAnimations().find(item => item instanceof CSSAnimation && item.animationName === name);
    const expected = time + (running ? elapsed : 0);
    if (animation && Math.abs(Number(animation.currentTime ?? 0) - expected) > 50) animation.currentTime = expected;
  }
  cloudTimes = [];
});
