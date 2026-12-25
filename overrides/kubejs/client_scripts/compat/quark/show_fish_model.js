(() => {
  if (!Platform.isLoaded('quark')) return

  let EmoteHandler = Java.loadClass('org.violetmoon.quark.content.tweaks.client.emote.EmoteHandler')
  let RenderPlayerPre = Java.loadClass('net.neoforged.neoforge.client.event.RenderPlayerEvent$Pre')
  let RenderPlayerPost = Java.loadClass('net.neoforged.neoforge.client.event.RenderPlayerEvent$Post')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let PlayerItemInHandLayer = Java.loadClass('net.minecraft.client.renderer.entity.layers.PlayerItemInHandLayer')
  let FieldUtils = Java.loadClass('org.apache.commons.lang3.reflect.FieldUtils')
  let PoseStack = Java.loadClass('com.mojang.blaze3d.vertex.PoseStack')
  let Axis = Java.loadClass('com.mojang.math.Axis')
  let HumanoidArm = Java.loadClass('net.minecraft.world.entity.HumanoidArm')
  let RenderType = Java.loadClass('net.minecraft.client.renderer.RenderType')
  let OverlayTexture = Java.loadClass('net.minecraft.client.renderer.texture.OverlayTexture')
  let CodModel = Java.loadClass('net.minecraft.client.model.CodModel')
  let SalmonModel = Java.loadClass('net.minecraft.client.model.SalmonModel')
  let TropicalFishModelA = Java.loadClass('net.minecraft.client.model.TropicalFishModelA')
  let PufferfishSmallModel = Java.loadClass('net.minecraft.client.model.PufferfishSmallModel')
  let CubeDeformation = Java.loadClass('net.minecraft.client.model.geom.builders.CubeDeformation')
  let models = new Map()
  let layersByRenderer = new Map()
  let failed = false

  // 直接烘焙生物的模型层，不生成世界实体。夹持点是鱼头靠近口部的 Y/Z 坐标。
  function bake(layer, texture, y, z, scale, tail) {
    let root = layer.bakeRoot()
    let joint = root
    for (let name of tail) joint = joint.getChild(name)
    return { root, texture: ID.mc(texture), y, z, scale, tail: tail.length ? joint : null }
  }

  // 不同颜色的鱼共用模型，贴图按物品 ID 区分。锦鲤模型的根部也叫 carp。
  function createPikaFish(name) {
    let texture = 'pikafishing:textures/entity/fish/' + name + '.png'
    switch (name) {
      case 'angelfish': {
        let AngelfishModel = Java.loadClass('net.bittercat.pikafishing.client.model.AngelfishModel')
        return bake(AngelfishModel.createBodyLayer(), texture, 16.5, -8.3, 0.54,
          ['angelfish', 'body', 'tail'])
      }
      case 'anglerfish': {
        let AnglerfishModel = Java.loadClass('net.bittercat.pikafishing.client.model.AnglerfishModel')
        return bake(AnglerfishModel.createBodyLayer(), texture, 17, -12, 0.38,
          ['anglerfish', 'body', 'tail'])
      }
      case 'silver_arowana':
      case 'gold_arowana':
      case 'red_arowana': {
        let ArowanaModel = Java.loadClass('net.bittercat.pikafishing.client.model.ArowanaModel')
        return bake(ArowanaModel.createBodyLayer(), texture, 14, -15.4, 0.37,
          ['arowana', 'body', 'tail'])
      }
      case 'carp': {
        let CarpModel = Java.loadClass('net.bittercat.pikafishing.client.model.CarpModel')
        return bake(CarpModel.createBodyLayer(), texture, 16.25, -11.5, 0.45,
          ['carp', 'body', 'tail'])
      }
      case 'eel':
      case 'spark_eel': {
        let EelModel = Java.loadClass('net.bittercat.pikafishing.client.model.EelModel')
        return bake(EelModel.createBodyLayer(), texture, 16, -12.6, 0.39,
          ['eel', 'body', 'body2', 'body3', 'tail'])
      }
      case 'flying_fish':
      case 'black_flying_fish': {
        let FlyingFishModel = Java.loadClass('net.bittercat.pikafishing.client.model.FlyingFishModel')
        return bake(FlyingFishModel.createBodyLayer(), texture, 16.5, -7.5, 0.56,
          ['flying_fish', 'body', 'tail'])
      }
      case 'goldfish': {
        let GoldfishModel = Java.loadClass('net.bittercat.pikafishing.client.model.GoldfishModel')
        return bake(GoldfishModel.createBodyLayer(), texture, 15.5, -7.8, 0.54,
          ['goldfish', 'body', 'tail'])
      }
      case 'blue_guppy':
      case 'orange_guppy': {
        let GuppyModel = Java.loadClass('net.bittercat.pikafishing.client.model.GuppyModel')
        return bake(GuppyModel.createBodyLayer(), texture, 15.5, -7.6, 0.47,
          ['guppy', 'body', 'tail'])
      }
      case 'killifish': {
        let KillifishModel = Java.loadClass('net.bittercat.pikafishing.client.model.KillifishModel')
        return bake(KillifishModel.createBodyLayer(), texture, 15.5, -6.1, 0.52,
          ['killifish', 'body', 'tail'])
      }
      case 'koi':
      case 'red_koi':
      case 'gold_koi': {
        let KoiModel = Java.loadClass('net.bittercat.pikafishing.client.model.KoiModel')
        return bake(KoiModel.createBodyLayer(), texture, 16.25, -11.5, 0.46,
          ['carp', 'body', 'tail'])
      }
      case 'largemouth_bass': {
        let LargemouthBassModel = Java.loadClass('net.bittercat.pikafishing.client.model.LargemouthBassModel')
        return bake(LargemouthBassModel.createBodyLayer(), texture, 16, -11.5, 0.47,
          ['largemouth_bass', 'body', 'tail'])
      }
      case 'red_lionfish':
      case 'black_lionfish': {
        let LionfishModel = Java.loadClass('net.bittercat.pikafishing.client.model.LionfishModel')
        return bake(LionfishModel.createBodyLayer(), texture, 17, -8.4, 0.5,
          ['lionfish', 'body', 'tail'])
      }
      case 'manta_ray':
      case 'rainbow_manta_ray': {
        let MantaRayModel = Java.loadClass('net.bittercat.pikafishing.client.model.MantaRayModel')
        return bake(MantaRayModel.createBodyLayer(), texture, 17, -16.5, 0.25,
          ['manta_ray', 'body', 'tail'])
      }
      case 'brown_mushfin':
      case 'red_mushfin': {
        let MushfinModel = Java.loadClass('net.bittercat.pikafishing.client.model.MushfinModel')
        return bake(MushfinModel.createBodyLayer(), texture, 16, -8.7, 0.46,
          ['mushfin', 'body', 'tail'])
      }
      case 'neon_tetra': {
        let NeonTetraModel = Java.loadClass('net.bittercat.pikafishing.client.model.NeonTetraModel')
        return bake(NeonTetraModel.createBodyLayer(), texture, 16, -6.9, 0.49,
          ['neon_tetra', 'body', 'tail'])
      }
      case 'oarfish':
      case 'red_oarfish': {
        let OarfishModel = Java.loadClass('net.bittercat.pikafishing.client.model.OarfishModel')
        return bake(OarfishModel.createBodyLayer(), texture, 19, -42, 0.16,
          ['oarfish', 'body', 'body2', 'tail'])
      }
      case 'rainbow_trout': {
        let RainbowTroutModel = Java.loadClass('net.bittercat.pikafishing.client.model.RainbowTroutModel')
        return bake(RainbowTroutModel.createBodyLayer(), texture, 16.25, -11.5, 0.46,
          ['rainbow_trout', 'body', 'tail'])
      }
      case 'red_snapper': {
        let RedSnapperModel = Java.loadClass('net.bittercat.pikafishing.client.model.RedSnapperModel')
        return bake(RedSnapperModel.createBodyLayer(), texture, 16.5, -9.2, 0.54,
          ['red_snapper', 'body', 'tail'])
      }
      case 'sea_cucumber': {
        let SeaCucumberModel = Java.loadClass('net.bittercat.pikafishing.client.model.SeaCucumberModel')
        return bake(SeaCucumberModel.createBodyLayer(), texture, 22.5, -4.4, 0.75,
          [])
      }
      case 'sea_slug': {
        let SeaSlugModel = Java.loadClass('net.bittercat.pikafishing.client.model.SeaSlugModel')
        return bake(SeaSlugModel.createBodyLayer(), texture, 22.5, -5.9, 0.55,
          ['sea_slug', 'body', 'body2', 'tail'])
      }
      case 'orange_seahorse':
      case 'pink_seahorse': {
        let SeahorseModel = Java.loadClass('net.bittercat.pikafishing.client.model.SeahorseModel')
        return bake(SeahorseModel.createBodyLayer(), texture, 8.5, -2, 0.46,
          ['seahorse', 'body', 'tail'])
      }
      case 'silver_chimaera':
      case 'black_silver_chimaera': {
        let SilverChimaeraModel = Java.loadClass('net.bittercat.pikafishing.client.model.SilverChimaeraModel')
        return bake(SilverChimaeraModel.createBodyLayer(), texture, 17.5, -11.1, 0.44,
          ['silver_chimaera', 'body', 'tail'])
      }
      case 'slimefish':
      case 'magmafish': {
        let SlimefishModel = Java.loadClass('net.bittercat.pikafishing.client.model.SlimefishModel')
        return bake(SlimefishModel.createBodyLayer(), texture, 17, -7.3, 0.6,
          ['slimefish', 'body', 'tail'])
      }
      case 'tuna': {
        let TunaModel = Java.loadClass('net.bittercat.pikafishing.client.model.TunaModel')
        return bake(TunaModel.createBodyLayer(), texture, 16, -15.4, 0.39,
          ['tuna', 'body', 'tail'])
      }
    }
    return null
  }

  function createFish(id) {
    if (id.startsWith('pikafishing:')) return createPikaFish(id.slice('pikafishing:'.length))
    switch (id) {
      case 'minecraft:salmon':
      case 'minecraft:cooked_salmon':
        return bake(SalmonModel.createBodyLayer(), 'minecraft:textures/entity/fish/salmon.png',
          20, -2.4, 0.52, ['body_back'])
      case 'minecraft:tropical_fish':
        return bake(TropicalFishModelA.createBodyLayer(CubeDeformation.NONE),
          'minecraft:textures/entity/fish/tropical_a.png', 22, -2.65, 1, ['tail'])
      case 'minecraft:pufferfish':
        return bake(PufferfishSmallModel.createBodyLayer(), 'minecraft:textures/entity/fish/pufferfish.png',
          21.8, -1.35, 1.45, ['back_fin'])
      case 'caverns_and_chasms:cavefish': {
        let CavefishModel = Java.loadClass('com.teamabnormals.caverns_and_chasms.client.model.CavefishModel')
        return bake(CavefishModel.createBodyLayer(), 'caverns_and_chasms:textures/entity/cavefish.png',
          21.5, -2.8, 1.05, ['body', 'tail_fin'])
      }
      case 'nomansland:billhook_bass':
      case 'nomansland:cooked_billhook_bass': {
        let BillhookBassModel = Java.loadClass('com.farcr.nomansland.client.model.BillhookBassModel')
        return bake(BillhookBassModel.createBodyLayer(),
          'nomansland:textures/entity/billhook_bass/billhook_bass_largemouth.png',
          21.5, -4.8, 0.46, ['body', 'tail'])
      }
      default:
        return bake(CodModel.createBodyLayer(), 'minecraft:textures/entity/fish/cod.png',
          22, -3.5, 0.84, ['tail_fin'])
    }
  }

  // 在两条前臂的内侧取支点。使用最终骨骼矩阵，保留 FA 的肩部起伏和转腰。
  function support(model, arm) {
    let hand = new PoseStack()
    model.translateToHand(arm, hand)
    let x = HumanoidArm.RIGHT.equals(arm) ? -0.5 : 0.5
    hand['translate(double,double,double)'](x / 16, 7.4 / 16, -2 / 16)
    return hand.last().pose()
  }

  function cradle(model, arm, pose, id, ms, side) {
    let main = support(model, arm)
    let other = support(model, side > 0 ? HumanoidArm.LEFT : HumanoidArm.RIGHT)
    let dx = other.m30() - main.m30()
    let dy = other.m31() - main.m31()
    let dz = other.m32() - main.m32()
    let span = Math.sqrt(dx * dx + dz * dz)
    let ray = id.endsWith('manta_ray')
    let tuna = id === 'pikafishing:tuna'
    // 起手由主手带起，副手接稳后把重量移到两臂之间，收势反向交还。
    let t = Math.max(0, Math.min(1, ms / 500, (12000 - ms) / 550))
    let load = t * t * (3 - 2 * t)
    let center = load * 0.5
    let height = ray ? 0.45 : tuna ? 2.45 : 1.55
    let depth = ray ? 2.75 : 0.85
    pose['translate(double,double,double)'](main.m30() + center * dx,
      main.m31() + center * dy - height * load / 16,
      main.m32() + center * dz - (1.8 + (depth - 1.8) * load) / 16)
    let tilt = Math.atan2(dy, span)
    if (ray) {
      // 蝠鲼沿翼展托住，腹面朝外，尾部朝下。
      pose['mulPose(org.joml.Quaternionf)'](Axis.YP.rotation(Math.atan2(-side * dz, side * dx)))
      pose['mulPose(org.joml.Quaternionf)'](Axis.ZP.rotation(side * tilt))
      pose['mulPose(org.joml.Quaternionf)'](Axis.XP.rotationDegrees(-76))
    } else {
      // 鱼头在主手一侧，纵轴沿两臂连线。绕正向 X 的负角让尾端跟随副手。
      pose['mulPose(org.joml.Quaternionf)'](Axis.YP.rotation(Math.atan2(dx, dz)))
      pose['mulPose(org.joml.Quaternionf)'](Axis.XP.rotation(-tilt))
    }
    let size = (ray ? 0.53 : tuna ? 0.83 : 0.38) * (0.43 + 0.57 * load)
    pose.scale(size, size, size)
    pose['translate(double,double,double)'](0, -(ray ? 17 : tuna ? 16 : 18) / 16,
      (ray ? 6 : tuna ? 3 : 4) / 16)
  }

  function drawFish(model, stack, arm, pose, buffers, light, ms, carrying) {
    let id = String(stack.getId())
    if (!models.has(id)) {
      try {
        models.set(id, createFish(id))
      } catch (error) {
        // 单个模型不兼容时仍显示原手持物，其他鱼种继续使用模型。
        models.set(id, null)
        console.warn('无法加载展示鱼模型 ' + id + ' ' + error)
      }
    }
    let fish = models.get(id)
    if (!fish) return false
    let side = HumanoidArm.RIGHT.equals(arm) ? 1 : -1
    let beat = (ms * 0.06 - 46) * Math.PI / 38.5
    let ramp = Math.min(1, ms / 700, Math.max(0, (12000 - ms) / 700))
    let swing = ramp * ramp * (3 - 2 * ramp)
    let flick = Math.sin(ms * 0.018) * (0.12 + 0.1 * Math.sin(ms * 0.004))
    if (fish.tail) fish.tail.yRot = carrying
      ? 0.052 * Math.sin(beat - 0.72) + 0.35 * flick : flick
    pose.pushPose()
    try {
      if (carrying) {
        cradle(model, arm, pose, id, ms, side)
      } else {
        let hand = new PoseStack()
        model.translateToHand(arm, hand)
        hand['translate(double,double,double)'](side / 16, 10 / 16, -0.5 / 16)
        let palm = hand.last().pose()
        pose['translate(double,double,double)'](palm.m30(), palm.m31(), palm.m32())
        pose['mulPose(org.joml.Quaternionf)'](Axis.ZP.rotationDegrees(side * swing * 4 * Math.sin(beat - 0.45)))
        pose['mulPose(org.joml.Quaternionf)'](Axis.XP.rotationDegrees(swing * 5 * Math.sin(2 * beat - 0.85)))
        pose['mulPose(org.joml.Quaternionf)'](Axis.YP.rotationDegrees(side * (68 + 4 * swing * Math.sin(beat))))
        if (!id.endsWith('_seahorse')) pose['mulPose(org.joml.Quaternionf)'](Axis.XP.rotationDegrees(-90))
        pose.scale(fish.scale, fish.scale, fish.scale)
        pose['translate(double,double,double)'](0, -fish.y / 16, -fish.z / 16)
      }
      let buffer = buffers.getBuffer(id === 'pikafishing:slimefish'
        ? RenderType['entityTranslucent(net.minecraft.resources.ResourceLocation)'](fish.texture)
        : RenderType['entityCutoutNoCull(net.minecraft.resources.ResourceLocation)'](fish.texture))
      fish.root['render(com.mojang.blaze3d.vertex.PoseStack,com.mojang.blaze3d.vertex.VertexConsumer,int,int)'](
        pose, buffer, light, OverlayTexture.NO_OVERLAY)
    } finally {
      pose.popPose()
    }
    return true
  }

  function fail(error) {
    if (!failed) console.error('展示鱼模型渲染失败 ' + error)
    failed = true
  }

  // 双手抱鱼时仅隐藏副手的绘制，不改背包或物品数量。
  function makeLayer(renderer) {
    let layers = FieldUtils['readField(java.lang.Object,java.lang.String,boolean)'](renderer, 'layers', true)
    let state = { layers, player: null, original: null }
    state.layer = new JavaAdapter(PlayerItemInHandLayer, {
      renderArmWithItem: function(player, stack, context, arm, pose, buffers, light) {
        if (player === state.player && state.carrying && !arm.equals(player.getMainArm())) return
        if (player === state.player && arm.equals(player.getMainArm()) && !stack.isEmpty()) {
          try {
            if (drawFish(renderer.getModel(), stack, arm, pose, buffers, light, state.ms, state.carrying)) return
          } catch (error) {
            fail(error)
          }
        }
        this.super$renderArmWithItem(player, stack, context, arm, pose, buffers, light)
      }
    }, renderer, Client.getEntityRenderDispatcher().getItemInHandRenderer())
    return state
  }

  function restore(state) {
    if (!state || !state.original) return
    let index = state.layers.indexOf(state.layer)
    if (index >= 0) state.layers.set(index, state.original)
    state.player = null
    state.original = null
  }

  NativeEvents.onEvent(EventPriority.LOWEST, RenderPlayerPre, event => {
    let renderer = event.getRenderer()
    let state = layersByRenderer.get(renderer)
    restore(state)
    if (failed || event.isCanceled()) return
    let player = event.getEntity()
    let emote = EmoteHandler.getPlayerEmote(player)
    if (!emote || emote.isDone()) return
    let id = String(emote.desc.getRegistryName())
    if (!letstogetherFishEmotes.ids.includes(id)) return
    let carrying = letstogetherFishEmotes.isCarry(id)
    try {
      if (!state) {
        state = makeLayer(renderer)
        layersByRenderer.set(renderer, state)
      }
      for (let i = 0; i < state.layers.size(); i++) {
        if (!(state.layers.get(i) instanceof PlayerItemInHandLayer)) continue
        state.player = player
        state.carrying = carrying
        state.ms = emote.timeDone
        state.original = state.layers.set(i, state.layer)
        return
      }
    } catch (error) {
      fail(error)
    }
  })

  NativeEvents.onEvent(EventPriority.HIGHEST, RenderPlayerPost, event => {
    restore(layersByRenderer.get(event.getRenderer()))
  })
  ClientEvents.loggedOut(() => {
    layersByRenderer.forEach(restore)
    layersByRenderer.clear()
    models.clear()
  })
})()
