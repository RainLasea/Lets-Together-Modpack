(() => {
  let Cat = Java.loadClass('net.minecraft.world.entity.animal.Cat')
  let SoundEvent = Java.loadClass('net.minecraft.sounds.SoundEvent')
  let SoundSource = Java.loadClass('net.minecraft.sounds.SoundSource')
  let EntitySound = Java.loadClass('net.minecraft.client.resources.sounds.EntityBoundSoundInstance')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let ClientTickPost = Java.loadClass('net.neoforged.neoforge.client.event.ClientTickEvent$Post')
  let RenderPre = Java.loadClass('net.neoforged.neoforge.client.event.RenderLivingEvent$Pre')
  let RenderPost = Java.loadClass('net.neoforged.neoforge.client.event.RenderLivingEvent$Post')
  let Axis = Java.loadClass('com.mojang.math.Axis')
  let RenderType = Java.loadClass('net.minecraft.client.renderer.RenderType')
  let LightTexture = Java.loadClass('net.minecraft.client.renderer.LightTexture')
  let OverlayTexture = Java.loadClass('net.minecraft.client.renderer.texture.OverlayTexture')
  let GifTexture = Java.loadClass('de.keksuccino.fancymenu.util.resource.resources.texture.gif.GifTexture')
  let FieldUtils = Java.loadClass('org.apache.commons.lang3.reflect.FieldUtils')
  let IrisApi = Platform.isLoaded('iris') ? Java.loadClass('net.irisshaders.iris.api.v0.IrisApi') : null
  let legNames = ['leftFrontLeg', 'rightFrontLeg', 'leftHindLeg', 'rightHindLeg']
  let music = SoundEvent.createVariableRangeEvent(ID.mc('letstogether:oiiai.spin'))
  let explosion = ID.mc('letstogether:textures/effects/oiiai/explosion.gif')
  // 最后一记重音在 59.295 秒，之后是原曲的尾音。GIF 只播一遍。
  let lastHit = 59295
  let burstEnd = lastHit + 560
  // spin.ogg 的首个底鼓和实测主拍。后续转速、起伏和停顿共用这个拍点。
  let firstKick = 6135
  let bpm = 150
  let beatMs = 60000 / bpm
  let hover = 0.08
  let active = new Map()

  NetworkEvents.dataReceived('letstogether:oiiai_cat', event => {
    let id = event.data.getInt('id')
    if (Client.level === null || active.has(id)) return
    let cat = Client.level.getEntity(id)
    if (!(cat instanceof Cat) || String(cat.uuid) !== String(event.data.getString('uuid'))) return
    let sound = new EntitySound(music, SoundSource.NEUTRAL, 0.85, 1, cat, id)
    Client.getSoundManager().play(sound)
    active.set(id, { cat, sound, start: Date.now(), paused: 0, gif: null })
  })

  function release(effect) {
    Client.getSoundManager().stop(effect.sound)
    if (effect.gif !== null) effect.gif.close()
  }

  ClientEvents.loggedOut(() => {
    active.forEach(release)
    active.clear()
  })

  NativeEvents.onEvent(ClientTickPost, () => {
    if (!active.size) return
    let now = Date.now()
    active.forEach((effect, id) => {
      if (effect.cat.level !== Client.level || !effect.cat.isAlive()) {
        release(effect)
        active.delete(id)
        return
      }
      if (Client.isPaused()) {
        if (!effect.paused) {
          effect.paused = now
          if (effect.gif !== null) effect.gif.pause()
        }
        return
      }
      if (effect.paused) {
        effect.start += now - effect.paused
        if (effect.gif !== null) effect.gif.play()
        effect.paused = 0
      }
      let elapsed = now - effect.start
      // 提前解码，渲染帧到达重音时才首次取纹理。正常结束时让音频自然播完。
      if (elapsed >= burstEnd) {
        if (effect.gif !== null) effect.gif.close()
        active.delete(id)
      } else if (elapsed >= lastHit - 1000 && effect.gif === null) {
        effect.gif = GifTexture.location(explosion)
      }
    })
  })

  // 猫的渲染器共用同一套模型。只在本次绘制时隐藏四肢，保留资源包原有的可见性。
  function hideLegs(effect, model) {
    if (effect.model !== model) {
      effect.model = model
      effect.legs = []
      try {
        for (let name of legNames) {
          let part = FieldUtils['readField(java.lang.Object,java.lang.String,boolean)'](model, name, true)
          effect.legs.push({ part, visible: part.visible })
        }
      } catch (error) {
        effect.legs = []
        console.warn('OIIAI 无法读取猫模型的四肢 ' + error)
      }
    }
    for (let leg of effect.legs) {
      leg.visible = leg.part.visible
      leg.part.visible = false
    }
  }

  function bob(phase, height) {
    let wave = Math.sin(Math.PI * phase)
    return height * wave * wave
  }

  // 前两句跟猫叫起停，进鼓后直接用播放时间算拍数，避免帧率变化导致跑拍。
  function spin(pose, ms) {
    let turns = 0
    let lift = 0
    if (ms < firstKick) {
      let t = ms < 3000 ? (ms - 160) / 1640 : (ms - 3060) / 2020
      if (t > 0 && t < 1) {
        turns = t * t * (3 - 2 * t) * (ms < 3000 ? 2 : 3)
        lift = bob(turns, 0.16)
      }
    } else {
      let beat = (ms - firstKick) / beatMs
      if ((beat >= 60 && beat < 64) || (beat >= 92 && beat < 96)) {
        // 两处停鼓都用前两拍减速转完一圈，后两拍悬停。
        let t = Math.min(1, (beat % 4) / 2)
        turns = t * (2 - t)
        lift = bob(t, 0.16)
      } else {
        // 第一段和后段的双拍重音每两拍一圈，强拍段每拍一圈。
        let turnsPerBeat = beat < 32 || (beat >= 96 && beat < 128) ? 0.5 : 1
        let phase = beat % 2
        turns = turnsPerBeat * (phase + 0.09 * Math.sin(2 * Math.PI * phase))
        lift = bob(phase, 0.23)
      }
    }
    pose['translate(double,double,double)'](0, hover + lift, 0)
    pose['mulPose(org.joml.Quaternionf)'](Axis.YP.rotationDegrees(turns * 360))
  }

  function drawExplosion(event, effect) {
    if (IrisApi && IrisApi.getInstance().isRenderingShadowPass()) return
    let texture = effect.gif.getResourceLocation()
    if (texture === null) return
    let buffer = event.getMultiBufferSource().getBuffer(RenderType.entityTranslucentEmissive(texture, false))
    let pose = event.getPoseStack()
    pose.pushPose()
    try {
      pose['translate(double,double,double)'](0, 0.9, 0)
      pose['mulPose(org.joml.Quaternionf)'](Client.getEntityRenderDispatcher().cameraOrientation())
      let matrix = pose.last().pose()
      // 面向镜头，略微移到猫的前方，避免火球被模型从中间切开。
      for (let i = 0; i < 4; i++) {
        let u = i === 1 || i === 2 ? 1 : 0
        let v = i < 2 ? 1 : 0
        let x = u === 0 ? -1.45 : 1.45
        let y = v === 0 ? 1.45 : -1.45
        buffer['addVertex(org.joml.Matrix4f,float,float,float)'](matrix, x, y, 0.55)
          .setColor(-1).setUv(u, v).setOverlay(OverlayTexture.NO_OVERLAY)
          .setLight(LightTexture.FULL_BRIGHT).setNormal(0, 0, 1)
      }
    } finally {
      pose.popPose()
    }
  }

  NativeEvents.onEvent(EventPriority.LOWEST, RenderPre, event => {
    if (!active.size || event.isCanceled()) return
    let cat = event.getEntity()
    let effect = active.get(cat.getId())
    if (!effect || effect.cat !== cat) return
    let pose = event.getPoseStack()
    hideLegs(effect, event.getRenderer().getModel())
    pose.pushPose()
    effect.frameMs = (effect.paused || Date.now()) - effect.start
    spin(pose, Math.min(effect.frameMs, lastHit))
  })

  NativeEvents.onEvent(EventPriority.HIGHEST, RenderPost, event => {
    if (!active.size) return
    let cat = event.getEntity()
    let effect = active.get(cat.getId())
    if (!effect || effect.cat !== cat) return
    event.getPoseStack().popPose()
    for (let leg of effect.legs) leg.part.visible = leg.visible
    if (effect.frameMs >= lastHit && effect.frameMs < burstEnd && effect.gif !== null && !effect.failed) {
      try {
        drawExplosion(event, effect)
      } catch (error) {
        effect.failed = true
        console.error('OIIAI 爆炸绘制失败 ' + error)
      }
    }
  })
})()
