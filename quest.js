export const sites = {
  keeper: { x: 5, z: 10, title: 'Keeper Orin', action: 'Talk', glyph: 'feather' },
  mill: { x: 18, z: 2, title: 'The Old Watermill', action: 'Turn sluice', glyph: 'wheel' },
  shrine: { x: -25, z: 2, title: 'Whispering Grove', action: 'Play ocarina', glyph: 'music' },
  bell: { x: 0, z: -47, title: 'North Belfry', action: 'Ring bell', glyph: 'bell' },
};
export const freshQuest = () => ({ keeper: false, mill: false, shrine: false, finished: false });
export const echoes = (quest) => Number(quest.mill) + Number(quest.shrine);
export function destinations(quest) {
  if (quest.finished) return [];
  if (!quest.keeper) return ['keeper'];
  if (quest.mill && quest.shrine) return ['bell'];
  return ['mill', 'shrine'].filter((id) => !quest[id]);
}
export function objective(quest) {
  if (quest.finished) return 'Explore Merevale at your own pace.';
  if (!quest.keeper) return 'Speak to the keeper beside the path.';
  if (!quest.mill && !quest.shrine) return 'Recover the wind and water echoes.';
  if (!quest.mill) return 'Wake the wheel at the old watermill.';
  if (!quest.shrine) return 'Play the stones in Whispering Grove.';
  return 'Cross the bridge and ring the north bell.';
}
export function placeName(x, z) {
  if (x < -33 && z < -21) return 'Ashfall Ridge';
  if (x > 28 && z < -22) return 'Ochre Market';
  if (x > 32 && z > 6) return 'Sunmead Ranch';
  if (z < -54) return 'Merevale Keep';
  if (z < -30) return 'North Belfry';
  if (Math.abs(z + 15.5) < 5.5 && Math.abs(x) < 5) return 'Kingsbridge';
  if (x < -13 && z > -10 && z < 17) return 'Whispering Grove';
  if (x > 11 && z > -10 && z < 12) return 'Millbrook';
  return 'Merevale Field';
}
export function nearestSite(position, maximum = 3.6, ids = Object.keys(sites)) {
  let best = null,
    distance = maximum;
  for (const id of ids) {
    const site = sites[id],
      d = Math.hypot(position.x - site.x, position.z - site.z);
    if (d < distance) {
      best = id;
      distance = d;
    }
  }
  return best;
}
