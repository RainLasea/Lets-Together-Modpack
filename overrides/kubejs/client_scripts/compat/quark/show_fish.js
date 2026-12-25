(() => {
  if (!Platform.isLoaded('quark')) return

  let EmoteHandler = Java.loadClass('org.violetmoon.quark.content.tweaks.client.emote.EmoteHandler')
  let EmoteDescriptor = Java.loadClass('org.violetmoon.quark.content.tweaks.client.emote.EmoteDescriptor')
  let TemplateSourcedEmote = Java.loadClass('org.violetmoon.quark.content.tweaks.client.emote.TemplateSourcedEmote')
  let CustomEmoteTemplate = Java.loadClass('org.violetmoon.quark.content.tweaks.client.emote.CustomEmoteTemplate')
  let ChatScreen = Java.loadClass('net.minecraft.client.gui.screens.ChatScreen')
  let HumanoidArm = Java.loadClass('net.minecraft.world.entity.HumanoidArm')
  let Pose = Java.loadClass('net.minecraft.world.entity.Pose')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let ScreenInitPre = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Init$Pre')
  let ScreenInitPost = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Init$Post')
  let MovementInput = Java.loadClass('net.neoforged.neoforge.client.event.MovementInputUpdateEvent')
  let RenderPlayerPre = Java.loadClass('net.neoforged.neoforge.client.event.RenderPlayerEvent$Pre')

  let ids = letstogetherFishEmotes.ids
  let icon = ID.mc('letstogether:textures/emote/show_fish.png')
  let rawFish = ID.mc('c:foods/raw_fish')
  let cookedFish = ID.mc('c:foods/cooked_fish')
  let displayFish = ID.mc('letstogether:emotes/show_fish')
  let registry = EmoteHandler.emoteMap
  let largeFish = ID.mc('pikafishing:fishes_large')
  let descriptors = []

  function selectedId(player) {
    let stack = player.getMainHandItem()
    // Pikafishing 的 minecraft:fishes 还包含青蛙、贝类等，只接入有对应展示模型的渔获。
    if (stack.isEmpty()) return null
    let modeled = stack.hasTag(displayFish)
    if (!modeled && !stack.hasTag(rawFish) && !stack.hasTag(cookedFish)) return null
    return letstogetherFishEmotes.select(modeled && stack.hasTag(largeFish), HumanoidArm.LEFT.equals(player.getMainArm()))
  }

  function makeDescriptor(index) {
    let action = letstogetherFishEmotes.isCarry(ids[index]) ? 'carry_fish' : 'show_fish'
    // Quark 从实例的 config/quark_emotes 读文件并自动加上 .emote 后缀。
    let template = new CustomEmoteTemplate('../../kubejs/assets/letstogether/emotes/' + action)
    if (!template.compiled) throw new Error('Quark could not load ' + action + '.emote')
    if (index % 2 === 1) {
      // 围绕中线镜像时反转偏航和侧倾，脚步在渲染时单独镜像。
      let lines = template.readLines
      for (let i = 0; i < lines.size(); i++) {
        let line = String(lines.get(i)).trim()
        if (!line.startsWith('move ')) continue
        let fields = line.split(' ')
        let target = fields[1]
        if (target.startsWith('right_')) fields[1] = 'left_' + target.slice(6)
        if (target.startsWith('left_')) fields[1] = 'right_' + target.slice(5)
        if (!target.endsWith('_x')) fields[3] = String(-Number(fields[3]))
        lines.set(i, fields.join(' '))
      }
    }
    return new EmoteDescriptor(TemplateSourcedEmote, 'letstogether.' + action,
      ids[index], registry.size(), icon, template)
  }

  // 聊天栏只生成一次按钮。其余时间两种惯用手都要能接收 Quark 的联机动作。
  function registerActions() {
    if (registry.isEmpty()) return
    for (let i = 0; i < ids.length; i++) {
      if (!descriptors[i]) descriptors[i] = makeDescriptor(i)
      if (!registry.containsKey(ids[i])) registry.put(ids[i], descriptors[i])
    }
  }

  NativeEvents.onEvent(EventPriority.HIGHEST, ScreenInitPre, event => {
    if (!(event.getScreen() instanceof ChatScreen)) return
    registerActions()
    let player = Client.player
    let selected = player && selectedId(player)
    for (let id of ids) {
      if (id !== selected) registry['remove(java.lang.Object)'](id)
    }
  })
  NativeEvents.onEvent(EventPriority.LOWEST, ScreenInitPost, event => {
    if (event.getScreen() instanceof ChatScreen) registerActions()
  })
  ClientEvents.tick(() => registerActions())

  function activeShow(player) {
    let emote = EmoteHandler.getPlayerEmote(player)
    if (!emote || emote.isDone()) return null
    let id = String(emote.desc.getRegistryName())
    if (ids.indexOf(id) < 0) return null
    // 每个观看者都校验主手，防止聊天窗口打开后换物品或收到无效动作。
    if (id !== selectedId(player) || !Pose.STANDING.equals(player.getPose()) ||
        player.isPassenger() || player.isUsingItem()) {
      emote.timeDone = emote.totalTime
      return null
    }
    return emote
  }

  // 淡入淡出时，首尾速度为零。
  function smooth(value) {
    let t = Math.max(0, Math.min(1, value))
    return t * t * (3 - 2 * t)
  }

  // 原片左右各一步约 77 帧。始终保留 Quark 渲染时钟的小数部分。
  function strideTime(frame) {
    return (frame - 46) / 38.5
  }

  function travelSpeed(t) {
    return smooth(t + 1) * smooth(17 - t)
  }

  // 前进和支撑腿共用同一条位移曲线。换脚时稍慢，单脚支撑时向前送重心。
  let stepLength = 4.15
  function strideDistance(t) {
    if (t <= -1) return 0
    if (t >= 17) return 17
    let step = Math.floor(t)
    let u = t - step
    let travel = u - 0.36 * Math.sin(2 * Math.PI * u) / (2 * Math.PI)
    let ramp = travel * travel * travel * (1 - travel / 2)
    if (step < 0) return ramp
    return step + 0.5 + travel - (step === 16 ? ramp : 0)
  }

  function blocksPerStep(player) {
    return stepLength * 0.9375 * player.getScale() / 16
  }

  // 每次落地换一个支点。用渲染插值后的实际位移抵消惯性、地面摩擦和联机延迟。
  let contacts = new Map()
  function footContact(player, emote, partial) {
    let t = strideTime(emote.timeDone * 0.06)
    let pos = player.getPosition(partial)
    let mark = contacts.get(player)
    if (!mark || mark.emote !== emote || t < mark.t || t - mark.t > 1) {
      mark = { emote, t, pos, error: 0, trailing: 0 }
      contacts.set(player, mark)
    }
    let yaw = player.getYaw() * Math.PI / 180
    let moved = (pos.z - mark.pos.z) * Math.cos(yaw) - (pos.x - mark.pos.x) * Math.sin(yaw)
    let delta = strideDistance(t) - strideDistance(mark.t) - moved / blocksPerStep(player)
    let step = Math.floor(t)
    if (step !== Math.floor(mark.t)) {
      let after = (t - step) / (t - mark.t)
      mark.trailing = mark.error + delta * (1 - after)
      mark.error = delta * after
    } else {
      mark.error += delta
    }
    mark.error = Math.max(-0.5, Math.min(0.5, mark.error))
    mark.pos = pos
    mark.t = t
    return mark
  }

  // 慢步时原版身体转向会滞后。让身体与向前输入沿用同一组偏航插值。
  NativeEvents.onEvent(EventPriority.HIGHEST, RenderPlayerPre, event => {
    let player = event.getEntity()
    let emote = activeShow(player)
    if (!emote || !travelSpeed(strideTime(emote.timeDone * 0.06))) return
    player.yBodyRotO = player.yRotO
    player.yBodyRot = player.getYaw()
  })

  function placeLeg(leg, pants, t, left, weight, contact) {
    let step = Math.floor(t)
    let u = t - step
    let swing = (step % 2 !== 0) === left
    let start = step < 0
    let finish = step >= 16
    let distance = strideDistance(t) - strideDistance(step)
    let forward = (start ? 0 : swing ? -0.5 : 0.5) - distance
    let height = 0
    if (swing) {
      let arc = Math.sin(Math.PI * u)
      let bias = Math.cos(Math.PI * u)
      let pass = u * u * u * (10 + u * (6 * u - 15))
      forward += pass * (start || finish ? 1 : 2)
      forward += (contact.trailing + contact.error) * (1 - pass)
      // 主要向上抬脚，减少落地前向后划的距离。
      forward += (finish ? 0.16 : start ? 0.54 : 0.68) * arc * arc * (1 - 0.58 * bias)
      height = (finish ? 1.08 : 2.85) * arc * arc * (1 - 0.24 * bias)
    } else {
      forward += contact.error
    }
    let sine = forward * stepLength / 12
    let pitch = Math.asin(sine)
    // 方形鞋底按最低边补偿。过中线时用圆滑的绝对值，避免脚腕突跳。
    let sole = 12 * Math.cos(pitch) + 2 * (Math.sqrt(sine * sine + 0.0004) - 0.02)
    leg.xRot += (-pitch - leg.xRot) * weight
    leg.y += (24 - sole - height - leg.y) * weight
    leg.z *= 1 - weight
    leg.yRot *= 1 - weight
    leg.zRot *= 1 - weight
    pants.copyFrom(leg)
  }

  function installStride() {
    let EMFState = Java.loadClass('traben.entity_model_features.models.animation.state.EMFState')
    let AnimationHook = Java.loadClass('traben.entity_model_features.EMFAnimationApi$EMFAnimationHook')
    let RenderPlayerPost = Java.loadClass('net.neoforged.neoforge.client.event.RenderPlayerEvent$Post')
    let target = null
    let hook = null
    let disabled = false

    // PA-FA-Compat 在 a_player_variables.jpm 中按 (limb_swing + ls_offset) * 0.58 + pi/2
    // 驱动转腰和肩部跟随。重心稍晚于鞋尖到顶，步相始终向前。
    function syncStride(context, canceled) {
      if (canceled || !target || context.animatingModelRoot() !== target.root) return true
      try {
        let state = context.activeState()
        if (state.isFirstPersonHand() || state.emfEntity() !== target.player) return true
        let frame = target.emote.timeDone * 0.06
        let t = strideTime(frame)
        let weight = smooth((t + 1) * 4) * smooth((17 - t) * 4)
        if (!weight) return true
        let offset = Number(state.variableMap().get('var.ls_offset') || 0)
        let phase = Math.PI * (t + 0.125) - 0.27 * (1 - Math.cos(2 * Math.PI * t))
        if (target.mirror) phase += Math.PI
        state.setLimbAngle((phase - Math.PI / 2) / 0.58 - offset)
        state.setLimbDistance(0.284 * travelSpeed(t))
        target.time = t
        target.weight = weight
      } catch (error) {
        disabled = true
        console.warn('展示鱼改用 FA 默认步速 ' + error)
      }
      return true
    }

    function poseFeet(context, canceled) {
      if (!target || !target.weight || canceled || context.animatingModelRoot() !== target.root) return
      let model = target.model
      let weight = target.weight
      target.weight = 0
      placeLeg(model.leftLeg, model.leftPants, target.time, !target.mirror, weight, target.contact)
      placeLeg(model.rightLeg, model.rightPants, target.time, target.mirror, weight, target.contact)
    }

    function release() {
      if (!target) return
      EMFState.animationHooks['remove(java.lang.Object)'](hook)
      target = null
    }

    NativeEvents.onEvent(EventPriority.HIGHEST, RenderPlayerPre, event => {
      release()
      let player = event.getEntity()
      let emote = activeShow(player)
      if (!emote || disabled) {
        contacts.delete(player)
        return
      }
      try {
        let model = event.getRenderer().getModel()
        let root = model.emf$getEMFRootModel()
        if (!root) return
        if (!hook) hook = new JavaAdapter(AnimationHook, { onAnimationStart: syncStride, onAnimationEnd: poseFeet })
        let mirror = HumanoidArm.LEFT.equals(player.mainArm)
        let contact = footContact(player, emote, event.getPartialTick())
        EMFState.animationHooks.add(hook)
        target = { player, model, root, emote, mirror, contact }
      } catch (error) {
        disabled = true
        console.warn('展示鱼改用 FA 默认步速 ' + error)
      }
    })
    NativeEvents.onEvent(EventPriority.HIGHEST, RenderPlayerPost, () => release())
    ClientEvents.loggedOut(() => {
      release()
      contacts.clear()
    })
  }

  if (Platform.isLoaded('entity_model_features')) installStride()

  // 每个游戏刻前进多少由支撑脚的后移量决定，扣掉上个刻保留下来的惯性。
  function advance(player, emote, input) {
    let frame = emote.timeDone * 0.06
    if (!Client.isWindowActive() || (Client.screen && !(Client.screen instanceof ChatScreen)) ||
        input.forwardImpulse || input.leftImpulse || input.jumping || input.shiftKeyDown ||
        !player.onGround() || player.isInWater() || player.isInLava()) {
      emote.timeDone = emote.totalTime
      return
    }
    let travel = strideDistance(strideTime(frame + 3)) - strideDistance(strideTime(frame))
    if (travel <= 0) return

    // EntityMixin 将原版的 getYRot 映射为脚本接口 getYaw。
    let yaw = player.getYaw() * Math.PI / 180
    let ahead = player.getBoundingBox()['move(double,double,double)'](-Math.sin(yaw) * 0.38, 0, Math.cos(yaw) * 0.38)
    let ground = ahead['deflate(double,double,double)'](0.2, 0, 0.2)['move(double,double,double)'](0, -0.25, 0)
    if (!Client.level.noBlockCollision(player, ahead) || Client.level.noBlockCollision(player, ground)) {
      emote.timeDone = emote.totalTime
      return
    }
    let velocity = player.getDeltaMovement()
    let coast = velocity.z * Math.cos(yaw) - velocity.x * Math.sin(yaw)
    let impulse = (travel * blocksPerStep(player) - coast) / Math.max(0.01, player.getSpeed() * 0.98)
    input.forwardImpulse = Math.max(0, Math.min(0.18, impulse))
  }

  NativeEvents.onEvent(EventPriority.LOWEST, MovementInput, event => {
    let player = event.getEntity()
    let emote = activeShow(player)
    if (!emote) return
    try {
      advance(player, emote, event.getInput())
    } catch (error) {
      emote.timeDone = emote.totalTime
      console.error('展示鱼停止前进 ' + error)
    }
  })
})()
