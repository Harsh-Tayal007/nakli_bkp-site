let lockCount = 0;

export function lockScroll() {
  lockCount++;
  document.documentElement.classList.add("scroll-locked");
}

export function unlockScroll() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    document.documentElement.classList.remove("scroll-locked");
  }
}
