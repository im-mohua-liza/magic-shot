// Stratos ad and analytics hooks (see the site's CLAUDE.md).
// Sahil and Sahariar switch ads and analytics on once for the whole site. Until then:
// - track() does nothing.
// - offerReward() gives the reward straight away. Later it will show a rewarded ad first.

export function track(name, details = {}) {
  // Not live yet. Moments used: level_start, level_complete, level_restart,
  // reward_offered, reward_taken.
  void name;
  void details;
}

export function offerReward(onDone) {
  onDone();
}
