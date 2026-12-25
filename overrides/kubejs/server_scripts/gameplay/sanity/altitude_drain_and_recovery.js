(() => {
  let sanityHeight = {
    safeY: 63,
    topY: 190,
    maxLossPercentPerSecond: 0.2,
    maxRecoveryPercentPerSecond: 0.2,
    recoveryLinearWeight: 1 / 3.5
  }

  PlayerEvents.tick(event => {
    let player = event.player
    if (!player.isAlive() || player.isCreative() || player.isSpectator()) return

    let rule = sanityHeight
    let y = player.y
    if (y === rule.safeY) return

    let sanity = letstogetherSanityHolder.get(player)
    if (sanity === null) return

    let recovering = y > rule.safeY
    let factor
    if (recovering) {
      let height = Math.max(0, 1 - (y - rule.safeY) / (rule.topY - rule.safeY))
      factor = (1 - height * height + rule.recoveryLinearWeight * (1 - height)) /
        (1 + rule.recoveryLinearWeight)
    } else {
      let bottomY = player.serverLevel().getMinBuildHeight()
      let depth = Math.min(1, (rule.safeY - y) / Math.max(1, rule.safeY - bottomY))
      factor = depth * depth
    }
    let rate = recovering ? -rule.maxRecoveryPercentPerSecond : rule.maxLossPercentPerSecond
    let changePerTick = factor * rate / 100 / 20

    sanity.setSanity(Math.max(0, Math.min(1, sanity.getSanity() + changePerTick)))
  })
})()
