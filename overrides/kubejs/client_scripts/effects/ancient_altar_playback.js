// The altar server waits for the client to confirm its Photon resources and playback.
(() => {
  let KubeJSNet = Java.loadClass('dev.latvian.mods.kubejs.net.KubeJSNet')
  let payload = KubeJSNet.SEND_DATA_FROM_CLIENT.id()
  let hasPhoton = Platform.isLoaded('photon')
  let protocol = 'ancient-altar-v1'
  let effectIds = [ID.mc('letstogether:ancient_altar'), ID.mc('letstogether:ancient_altar_no_post')]
  let photon = null
  let ready = false
  let clock = 0
  let watches = []

  function resourcesValid() {
    for (let id of effectIds) {
      let effect = photon.helper.getFX(id)
      if (effect === null) return false
      let objects = effect.getFxData().objects()
      if (objects.size() !== 44) return false
      let trailCount = 0
      let vortexCount = 0
      let beamCount = 0
      for (let objectIndex = 0; objectIndex < objects.size(); objectIndex++) {
        let object = objects.get(objectIndex)
        let name = String(object.getName())
        if (!name.startsWith('v4_') || name.startsWith('v4_rift_helix_') || name.startsWith('v4_fracture_')) return false
        if (name.startsWith('v4_inward_vortex_')) vortexCount++
        if (object instanceof photon.trail) {
          trailCount++
          if (object.config.renderer.isUseGPUInstance() || object.config.getStartDelay() !== 0 ||
            String(object.config.renderer.getCompositeMode()) !== 'VANILLA') return false
        } else if (object instanceof photon.beam) {
          let beamConfig = object.getConfig()
          if (beamConfig.getStartDelay() !== 0 || beamConfig.isLooping() || beamConfig.renderer.isUseGPUInstance() ||
            String(beamConfig.renderer.getCompositeMode()) !== 'VANILLA' || beamConfig.getEnd().y() !== 256 ||
            Math.abs(object.transform().localPosition().y() - 1.70) > 0.001) return false
          beamCount++
        }
      }
      if (trailCount !== 26 || beamCount !== 2 || vortexCount !== 6) return false
    }
    return true
  }
  function verify(player) {
    if (player === null || Client.getOverlay() !== null ||
        !player.connection['hasChannel(net.minecraft.resources.ResourceLocation)'](payload)) return

    try {
      if (hasPhoton && photon === null) {
        let helper = Java.loadClass('com.lowdragmc.photon.client.fx.FXHelper')
        let executor = Java.loadClass('com.lowdragmc.photon.client.fx.BlockEffectExecutor')
        let trail = Java.loadClass('com.lowdragmc.photon.client.gameobject.emitter.trail.TrailEmitter')
        let beam = Java.loadClass('com.lowdragmc.photon.client.gameobject.emitter.beam.BeamEmitter')
        helper.clearCache()
        photon = { helper, executor, trail, beam }
      }
      ready = photon !== null && resourcesValid()
    } catch (failure) {
      ready = false
    }
    player.sendData('lt_altar_fx_ready', { protocol, ready })
  }

  ClientEvents.loggedIn(event => {
    clock = 0
    watches.length = 0
    ready = false
    verify(event.player)
  })
  ClientEvents.loggedOut(() => {
    watches.length = 0
    ready = false
  })
  NetworkEvents.dataReceived('lt_altar_check', event => verify(event.player))
  NetworkEvents.dataReceived('lt_altar_watch', event => {
    let data = event.data
    if (data === null || String(data.getString('protocol')) !== protocol) return
    if (!ready) verify(event.player)
    if (!ready) return
    watches.push({
      token: String(data.getString('token')),
      dimension: String(data.getString('dimension')),
      position: new BlockPos(data.getInt('x'), data.getInt('y'), data.getInt('z')),
      fx: String(data.getString('fx')),
      deadline: clock + 55
    })
  })
  ClientEvents.tick(event => {
    clock++
    // Periodic handshake also recovers after a server /reload or client F3+T.
    if (clock % 100 === 20) verify(event.player)
    if (watches.length === 0 || Client.level === null) return
    let dimension = String(Client.level.dimension)
    for (let i = watches.length - 1; i >= 0; i--) {
      let watch = watches[i]
      if (clock > watch.deadline || dimension !== watch.dimension) {
        watches.splice(i, 1)
        continue
      }
      try {
        let bucket = photon.executor.CACHE.get(watch.position)
        if (bucket === null) continue
        for (let effectIndex = 0; effectIndex < bucket.size(); effectIndex++) {
          let effect = bucket.get(effectIndex)
          let runtime = effect.getRuntime()
          if (String(effect.getFx().getFxLocation()) === watch.fx && String(effect.getLevel().dimension) === watch.dimension &&
            runtime !== null && runtime.isValid() && !runtime.isFinished()) {
            event.player.sendData('lt_altar_playback', { protocol, token: watch.token })
            watches.splice(i, 1)
            break
          }
        }
      } catch (failure) {
        watches.splice(i, 1)
      }
    }
  })
})()
