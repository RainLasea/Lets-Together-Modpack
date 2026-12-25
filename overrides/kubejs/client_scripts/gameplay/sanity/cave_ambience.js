// Insanity speeds up vanilla cave ambience buildup.
(() => {
  let rule = {
    // 0.005 adds at most 0.5 percentage points of mood per second at 20 TPS.
    maxExtraMoodPerSecond: 0.005,
    curvePower: 2
  }

  let SanityHolder = Java.loadClass('guivnf.sanity_renewed.capability.SanityHolder')
  let BiomeAmbientSoundsHandler = Java.loadClass('net.minecraft.client.resources.sounds.BiomeAmbientSoundsHandler')
  let FieldUtils = Java.loadClass('org.apache.commons.lang3.reflect.FieldUtils')
  let Float = Java.loadClass('java.lang.Float')
  let ClientTickPre = Java.loadClass('net.neoforged.neoforge.client.event.ClientTickEvent$Pre')

  NativeEvents.onEvent(ClientTickPre, () => {
    let player = Client.player
    let level = Client.level
    if (player === null || level === null || Client.isPaused()) return
    if (!player.isAlive() || player.isCreative() || player.isSpectator()) return
    if (!level.hasChunkAt(player.blockPosition())) return

    let sanity = SanityHolder.get(player)
    if (sanity === null) return

    // The mod stores insanity: 0 is fully sane, 1 is fully insane.
    let insanity = Math.max(0, Math.min(1, sanity.getSanity()))
    let gain = Math.pow(insanity, rule.curvePower) * rule.maxExtraMoodPerSecond / 20
    if (gain <= 0) return

    // Match vanilla's biome lookup for mood sounds.
    let biome = level.getBiomeManager()
      .getNoiseBiomeAtPosition(player.getX(), player.getY(), player.getZ()).value()
    if (biome.getAmbientMood().isEmpty()) return

    // The mood counter and the player's ambient sound handlers are private.
    let handlers = FieldUtils.readDeclaredField(player, 'ambientSoundHandlers', true)
    for (let i = 0; i < handlers.size(); i++) {
      let handler = handlers.get(i)
      if (!(handler instanceof BiomeAmbientSoundsHandler)) continue

      // Vanilla ticks next: it applies light recovery, plays the sound at 1, and resets.
      FieldUtils.writeDeclaredField(handler, 'moodiness', Float.valueOf(handler.getMoodiness() + gain), true)
      break
    }
  })
})()
