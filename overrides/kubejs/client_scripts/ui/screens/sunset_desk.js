(() => {
  if (!Platform.isLoaded('fancymenu') || !Platform.isLoaded('diegesis')) return
  const RenderPre = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Render$Pre')
  const Tick = Java.loadClass('net.neoforged.neoforge.client.event.ClientTickEvent$Post')
  const TitleScreen = Java.loadClass('net.minecraft.client.gui.screens.TitleScreen')
  const Minecraft = Java.loadClass('net.minecraft.client.Minecraft')
  const GameProfile = Java.loadClass('com.mojang.authlib.GameProfile')
  const Property = Java.loadClass('com.mojang.authlib.properties.Property')
  const UUID = Java.loadClass('java.util.UUID')
  const Objects = Java.loadClass('java.util.Objects')
  const PlayerInfo = Java.loadClass('net.minecraft.client.multiplayer.PlayerInfo')
  const TextureTarget = Java.loadClass('com.mojang.blaze3d.pipeline.TextureTarget')
  const AbstractTexture = Java.loadClass('net.minecraft.client.renderer.texture.AbstractTexture')
  const DynamicTexture = Java.loadClass('net.minecraft.client.renderer.texture.DynamicTexture')
  const RenderSystem = Java.loadClass('com.mojang.blaze3d.systems.RenderSystem')
  const Lighting = Java.loadClass('com.mojang.blaze3d.platform.Lighting')
  const PoseStack = Java.loadClass('com.mojang.blaze3d.vertex.PoseStack')
  const Sorting = Java.loadClass('com.mojang.blaze3d.vertex.VertexSorting')
  const RenderType = Java.loadClass('net.minecraft.client.renderer.RenderType')
  const PlayerModel = Java.loadClass('net.minecraft.client.model.PlayerModel')
  const Layers = Java.loadClass('net.minecraft.client.model.geom.ModelLayers')
  const Book = Java.loadClass('com.pockyl.diegesis.impl.client.book.BookModel')
  const BookStyle = Java.loadClass('com.pockyl.diegesis.api.client.book.BookStyle')
  const Display = Java.loadClass('net.minecraft.world.item.ItemDisplayContext')
  const Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
  const Matrix = Java.loadClass('org.joml.Matrix4f')
  const Quat = Java.loadClass('org.joml.Quaternionf')
  const light = Java.loadClass('net.minecraft.client.renderer.LightTexture').FULL_BRIGHT
  const overlay = Java.loadClass('net.minecraft.client.renderer.texture.OverlayTexture').NO_OVERLAY
  const guiLights = Platform.isLoaded('polytone') ? Java.loadClass('net.mehvahdjukaar.polytone.Polytone').LIGHTMAPS : null
  const channels = ['desk_color', 'desk_depth']
  const ids = channels.map(n => ID.mc('letstogether:textures/gui/menu/' + n + '.png'))
  const paper = ID.mc('minecraft:textures/misc/white.png')
  const bookAngle = 1.4625
  const turnStart = 11.5, turnDuration = 1.35
  const turnLead = 1.05, turnSettle = .95
  const spineX = .68, bookY = .30, pageScale = 14/16
  const pageTilt = Math.PI/2-bookAngle
  const pageRadius = 6*pageScale
  // 距书脊的距离、纵向位置、倾角（弧度），以执笔者的视角从上往下排。
  const prints = [[2.62,2.54,.092], [3.38,0,-.079], [2.88,-2.54,.062]]
  let scene = null
  let failed = false
  let session = null

  // The vanilla skin cache has no session order. Keep just the first listed
  // non-local profile and its packed textures, including the original signature.
  function companionPath() {
    return 'kubejs/cache/letstogether/desk_' + Client.getGameProfile().getId() + '.json'
  }

  function trackSession() {
    let connection = Client.getConnection()
    if (!connection || !Client.level || !Client.player) {
      session = null
      return
    }
    if (!session || !Objects.equals(session.connection,connection)) {
      session = {connection: connection, found: false}
      JsonIO.write(companionPath(), null)
    }
    if (session.found) return
    let local = Client.getSingleplayerServer()
    if (local && !local.isPublished()) return
    let players = connection.getListedOnlinePlayers().iterator()
    while (players.hasNext()) {
      let profile = players.next().getProfile()
      if (Objects.equals(profile.getId(),Client.player.uuid) || Client.isLocalPlayer(profile.getId())) continue
      let saved = {uuid: String(profile.getId()), name: String(profile.getName())}
      let textures = profile.getProperties().get('textures').iterator()
      if (textures.hasNext()) {
        let property = textures.next()
        saved.value = String(property.value())
        if (property.hasSignature()) saved.signature = String(property.signature())
      }
      JsonIO.write(companionPath(), saved)
      session.found = true
      break
    }
  }

  function companion() {
    try {
      let saved = JsonIO.read(companionPath())
      if (!saved || !saved.uuid || !saved.name) return null
      let id = UUID.fromString(String(saved.uuid))
      if (Client.isLocalPlayer(id)) return null
      let profile = new GameProfile(id, String(saved.name))
      if (saved.value) {
        profile.getProperties().put('textures', new Property('textures', String(saved.value),
          saved.signature ? String(saved.signature) : null))
      }
      // Use the same skin and default-model selection as a remote player.
      let info = new PlayerInfo(profile, false)
      info.getSkin()
      return {info: info}
    } catch (error) {
      console.warn('Sunset desk companion: ' + error)
      return null
    }
  }

  // FancyMenu checks PNG metadata before it resolves the live color and depth attachments.
  ClientEvents.generateAssets('last', event => {
    const blank = event.loadTexture(ID.mc('handcrafted:block/table/sheet/none_sheet'))
    for (let n of channels) event.texture(ID.mc('letstogether:gui/menu/' + n), blank)
  })

  function state(name) {
    return Registries.BLOCK['get(net.minecraft.resources.ResourceLocation)'](ID.mc(name)).defaultBlockState()
  }

  function create(width, height) {
    const target = new TextureTarget(width, height, true, Minecraft.ON_OSX)
    target.setClearColor(0, 0, 0, 0)
    const tm = Client.getTextureManager()
    function bind(i,depth) {
      const texture = new JavaAdapter(AbstractTexture, {
        load: function(manager) {},
        getId: function() { return depth ? target.getDepthTextureId() : target.getColorTextureId() },
        releaseId: function() {},
        close: function() { if (!depth) target.destroyBuffers() }
      })
      tm['register(net.minecraft.resources.ResourceLocation,net.minecraft.client.renderer.texture.AbstractTexture)'](ids[i], texture)
    }
    bind(0,false)
    bind(1,true)
    return {
      target: target, start: Date.now(), skin: Client.getSkinManager().lookupInsecure(Client.getGameProfile()),
      photos: letstogetherAlbum.photos(), spreads: [null, null], current: 0, turnAt: turnStart,
      reader: companion(),
      desk: state('handcrafted:spruce_desk'), chair: state('handcrafted:spruce_chair'),
      cup: state('handcrafted:blue_cup'), window: state('create:spruce_window'),
      wall: state('quark:vertical_dark_oak_planks'), book: Book.bake(), pen: Item.of('quark:pathfinders_quill')
    }
  }

  function dispose() {
    if (!scene) return
    for (let spread of scene.spreads) releaseSpread(spread)
    scene = null
    for (let id of ids) Client.getTextureManager().release(id)
  }

  function releaseSpread(spread) {
    if (!spread) return
    for (let photo of spread.textures) if (photo) Client.getTextureManager().release(photo.id)
  }

  // 只缓存当前和下一组书页。后台解码，纹理的注册和释放都在渲染线程执行。
  function loadSpread(s, slot, index) {
    releaseSpread(s.spreads[slot])
    const spread = {index: index, textures: [], ready: false}
    s.spreads[slot] = spread
    const names = s.photos.slice(index * 6, index * 6 + 6)
    Utils.runAsync(() => {
      const images = names.map(name => {
        try {
          return letstogetherAlbum.thumbnail(name)
        } catch (error) {
          console.warn('Sunset desk photo ' + name + ': ' + error)
          return null
        }
      })
      Client['tell(java.lang.Runnable)'](() => {
        if (scene !== s || s.spreads[slot] !== spread) {
          for (let image of images) if (image) image.close()
          return
        }
        const tm = Client.getTextureManager()
        spread.textures = images.map((image, i) => {
          if (!image) return null
          const id = ID.mc('letstogether:album/print_' + slot + '_' + i)
          tm['register(net.minecraft.resources.ResourceLocation,net.minecraft.client.renderer.texture.AbstractTexture)'](id, new DynamicTexture(image))
          return {id: id, width: 2.25*image.getWidth()/image.getHeight()}
        })
        spread.ready = true
      })
    })
  }

  function ease(t,a,b) {
    let x = Math.min(1, Math.max(0, (t-a)/(b-a)))
    return x*x*(3-2*x)
  }

  // Uniform periodic cubic B-splines. Values, velocity and acceleration match
  // across every knot, including the last-to-first transition.
  // Each row: reach across page, tip lift, torso, gaze, writing pressure.
  const poses = [
    [.02,.04,0,0,.79], [.15,0,0,0,1], [.38,0,0,0,.88], [.48,0,0,0,1],
    [.75,0,0,0,.9], [.96,0,0,0,.95], [1.04,.16,.025,0,.38],
    [.57,1.02,.08,0,0], [-.07,.22,.01,0,.49],
    [.14,0,0,0,1], [.28,0,0,0,.81], [.56,0,0,0,1],
    [.68,0,0,0,.92], [.93,0,0,0,1], [1.06,.12,.04,0,.35],
    [.54,.91,.09,0,0], [-.04,.19,.02,0,.66],
    [.18,0,0,0,1], [.46,0,0,0,.83], [.54,0,0,0,1],
    [.75,0,0,0,.91], [.92,.02,.04,.015,.89],
    [1.01,.29,.16,.11,.24], [.89,1.23,.51,.39,0],
    [.72,1.82,.84,.84,0], [.58,1.62,1,1,0],
    [.48,1.34,.96,.97,0], [.44,1.21,.91,1.04,0],
    [.35,1.38,.95,.92,0], [.23,1.49,.76,.47,0],
    [.07,1.04,.39,.09,.03], [-.04,.36,.1,.01,.3]
  ]
  function curve(phase, channel) {
    const n = poses.length
    const k = (Math.floor(phase)%n+n)%n
    const f = phase-Math.floor(phase), g = 1-f
    const a = poses[(k+n-1)%n][channel], b = poses[k%n][channel]
    const c = poses[(k+1)%n][channel], d = poses[(k+2)%n][channel]
    return (a*g*g*g + b*(4-6*f*f+3*f*f*f) + c*(4-6*g*g+3*g*g*g) + d*f*f*f)/6
  }

  function playerModel(actor, skin) {
    const slim = String(skin.model().id()) === 'slim'
    if (!actor.player || slim !== actor.slim) {
      actor.slim = slim
      actor.player = new PlayerModel(Client.getEntityModels().bakeLayer(slim ? Layers.PLAYER_SLIM : Layers.PLAYER),slim)
    }
    return actor.player
  }

  // Walk in once, then follow the pen. Rotate the torso about the hips so
  // the shoulders reach the desk before the head settles over the page.
  function readBook(reader, part, t, aspect, travel, gaze) {
    const m = reader.player
    const approach = ease(t, 3, 4.85)
    const bend = ease(t, 4.02, 6.1)
    const watch = ease(t, 3.75, 5.74)
    const breath = Math.sin(1.38*t+.7)
    const stride = (1-approach)*Math.sin((t-3)*7.2)
    const lean = .07+.53*bend+.013*breath-.055*gaze*bend
    const yaw = 1.31-.59*ease(t,3.62,5.32)+.034*stride
    const dx = Math.sin(yaw), dz = Math.cos(yaw)
    const entrance = 3.65+12*Math.max(0,aspect-1.78)
    const hipX = -17.35-entrance*(1-approach)
    const hipY = -1.25+.25*stride*stride+.045*breath
    const hipZ = -5.7-1.9*(1-bend)
    const x = hipX+12*dx*Math.sin(lean)
    const y = hipY+12*Math.cos(lean)
    const z = hipZ+12*dz*Math.sin(lean)
    // Keep the legs under the hips as the shoulders lean over the desk.
    const step = .32*stride+.08*bend
    part(m.rightLeg,m.rightPants,hipX-2*dz,hipY,hipZ+2*dx,
      new Quat().rotationY(yaw).rotateX(-step))
    part(m.leftLeg,m.leftPants,hipX+2*dz,hipY,hipZ-2*dx,
      new Quat().rotationY(yaw).rotateX(step))
    part(m.body,m.jacket,x,y,z,new Quat().rotationY(yaw).rotateX(lean))
    part(m.head,m.hat,x,y,z,new Quat().rotationY(1.2-.49*watch+.085*(travel-.5)+.38*gaze*bend)
      .rotateX(.14+.38*watch-.34*gaze*bend+.018*breath)
      .rotateZ(-.12*watch+.045*gaze))

    const armY = y-2*Math.cos(lean)
    const armX = x-2*dx*Math.sin(lean)
    const armZ = z-2*dz*Math.sin(lean)
    const reach = reader.slim ? 10.5 : 10
    const support = Math.acos(Math.min(1,(armY-.36)/Math.sqrt(reach*reach+4))) + Math.atan(2/reach)
    // Clear the back edge first, then settle the sleeve onto the desktop.
    const plant = ease(t,3.06,4.16)
    const clearance = .21*plant*(1-ease(t,4.52,5.96))
    part(m.rightArm,m.rightSleeve,armX-5*dz,armY,armZ+5*dx,
      new Quat().rotationY(yaw-.49*ease(t,3.85,4.86)).rotateX(-support*plant-clearance+.23*stride*(1-plant)))
    part(m.leftArm,m.leftSleeve,armX+5*dz,armY,armZ-5*dx,
      new Quat().rotationY(yaw).rotateX(.18*bend-.21*stride))
  }

  function draw(s, buffers, t) {
    const pose = new PoseStack()
    function at(x,y,z) { pose['translate(float,float,float)'](x,y,z) }
    function turn(q) { pose['mulPose(org.joml.Quaternionf)'](q) }
    function scale(k) { pose.scale(k,k,k) }
    function block(model,x,y,z,angle) {
      pose.pushPose()
      at(x,y,z)
      if (angle) turn(new Quat().rotationY(angle))
      at(-8,0,-8)
      scale(16)
      Client.getBlockRenderer().renderSingleBlock(model,pose,buffers,light,overlay)
      pose.popPose()
    }
    // Coordinates use one player texel per unit. The desk surface is Y=0.
    for (let x = -32; x <= 32; x += 16) block(s.desk,x,-16,10.8,0)
    block(s.chair,0,-15.8,0,Math.PI)
    const tight = 1-ease(Client.getWindow().getGuiScaledWidth(),350,450)
    block(s.cup,9.45-.64*tight,.02,11.2-4.15*tight,2.32+.82*tight)
    const wide = s.target.width/s.target.height > 1.95
    const windowLeft = wide ? -3 : -1
    for (let i = windowLeft-2; i <= (wide ? 6 : 4); i++) {
      for (let j = -1; j <= 1; j++) {
        block(i >= windowLeft && i <= 0 && j >= 0 ? s.window : s.wall,16*i,3+16*j,-24,0)
      }
    }
    // 书页、视线和左手共用一次翻页的时钟。没有下一组照片时保持写字姿势。
    let turnTime = -turnLead, flip = 0, pageAngle = pageTilt
    pose.pushPose()
    at(spineX,bookY,s.photos.length ? 12.25 : 10.6)
    pose.pushPose()
    turn(new Quat().rotationXYZ(Math.PI/2,Math.PI/2,0))
    scale(14)
    s.book.setupAnim(bookAngle)
    s.book.render(pose,buffers.getBuffer(RenderType.entityCutout(BookStyle.DEFAULT.cover())),light,overlay)
    pose.popPose()
    if (s.photos.length) {
      scale(pageScale)
      at(0,Math.sin(bookAngle),0)
      drawAlbum()
    }
    pose.popPose()

    function quad(texture, width, height, y, color) {
      const out = buffers.getBuffer(RenderType.entityCutout(texture))
      const p = pose.last()
      for (let i = 0; i < 4; i++) {
        let u = i < 2 ? 0 : 1, v = i === 1 || i === 2 ? 1 : 0
        out['addVertex(com.mojang.blaze3d.vertex.PoseStack$Pose,float,float,float)'](p,(u-.5)*width,y,(v-.5)*height)
          .setColor(color).setUv(u,v).setOverlay(overlay).setLight(light).setNormal(p,0,1,0)
      }
    }

    // Diegesis 每页 6 × 8。绕书脊旋转整页，照片再绕纸面法线各自倾斜。
    function page(spread, side, angle, moving) {
      pose.pushPose()
      turn(new Quat().rotationZ(angle))
      if (moving) {
        at(side*3,0,0)
        quad(paper,6,8,0,0xfff5e7ce | 0)
        at(-side*3,0,0)
      }
      for (let row = 0; row < prints.length; row++) {
        let photo = spread.textures[(side > 0 ? 0 : 3) + row]
        if (!photo) continue
        let print = prints[row]
        pose.pushPose()
        at(side*print[0],0,print[1])
        turn(new Quat().rotationY(Math.PI + side*print[2]))
        quad(photo.id,photo.width,2.25,.025,-1)
        pose.popPose()
      }
      pose.popPose()
    }

    function drawAlbum() {
      if (!s.spreads[0]) loadSpread(s,0,0)
      const current = s.spreads[s.current], other = 1-s.current
      const count = Math.ceil(s.photos.length/6)
      const next = s.spreads[other], index = (current.index+1)%count
      if (count > 1 && t > s.turnAt-4 && (!next || next.index !== index)) loadSpread(s,other,index)
      if (count > 1 && t >= s.turnAt-turnLead) {
        // 错过收笔时机就等下一轮，避免照片迟到时手和纸突然跳到半空。
        if (!current.ready || !next || next.index !== index || !next.ready) {
          s.turnAt += poses.length * .475
        } else {
          turnTime = t-s.turnAt
          flip = ease(turnTime,0,turnDuration)
          pageAngle = pageTilt + (Math.PI-2*pageTilt)*flip
          if (turnTime >= turnDuration+turnSettle) {
            s.current = other
            s.turnAt += poses.length * .475
          }
        }
      }
      page(flip === 1 ? next : current,1,pageTilt,false)
      page(flip > 0 ? next : current,-1,-pageTilt,false)
      if (flip > 0 && flip < 1) {
        page(current,-1,-pageAngle,true)
        page(next,1,Math.PI-pageAngle,true)
      }
    }

    let v
    function part(base, outer, x,y,z, q) {
      pose.pushPose()
      at(x,y,z)
      turn(q.rotateX(Math.PI))
      scale(16)
      base.setPos(0,0,0)
      outer.setPos(0,0,0)
      base.render(pose,v,light,overlay)
      outer.render(pose,v,light,overlay)
      pose.popPose()
    }
    // Overlap the shoulder, writing hand, quill and gaze instead of switching clips.
    const phase = t/.475
    // 先收笔，再探肩够页角。落页后多压一会儿，最后才把笔带回书面。
    const release = ease(turnTime,turnDuration+.18,turnDuration+turnSettle)
    const pullBack = ease(turnTime,-turnLead,-.38)*(1-release)
    const reachPage = ease(turnTime,-.82,-.05)
    const turning = reachPage*(1-release)
    const sweep = ease(turnTime,-.96,-.12)*(1-ease(flip,.06,.89))
    const focus = ease(turnTime,-turnLead,-.25)*(1-release)
    const beat = 2*Math.PI*phase/poses.length
    const breath = Math.sin(3*beat+.22*Math.sin(beat))
    const pause = curve(phase,2)
    const gaze = curve(phase,3)*(1-focus)
    const travel = curve(phase,0)
    const lift = curve(phase,1)
    const ink = curve(phase,4)
    if (s.reader && t >= 3) {
      try {
        let other = s.reader.info.getSkin()
        playerModel(s.reader,other)
        v = buffers.getBuffer(RenderType.entityCutoutNoCull(other.texture()))
        readBook(s.reader,part,t,s.target.width/s.target.height,
          curve(phase-.4,0)*(1-focus)+flip*focus,curve(phase-.72,3)*(1-focus))
      } catch (error) {
        console.warn('Sunset desk reader: ' + error)
        s.reader = null
      }
    }
    const skin = s.skin.get()
    const m = playerModel(s,skin)
    const slim = s.slim
    v = buffers.getBuffer(RenderType.entityCutoutNoCull(skin.texture()))
    const penBeat = 26*beat+.56*Math.sin(7*beat)+.32*Math.sin(11*beat)
    const dab = ink*(Math.sin(penBeat)+.18*Math.sin(2*penBeat+.33))
    const trail = curve(phase-.16,4)*Math.sin(penBeat-.68)
    const lean = .21-.14*pause+.012*breath+.12*sweep
    const twist = .25+.067*(.5-curve(phase+.21,0))-.115*pause-.67*sweep
    const bodyX = -1.05*sweep
    const y = 8.28+.058*breath+.24*pause+.24*turning
    const z = 1.18-.73*pause+.14*(.5-travel)+.045*ink*Math.cos(penBeat)+1.22*sweep
    part(m.body,m.jacket,bodyX,y,z,new Quat().rotationY(twist).rotateX(lean))
    part(m.head,m.hat,bodyX,y,z,new Quat().rotationY(.084-.12*travel-1.01*gaze+focus*(.42*flip-.24))
      .rotateX(.36-(s.reader ? .54 : .39)*gaze+.016*breath+.016*ink*Math.sin(9*beat)-.19*turning*Math.sin(Math.PI*flip))
      .rotateZ(.09-.15*gaze-.029*travel-.09*sweep))

    // Solve the lower outside corner against the open pages. No shoulder bob at contact.
    const reach = slim ? 10.5 : 10
    function down(shoulder,plane) {
      return Math.acos((shoulder-plane)/Math.sqrt(reach*reach+4)) + Math.atan(2/reach)
    }
    const shoulder = y-2
    const shoulderX = 5*Math.cos(twist)
    const offset = 5*Math.sin(twist)
    const leftY = shoulder-.22
    const leftX = bodyX+shoulderX
    const restYaw = -.175-.056*pause+.016*Math.sin(2*beat)
    const restPitch = down(leftY,1.47)
    let leftYaw = restYaw, leftPitch = restPitch
    if (turning > 0) {
      // 手掌下沿沿书页外缘走弧线，过书脊后往页心收，避开旁边的杯子。
      // Rhino 在 draw 的条件块内会对 const 报重复声明。
      let handX = spineX-pageRadius*Math.cos(pageAngle)-1.95*ease(flip,.53,1)
      let handY = bookY+pageScale*Math.sin(bookAngle)+pageRadius*Math.sin(pageAngle)+.34
      let pitch = down(leftY,handY)
      let span = reach*Math.sin(pitch)-2*Math.cos(pitch)
      let aim = Math.asin(Math.max(-1,Math.min(1,(handX-leftX)/span)))
      leftYaw += (aim-restYaw)*turning
      leftPitch += (pitch-restPitch)*turning + .24*Math.sin(Math.PI*reachPage)
    }
    part(m.leftArm,m.leftSleeve,leftX,leftY,z-offset,
      new Quat().rotationY(leftYaw).rotateX(-leftPitch))

    // The shoulder leads, the quill trails. Keep the nib on the paper between lifts.
    const rightY = shoulder+.06+.11*curve(phase+.11,1)
    const yaw = .392-.222*travel+.019*dab-.092*pause-.55*pullBack
    const angle = down(rightY,1.81+lift+.05*dab)
    const writing = new Quat().rotationY(yaw).rotateX(-angle)
    const rightX = bodyX-shoulderX
    part(m.rightArm,m.rightSleeve,rightX,rightY,z+offset,new Quat()['set(org.joml.Quaternionfc)'](writing))

    const tilt = 1.413+.063*trail+.16*curve(phase-.19,2)
    const qSize = 6.55
    const nibDrop = qSize*(7*Math.sin(tilt)+6*Math.cos(tilt))/16
    const gripY = 1.26+.22*travel+1.04*lift+.023*trail
    const grip = (gripY-rightY+(reach+.4)*Math.cos(angle))/Math.sin(angle)+nibDrop
    pose.pushPose()
    at(rightX,rightY,z+offset)
    turn(writing)
    at(-.28,-reach-.4,grip)
    turn(new Quat().rotationX(Math.PI/2).rotateZ(tilt))
    scale(qSize)
    Client.getItemRenderer().renderStatic(s.pen,Display.NONE,light,overlay,pose,buffers,null,0)
    pose.popPose()
  }

  function paint(s, graphics) {
    const main = Client.getMainRenderTarget()
    const old = new Matrix()['set(org.joml.Matrix4fc)'](RenderSystem.getProjectionMatrix())
    const sorting = RenderSystem.getVertexSorting()
    const view = RenderSystem.getModelViewStack()
    const fogStart = RenderSystem.getShaderFogStart(), fogEnd = RenderSystem.getShaderFogEnd()
    const col = RenderSystem.getShaderColor(), r=col[0], g=col[1], b=col[2], a=col[3]
    const wasGui = guiLights && guiLights.isGui()
    const t = (Date.now()-s.start)/1000
    const aspect = s.target.width/s.target.height
    const together = s.reader ? ease(t,3,5.35) : 0
    const framing = Math.max(1,(1.46+.32*together)/aspect)
    const projection = new Matrix().setPerspective(2*Math.atan((.298+.052*together)*framing),aspect,1,120)
    const soloOffset = Math.min(.29/aspect,.171+.048*(1-ease(aspect,1.30,1.67)))
    projection.m20(2*(soloOffset-Math.min(.106,.19/aspect)*together))
    view.pushMatrix()
    try {
      s.target.clear(Minecraft.ON_OSX)
      s.target.bindWrite(true)
      if (guiLights) guiLights.setupForGUI(true)
      RenderSystem.setShaderColor(1,1,1,1)
      RenderSystem.setShaderFogStart(100)
      RenderSystem.setShaderFogEnd(121)
      view.identity()
      view['lookAt(float,float,float,float,float,float,float,float,float)'](-15+.35*Math.sin(.21*t),18+.18*Math.sin(.29*t),42,0,6.05,2,0,1,0)
      RenderSystem.applyModelViewMatrix()
      RenderSystem.setProjectionMatrix(projection,Sorting.DISTANCE_TO_ORIGIN)
      Lighting.setupLevel()
      RenderSystem.enableDepthTest()
      const buffers = graphics.bufferSource()
      draw(s,buffers,t)
      buffers.endBatch()
    } finally {
      main.bindWrite(true)
      RenderSystem.setShaderColor(r,g,b,a)
      RenderSystem.setShaderFogStart(fogStart)
      RenderSystem.setShaderFogEnd(fogEnd)
      if (guiLights) guiLights.setupForGUI(wasGui)
      view.popMatrix()
      RenderSystem.applyModelViewMatrix()
      RenderSystem.setProjectionMatrix(old,sorting)
      Lighting.setupFor3DItems()
    }
  }

  NativeEvents.onEvent(RenderPre, event => {
    if (failed || !(event.getScreen() instanceof TitleScreen) || Client.getOverlay() !== null) return
    const main = Client.getMainRenderTarget()
    try {
      event.getGuiGraphics().flush()
      if (scene && (scene.target.width !== main.width || scene.target.height !== main.height)) {
        scene.target.resize(main.width,main.height,Minecraft.ON_OSX)
      }
      if (!scene) scene = create(main.width,main.height)
      paint(scene,event.getGuiGraphics())
    } catch (error) {
      main.bindWrite(true)
      failed = true
      console.error('Sunset desk: '+error+' '+error.stack)
    }
  })
  NativeEvents.onEvent(Tick, event => {
    if (scene && !(Client.screen instanceof TitleScreen)) dispose()
    try {
      trackSession()
    } catch (error) {
      if (session) session.found = true
      console.warn('Sunset desk session: ' + error)
    }
  })
})()
