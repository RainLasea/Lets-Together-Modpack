(() => {
  let IncomingDamageEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent')
  let maxDamageMultiplier = 1.2
  let curvePower = 2

  // 在护甲、抗性等减伤前调整伤害。
  NativeEvents.onEvent(IncomingDamageEvent, event => {
    let player = event.entity
    if (!player.isPlayer() || player.isCreative() || player.isSpectator()) return

    let sanity = letstogetherSanityHolder.get(player)
    if (sanity === null) return
    let insanity = Math.max(0, Math.min(1, sanity.getSanity()))
    let multiplier = 1 + Math.pow(insanity, curvePower) * (maxDamageMultiplier - 1)
    event.setAmount(event.getAmount() * multiplier)
  })
})()
