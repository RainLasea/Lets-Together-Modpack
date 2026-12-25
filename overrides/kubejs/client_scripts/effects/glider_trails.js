// Each deployed glider keeps one Photon effect alive until the canopy closes.
(() => {
  if (!Platform.isLoaded('vc_gliders') || !Platform.isLoaded('photon')) return

  let GliderUtil = Java.loadClass('net.venturecraft.gliders.util.GliderUtil')
  let FXHelper = Java.loadClass('com.lowdragmc.photon.client.fx.FXHelper')
  let EntityEffect = Java.loadClass('com.lowdragmc.photon.client.fx.EntityEffectExecutor')
  let AutoRotate = Java.loadClass('com.lowdragmc.photon.client.fx.EntityEffectExecutor$AutoRotate')
  let effectId = ID.mc('letstogether:glider_trails')

  // The .fx places the air trails slightly inside the neutral outer canopy edge.
  // Lateral offsets +/-0.95, rear offset -0.6875, in blocks.
  let canopyHeight = 2.527
  let rangeSquared = 48 * 48
  let teleportSquared = 8 * 8
  let active = new Map()
  let world = null
  let fx = null
  let clock = 0
  let retryAt = 0
  let warned = false
  let initialized = false

  function stop(effect, immediate) {
    let runtime = effect.getRuntime()
    if (runtime !== null) runtime.destroy(immediate)
    let bucket = EntityEffect.CACHE.get(effect.entity)
    if (bucket !== null) {
      bucket.remove(effect)
      if (bucket.isEmpty()) EntityEffect.CACHE.remove(effect.entity)
    }
  }
  function clear() {
    active.forEach(entry => stop(entry.effect, true))
    active.clear()
    fx = null
  }
  function clearOrphans() {
    // A client script reload must also retire runtimes from the previous script.
    let iterator = EntityEffect.CACHE.entrySet().iterator()
    while (iterator.hasNext()) {
      let bucket = iterator.next().getValue()
      for (let i = bucket.size() - 1; i >= 0; i--) {
        let effect = bucket.get(i)
        if (String(effect.getFx().getFxLocation()) !== String(effectId)) continue
        let runtime = effect.getRuntime()
        if (runtime !== null) runtime.destroy(true)
        bucket.remove(i)
      }
      if (bucket.isEmpty()) iterator.remove()
    }
  }
  function eligible(player, viewer) {
    return player.isAlive() && !player.isSpectator() && !player.isInvisibleTo(viewer) &&
      player.distanceToEntitySqr(viewer) <= rangeSquared && GliderUtil.isGlidingWithActiveGlider(player)
  }
  function begin(level, player) {
    if (fx === null) {
      fx = FXHelper.getFX(effectId)
      if (fx === null) throw new Error('Missing Photon FX: ' + effectId)
    }
    let effect = new EntityEffect(fx, level, player, AutoRotate.XROT)
    // Photon follows eye position. Anchor height is relative to the feet.
    effect.setOffset(new Vec3f(0, canopyHeight - player.getEyeHeight(), 0))
    // XROT adds -90 degrees; compensate so local X spans the player's body.
    effect.setRotation(new Quaternionf().rotateY(Math.PI / 2))
    effect.setAllowMulti(true)
    effect.start()
    let runtime = effect.getRuntime()
    if (runtime === null) throw new Error('Photon did not start glider trails')
    effect.updateFXObjectFrame(runtime.getRoot(), 1)
    return effect
  }

  ClientEvents.loggedOut(() => {
    clear()
    clearOrphans()
    world = null
    retryAt = 0
  })
  ClientEvents.tick(event => {
    clock++
    let level = Client.level
    let viewer = event.player
    if (!initialized) {
      clearOrphans()
      initialized = true
    }
    if (level !== world) {
      clear()
      world = level
      retryAt = 0
    }
    if (level === null || viewer === null) return
    // F3+T: stop old geometry and resolve the reloaded FX after the overlay closes.
    if (Client.getOverlay() !== null) {
      clear()
      return
    }
    if (clock < retryAt) return

    try {
      let seen = new Set()
      let players = level.players
      for (let i = 0; i < players.size(); i++) {
        let player = players.get(i)
        if (!eligible(player, viewer)) continue
        let key = String(player.uuid)
        let entry = active.get(key)
        let position = player.position()
        if (entry !== undefined) {
          let runtime = entry.effect.getRuntime()
          let teleported = position.distanceToSqr(entry.position) > teleportSquared
          if (entry.player !== player || teleported || !runtime.isValid() || runtime.isFinished()) {
            stop(entry.effect, true)
            active.delete(key)
            entry = undefined
            fx = null
          }
        }
        if (entry === undefined) {
          active.set(key, { effect: begin(level, player), player, position })
        } else {
          entry.effect.setOffset(new Vec3f(0, canopyHeight - player.getEyeHeight(), 0))
          entry.position = position
        }
        seen.add(key)
      }
      active.forEach((entry, key) => {
        if (seen.has(key)) return
        // Natural wing closure stops emission; remaining trail fades over 0.6 s.
        stop(entry.effect, entry.player.isRemoved() || !entry.player.isAlive())
        active.delete(key)
      })
    } catch (failure) {
      clear()
      retryAt = clock + 200
      if (!warned) {
        console.warn('[Glider trails] ' + failure)
        warned = true
      }
    }
  })
})()
