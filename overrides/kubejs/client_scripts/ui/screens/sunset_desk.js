(() => {
  if (!Platform.isLoaded('fancymenu') || !Platform.isLoaded('diegesis')) return
  const RenderPre = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Render$Pre')
  const Press = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$MouseButtonPressed$Pre')
  const Release = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$MouseButtonReleased$Pre')
  const Drag = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$MouseDragged$Pre')
  const Scroll = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$MouseScrolled$Pre')
  const Widget = Java.loadClass('net.minecraft.client.gui.components.AbstractWidget')
  const GLFW = Java.loadClass('org.lwjgl.glfw.GLFW')
  const Vector = Java.loadClass('org.joml.Vector3f')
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
  const cycleTime = 18.6
  const turnStart = 15.6, turnDuration = 1.40
  const turnLead = 1.22, turnSettle = 1.14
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

  // 坐标和半尺寸以人物皮肤的一个像素为单位。物件以碰撞盒中心为原点。
  function prop(x,z,rx,ry,rz,yaw,size) {
    return {x:x,y:ry+.02,z:z,rx:rx,ry:ry,rz:rz,yaw:yaw,size:size,
      vx:0,vy:0,vz:0,weight:1}
  }

  function clamp(x,lo,hi) { return Math.max(lo,Math.min(hi,x)) }

  // 与 FancyMenu 全屏底图共用本帧的偏轴投影。按下时射线取最近的物件，
  // 拖动时保持原抓取点所在的 Z 平面，滚轮可沿桌面前后移动。
  function pointer(s,x,y) {
    const win = Client.getWindow()
    const dx = (2*x/win.getGuiScaledWidth()-1+s.shift)*s.fov*s.target.width/s.target.height
    const dy = (1-2*y/win.getGuiScaledHeight())*s.fov
    const ray = s.inverse['transformDirection(float,float,float,org.joml.Vector3f)'](dx,dy,-1,new Vector())
    return {x:ray['get(int)'](0),y:ray['get(int)'](1),z:ray['get(int)'](2)}
  }

  const axes = ['x','y','z']
  // Quark 的 16×16 羽毛笔沿贴图对角线排列。在笔的局部坐标里分别拾取笔杆和羽片。
  const shaft = {x:-4,y:0,z:0,rx:2.95,ry:.94,rz:1}
  const feather = {x:1.75,y:.22,z:0,rx:3.95,ry:1.97,rz:1}
  function penDistance(s,ray) {
    const inv = s.pen.inverse
    function diagonal(v) {
      let x = v['get(int)'](0), y = v['get(int)'](1)
      return {x:8*(x+y),y:8*(y-x),z:16*v['get(int)'](2)}
    }
    const eye = diagonal(inv['transformPosition(float,float,float,org.joml.Vector3f)'](s.eye.x,s.eye.y,s.eye.z,new Vector()))
    const dir = diagonal(inv['transformDirection(float,float,float,org.joml.Vector3f)'](ray.x,ray.y,ray.z,new Vector()))
    return Math.min(hitDistance(eye,dir,shaft),hitDistance(eye,dir,feather))
  }

  function hitDistance(eye,ray,p) {
    let near = 0, far = 120
    for (let axis of axes) {
      let delta = p[axis]-eye[axis], radius = p['r'+axis]
      if (Math.abs(ray[axis]) < .00001) {
        if (Math.abs(delta) > radius) return Infinity
        continue
      }
      let a = (delta-radius)/ray[axis], b = (delta+radius)/ray[axis]
      near = Math.max(near,Math.min(a,b))
      far = Math.min(far,Math.max(a,b))
      if (near > far) return Infinity
    }
    return near
  }

  NativeEvents.onEvent(Press,event => {
    const s = scene, screen = event.getScreen()
    if (!s || !s.eye || failed || !(screen instanceof TitleScreen) || Client.getOverlay() ||
        event.getButton() !== 0 || event.isCanceled()) return
    const x = event.getMouseX(), y = event.getMouseY()
    for (let widget of screen.children()) {
      if (widget instanceof Widget && widget.visible && widget.isMouseOver(x,y)) return
    }
    const ray = pointer(s,x,y)
    let nearest = hitDistance(s.eye,ray,s.album), picked = null
    for (let p of s.props) {
      let distance = p === s.pen ? penDistance(s,ray) : hitDistance(s.eye,ray,p)
      if (distance < nearest) {
        picked = p
        nearest = distance
      }
    }
    if (!picked) return
    if (picked === s.pen) s.returning = null
    s.drag = {p:picked,x:x,y:y,z:picked.z,dx:picked.x-s.eye.x-nearest*ray.x,
      dy:picked.y-s.eye.y-nearest*ray.y,dz:picked.z-s.eye.z-nearest*ray.z}
    event.setCanceled(true)
  })

  function drop(s) {
    const p = s.drag.p
    if (p === s.pen) {
      s.returning = {x:p.x,y:p.y,z:p.z,start:s.last}
      p.vx = p.vy = p.vz = 0
    }
    s.drag = null
  }

  function captured(event) {
    return scene && scene.drag && !failed && event.getScreen() instanceof TitleScreen
  }
  NativeEvents.onEvent(Drag,event => {
    if (!captured(event) || event.getMouseButton() !== 0) return
    scene.drag.x = event.getMouseX()
    scene.drag.y = event.getMouseY()
    event.setCanceled(true)
  })
  NativeEvents.onEvent(Scroll,event => {
    if (!captured(event)) return
    const d = scene.drag
    d.z = clamp(d.z-event.getScrollDeltaY()*1.15,3+d.p.rz,16-d.p.rz)
    event.setCanceled(true)
  })
  NativeEvents.onEvent(Release,event => {
    if (!captured(event) || event.getButton() !== 0) return
    drop(scene)
    event.setCanceled(true)
  })

  // 取最浅的穿入轴分离，冲量只作用于还在相向运动的一对物件。
  function collide(a,b) {
    const dx = a.rx+b.rx-Math.abs(a.x-b.x)
    const dy = a.ry+b.ry-Math.abs(a.y-b.y)
    const dz = a.rz+b.rz-Math.abs(a.z-b.z)
    if (dx <= 0 || dy <= 0 || dz <= 0) return
    const depth = Math.min(dx,dy,dz)
    const axis = depth === dy ? 'y' : depth === dx ? 'x' : 'z'
    const sign = a[axis] < b[axis] ? -1 : 1
    const v = 'v'+axis, total = a.weight+b.weight
    const speed = (b[v]-a[v])*sign
    const impulse = Math.max(0,speed)*(speed > 4 ? 1.24 : 1)
    a[axis] += sign*depth*a.weight/total
    b[axis] -= sign*depth*b.weight/total
    a[v] += sign*impulse*a.weight/total
    b[v] -= sign*impulse*b.weight/total
    if (axis === 'y' && b.weight === 0) {
      a.vx *= .90
      a.vz *= .90
    }
  }

  function bounds(p,axis,lo,hi) {
    const v = 'v'+axis
    if (p[axis] < lo || p[axis] > hi) {
      if ((p[axis] < lo) === (p[v] < 0)) p[v] *= Math.abs(p[v]) > 4 ? -.26 : 0
      p[axis] = clamp(p[axis],lo,hi)
    }
  }

  function moveProps(s,dt) {
    if (s.drag && (!Client.isWindowActive() || GLFW.glfwGetMouseButton(Client.getWindow().getWindow(),0) === 0)) drop(s)
    const d = s.drag
    if (d) {
      let ray = pointer(s,d.x,d.y)
      let depth = (d.z-d.dz-s.eye.z)/ray.z
      d.tx = s.eye.x+depth*ray.x+d.dx
      d.ty = s.eye.y+depth*ray.y+d.dy
    }
    // 短步长和速度上限防止快速拖动穿过薄书页。窗口失焦后不补算长时间的积压。
    const h = 1/120
    s.carry += Math.min(.075,dt)
    const count = s.props.length-(d && d.p === s.pen ? 0 : 1)
    while (s.carry >= h) {
      s.carry -= h
      for (let i = 0; i < count; i++) {
        let p = s.props[i]
        if (d && d.p === p) {
          p.vx = clamp(.52*p.vx+7*(d.tx-p.x),-42,42)
          p.vy = clamp(.52*p.vy+7*(d.ty+.35-p.y),-42,42)
          p.vz = clamp(.52*p.vz+7*(d.z-p.z),-24,24)
        } else {
          p.vy = Math.max(-42,p.vy-64*h)
          let friction = p.y <= p.ry+.025 ? .91 : .994
          p.vx *= friction
          p.vz *= friction
        }
        p.x += h*p.vx
        p.y += h*p.vy
        p.z += h*p.vz
      }
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < count; i++) {
          let p = s.props[i]
          for (let j = i+1; j < count; j++) collide(p,s.props[j])
          collide(p,s.album)
          bounds(p,'x',-14+p.rx,14-p.rx)
          bounds(p,'y',p.ry+.02,16-p.ry)
          bounds(p,'z',3+p.rz,16-p.rz)
        }
      }
    }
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
    const photos = letstogetherAlbum.photos()
    const tight = 1-ease(Client.getWindow().getGuiScaledWidth(),350,450)
    const cup = prop(9.45-.64*tight,11.2-4.15*tight,2.05,2,2.05,2.32+.82*tight,16)
    cup.block = state('handcrafted:blue_cup')
    const jar = prop(-11.25,6.55,1.8,2.16,1.8,-.18,7.68)
    jar.block = state('handcrafted:berry_jam_jar')
    const camera = prop(-8.1,11.65,2.24,1.68,2.92,2.78,8.96)
    camera.item = Item.of('exposure:camera')
    const quill = prop(0,10,1.14,3,.92,0,6.55)
    quill.inverse = new Matrix()
    quill.item = Item.of('quark:pathfinders_quill')
    const album = prop(spineX,photos.length ? 12.25 : 10.6,5.68,.91,3.92,0,0)
    album.weight = 0
    return {
      target: target, start: Date.now(), skin: Client.getSkinManager().lookupInsecure(Client.getGameProfile()),
      photos: photos, spreads: [null, null], current: 0, turnAt: turnStart,
      props: [cup, jar, camera, quill], pen: quill, album: album, inverse: new Matrix(),
      last: 0, time: 0, attention: 0, lookX: 0, lookY: .35, carry: 0, drag: null, returning: null,
      reader: companion(),
      desk: state('handcrafted:spruce_desk'), chair: state('handcrafted:spruce_chair'),
      window: state('create:spruce_window'),
      wall: state('quark:vertical_dark_oak_planks'), book: Book.bake()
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

  // 坐稳，左手压纸，右手连写、顿笔。第二行末抬眼，等同伴回应，再看回落笔点。
  // 横向进度、纸面纵向偏移、离纸高度。每小组笔画各有起收，末尾重复端点使速度归零。
  const strokes = [
    [[0,0,0],[.10,.15,0],[.05,-.21,0],[.27,-.04,0],[.38,.19,.02],
      [.30,-.14,0],[.49,-.11,0],[.61,.14,.13],[.64,.18,0],[.59,-.21,0],
      [.79,.06,0],[.91,.13,0],[.84,-.16,0],[1,0,0]],
    [[0,0,0],[.12,-.17,0],[.24,.16,0],[.35,.08,0],[.25,-.14,0],
      [.54,.01,0],[.57,.16,.15],[.64,.09,0],[.78,-.21,0],[.91,.14,0],[1,0,0]],
    [[0,0,0],[.17,.12,0],[.3,-.15,0],[.46,.06,.02],[.29,.13,.14],
      [.43,-.05,0],[.65,-.14,0],[.75,.14,0],[.62,-.08,0],[.88,-.13,0],[1,0,0]],
    [[0,0,0],[.16,.18,0],[.12,-.17,0],[.37,.02,0],[.52,.14,0],
      [.48,-.11,0],[.72,.04,0],[.83,.09,.16],[.91,.06,0],[.92,-.1,0],[1,0,0]]
  ]
  // 每段为起止秒数、行内起止位置、笔迹索引。段间短暂停笔，换行时先抬笔再回腕。
  const lines = [
    [[.32,1.66,0,.36,0],[1.78,2.79,.36,.66,2],[2.98,4.08,.66,1,1]],
    [[4.73,5.68,0,.24,1],[5.77,7.04,.24,.61,0],[7.32,8.14,.61,.84,3]],
    [[10.52,11.68,0,.31,2],[11.87,12.85,.31,.56,1],[12.94,14.18,.56,.91,0]]
  ]

  function mix(a,b,f) { return a+(b-a)*f }

  function sampleStroke(path,u,channel) {
    const last = path.length-1
    const k = Math.floor(u), f = u-k, g = 1-f
    const a = path[clamp(k-1,0,last)][channel], b = path[clamp(k,0,last)][channel]
    const c = path[clamp(k+1,0,last)][channel], d = path[clamp(k+2,0,last)][channel]
    return (a*g*g*g + b*(4-6*f*f+3*f*f*f) + c*(4-6*g*g+3*g*g*g) + d*f*f*f)/6
  }

  function handwriting(t) {
    const sec = t%cycleTime
    const row = sec < 4.73 ? 0 : sec < 10.52 ? 1 : 2
    const groups = lines[row]
    let travel = 0, guide = 0, depth = 0, lift = 0, trail = 0
    for (let group of groups) {
      if (sec < group[0]) break
      if (sec >= group[1]) {
        travel = guide = group[3]
        continue
      }
      let style = (group[4]+Math.floor(t/cycleTime))%strokes.length
      let path = strokes[style]
      let u = (sec-group[0])/(group[1]-group[0])*(path.length+1)-1
      travel = mix(group[2],group[3],sampleStroke(path,u,0))
      guide = mix(group[2],group[3],ease(sec,group[0],group[1]))
      depth = sampleStroke(path,u,1)
      lift = sampleStroke(path,u,2)
      trail = sampleStroke(path,u-.56,1)*(1-ease(u,path.length-1,path.length))
      break
    }
    const end = groups[groups.length-1][1]
    let line = row
    if (sec > end) {
      let next = row === 2 ? cycleTime : lines[row+1][0][0]
      let returnAt = row === 0 ? end+.09 : next-.78
      let glide = ease(sec,returnAt,next-.12)
      let up = ease(sec,end,end+(row === 0 ? .19 : .42))
      let down = ease(sec,next-(row === 0 ? .22 : .32),next)
      // 悬笔思考时稍稍放松手腕，再提起回到行首。
      let relax = ease(sec,end+.42,end+1.05)*(1-glide)
      lift = up*(1-down)*[.52,1.05,1.30][row]+.16*Math.sin(Math.PI*glide)-.19*relax
      travel *= 1-glide
      guide = travel
      line = mix(row,(row+1)%3,glide)
    }
    return {travel:travel,guide:guide,line:line,depth:depth,lift:lift,trail:trail}
  }

  // 只跟随字组，不逐笔点头。视线先找下一行，旁观者晚一点跟上。
  function readLine(t) {
    const sec = (t+cycleTime)%cycleTime
    if (sec < 4.73) return ease(sec,.32,4.08)-ease(sec,4.08,4.73)
    if (sec < 10.52) return .84*(ease(sec,4.73,8.14)-ease(sec,9.48,10.32))
    return .91*(ease(sec,10.52,14.18)-ease(sec,17.62,18.43))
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
    const approach = ease(t, 2.72, 5.08)
    const bend = ease(t, 4.06, 6.13)
    const watch = ease(t, 3.48, 5.57)
    // 按行进距离切换支撑脚。进桌边前收短最后一步，撑住手以后只转头回应。
    const pace = ease(approach,0,.16)*(1-ease(approach,.69,1))
    const stride = pace*Math.sin(approach*Math.PI*4)
    const settle = ease(t,4.75,5.16)*(1-ease(t,5.16,5.73))
    const lean = .07+.53*bend+.026*settle
    const yaw = 1.31-.59*ease(t,3.62,5.32)+.036*stride
    const dx = Math.sin(yaw), dz = Math.cos(yaw)
    const entrance = 14+17*Math.max(0,aspect-1.78)
    const hipX = -17.35-entrance*(1-approach)
    const hipY = -1.25-.16*stride*stride-.10*settle
    const hipZ = -5.7-1.9*(1-bend)
    const x = hipX+12*dx*Math.sin(lean)
    const y = hipY+12*Math.cos(lean)
    const z = hipZ+12*dz*Math.sin(lean)
    // Keep the legs under the hips as the shoulders lean over the desk.
    const step = .21*stride+.08*bend
    part(m.rightLeg,m.rightPants,hipX-2*dz,hipY,hipZ+2*dx,
      new Quat().rotationY(yaw).rotateX(-step))
    part(m.leftLeg,m.leftPants,hipX+2*dz,hipY,hipZ-2*dx,
      new Quat().rotationY(yaw).rotateX(step))
    part(m.body,m.jacket,x,y,z,new Quat().rotationY(yaw).rotateX(lean))
    part(m.head,m.hat,x,y,z,new Quat().rotationY(1.2-.49*watch-.076*(travel-.5)*watch+.54*gaze*bend)
      .rotateX(.14+.38*watch-.51*gaze*bend)
      .rotateZ(-.105*watch+.082*gaze))

    const armY = y-2*Math.cos(lean)
    const armX = x-2*dx*Math.sin(lean)
    const armZ = z-2*dz*Math.sin(lean)
    const reach = reader.slim ? 10.5 : 10
    const support = Math.acos(Math.min(1,(armY-.36)/Math.sqrt(reach*reach+4))) + Math.atan(2/reach)
    // Clear the back edge first, then settle the sleeve onto the desktop.
    const plant = ease(t,3.45,4.65)
    const clearance = .24*plant*(1-ease(t,4.78,5.97))
    part(m.rightArm,m.rightSleeve,armX-5*dz,armY,armZ+5*dx,
      new Quat().rotationY(yaw-.49*ease(t,3.85,4.86)).rotateX(-support*plant-clearance+.23*stride*(1-plant)))
    part(m.leftArm,m.leftSleeve,armX+5*dz,armY,armZ-5*dx,
      new Quat().rotationY(yaw).rotateX(.18*bend-.21*stride))
  }

  function draw(s, buffers, now) {
    const t = s.time
    const pose = new PoseStack()
    function at(x,y,z) { pose['translate(float,float,float)'](x,y,z) }
    function turn(q) { pose['mulPose(org.joml.Quaternionf)'](q) }
    function scale(k) { pose.scale(k,k,k) }
    function block(model,x,y,z,angle,size) {
      const unit = size || 16
      pose.pushPose()
      at(x,y,z)
      if (angle) turn(new Quat().rotationY(angle))
      at(-unit/2,0,-unit/2)
      scale(unit)
      Client.getBlockRenderer().renderSingleBlock(model,pose,buffers,light,overlay)
      pose.popPose()
    }
    // Coordinates use one player texel per unit. The desk surface is Y=0.
    for (let x = -32; x <= 32; x += 16) block(s.desk,x,-16,10.8,0)
    block(s.chair,0,-15.8,0,Math.PI)
    for (let p of s.props) {
      if (p === s.pen) continue
      if (p.block) block(p.block,p.x,p.y-p.ry,p.z,p.yaw,p.size)
      else {
        // Exposure 的相机模型底面在模型坐标 y=0，镜头朝 -Z。
        pose.pushPose()
        at(p.x,p.y-p.ry+p.size/2,p.z)
        turn(new Quat().rotationY(p.yaw))
        at(0,0,p.size/16)
        scale(p.size)
        Client.getItemRenderer().renderStatic(p.item,Display.NONE,light,overlay,pose,buffers,null,0)
        pose.popPose()
      }
    }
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
    at(spineX,bookY,s.album.z)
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
          s.turnAt += cycleTime
        } else {
          turnTime = t-s.turnAt
          // 先轻捻页角，越过书脊后借惯性落下，末段减速贴纸。
          flip = .09*ease(turnTime,0,.34)+.8*ease(turnTime,.12,1.16)+.11*ease(turnTime,.93,turnDuration)
          pageAngle = pageTilt + (Math.PI-2*pageTilt)*flip
          if (turnTime >= turnDuration+turnSettle) {
            s.current = other
            s.turnAt += cycleTime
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
    // 翻页时抬高书的碰撞面；书和照片本身始终不能被抓取。
    s.album.ry = .91 + .5*pageRadius*Math.sin(Math.PI*flip)
    s.album.y = s.album.ry+.02
    // 隔轮改变两处停顿的长短，进翻页段前回到同一时钟，手和纸保持同步。
    const local = t%cycleTime
    const timing = Math.floor(t/cycleTime)%2 === 0 ? 0 :
      .20*ease(local,.5,3.7)-.43*ease(local,4.75,7.92)+.23*ease(local,10.7,13.91)
    const sec = local+timing
    const script = handwriting(t+timing)
    // 先让开笔再够页角。越过书脊后逐渐收肩，压完纸才把右手送回。
    const release = ease(turnTime,turnDuration+.22,turnDuration+turnSettle)
    const pullBack = ease(turnTime,-turnLead,-.46)*(1-ease(turnTime,turnDuration+.38,turnDuration+turnSettle))
    const reachPage = ease(turnTime,-.83,-.08)
    const turning = reachPage*(1-release)
    const sweep = ease(turnTime,-.95,-.12)*(1-ease(flip,.05,.92))
    const focus = ease(turnTime,-turnLead,-.51)*(1-release)
    const watchPage = ease(turnTime,-.09,turnDuration-.15)
    const wait = ease(s.attention,0,1)*(1-focus)
    // 同伴晚半拍回应，执笔者先低头找回落笔点。独处时只短暂望向窗边。
    const glance = ease(sec,8.36,8.96)*(1-ease(sec,9.48,10.14))
    const answer = ease(sec,8.73,9.22)*(1-ease(sec,9.81,10.44))
    const glanceBody = ease(sec,8.55,9.10)*(1-ease(sec,9.61,10.28))
    const review = ease(sec,14.53,15.19)*(1-ease(sec,16.46,17.64))*(1-focus)
    const glanceSize = s.reader ? 1 : .56
    if (s.reader && now >= 2.72) {
      try {
        let other = s.reader.info.getSkin()
        playerModel(s.reader,other)
        v = buffers.getBuffer(RenderType.entityCutoutNoCull(other.texture()))
        readBook(s.reader,part,now,s.target.width/s.target.height,
          mix(readLine(sec-.21),1-flip,focus),answer*(1-wait))
      } catch (error) {
        console.warn('Sunset desk reader: ' + error)
        s.reader = null
      }
    }
    const skin = s.skin.get()
    const m = playerModel(s,skin)
    const slim = s.slim
    v = buffers.getBuffer(RenderType.entityCutoutNoCull(skin.texture()))
    // 写字和换行时肩线、躯干深度、前倾角固定。只有够对页时才探身。
    const lean = .21+.115*sweep
    const twist = .245-.14*glanceBody*glanceSize-.74*sweep
    const bodyX = -1.18*sweep
    const y = 8.28+.16*turning
    const z = 1.18+1.32*sweep
    part(m.body,m.jacket,bodyX,y,z,new Quat().rotationY(twist).rotateX(lean))
    const reading = readLine(sec+.135)
    const headYaw = mix(-.012-.143*reading,.51*watchPage-.31,focus)
      -1.06*glanceSize*glance+.14*review
    const headPitch = .375+.048*(ease(sec,4,4.65)+ease(sec,9.8,10.44)-2*ease(sec,17.62,18.49))
      -.44*glance*glanceSize-.12*review-.20*focus*Math.sin(Math.PI*watchPage)
    const headRoll = .062-.034*reading-.134*glance+.038*review-.069*sweep
    part(m.head,m.hat,bodyX,y,z,new Quat().rotationY(mix(headYaw,s.lookX,wait))
      .rotateX(mix(headPitch,s.lookY,wait)).rotateZ(mix(headRoll,-.08,wait)))

    // Solve the lower outside corner against the open pages. No shoulder bob at contact.
    const reach = slim ? 10.5 : 10
    function down(shoulder,plane) {
      return Math.acos((shoulder-plane)/Math.sqrt(reach*reach+4)) + Math.atan(2/reach)
    }
    const shoulder = y-2*Math.cos(lean)
    const armX = bodyX-2*Math.sin(lean)*Math.sin(twist)
    const armZ = z-2*Math.sin(lean)*Math.cos(twist)
    const shoulderX = 5*Math.cos(twist)
    const offset = 5*Math.sin(twist)
    const leftY = shoulder-.22
    const leftX = armX+shoulderX
    const restYaw = -.186-.024*glanceBody
    const restPitch = down(leftY,1.53+3.4*wait)
    let leftYaw = restYaw, leftPitch = restPitch
    if (turning > 0) {
      // 手掌下沿沿书页外缘走弧线，过书脊后往页心收，避开旁边的杯子。
      // Rhino 在 draw 的条件块内会对 const 报重复声明。
      let press = ease(turnTime,turnDuration-.2,turnDuration+.18)
      let handX = spineX-pageRadius*Math.cos(pageAngle)-1.54*ease(flip,.55,1)-.44*press
      let handY = bookY+pageScale*Math.sin(bookAngle)+pageRadius*Math.sin(pageAngle)+.34-.15*press
      let pitch = down(leftY,handY)
      let span = reach*Math.sin(pitch)-2*Math.cos(pitch)
      let aim = Math.asin(Math.max(-1,Math.min(1,(handX-leftX)/span)))
      leftYaw += (aim-restYaw)*turning
      leftPitch += (pitch-restPitch)*turning + .24*Math.sin(Math.PI*reachPage) + .085*Math.sin(Math.PI*release)
    }
    part(m.leftArm,m.leftSleeve,leftX,leftY,armZ-offset,
      new Quat().rotationY(leftYaw).rotateX(-leftPitch))

    // 先在纸面上定笔尖，再反推持笔方向。Quark 羽毛笔尖位于模型中心左七、下六像素。
    // 行距靠羽管在掌中的倾角吸收，躯干不跟随笔尖，笔尾略迟于笔锋。
    const pen = s.pen
    const unit = pen.size/16
    const away = pullBack+(1-pullBack)*wait
    const rightX = armX-shoulderX, rightY = shoulder+.06, rightZ = armZ+offset
    const tipX = spineX-.94-3.12*script.travel
    const paperZ = 11.36+(s.photos.length ? .39 : 0)-.74*script.line
    const tipZ = paperZ+script.depth
    const tipY = bookY+pageScale*Math.sin(bookAngle)+.048+(spineX-tipX)*Math.tan(pageTilt)+script.lift
    const tilt = 1.403+.31*script.trail+.055*script.lift+.09*away
    const nibSide = unit*(6*Math.sin(tilt)-7*Math.cos(tilt))
    const nibDrop = unit*(7*Math.sin(tilt)+6*Math.cos(tilt))
    const dx = tipX-rightX, dz = tipZ-rightZ
    const side = nibSide-.28
    const aimYaw = Math.atan2(dx,dz)-Math.asin(clamp(side/Math.sqrt(dx*dx+dz*dz),-1,1))
    // 左手跨到对页时右臂先向外让，纸越过书脊后收回一半，笔尖留在相机上方。
    const clearPage = pullBack*(1-ease(flip,.12,.63))
    const yaw = mix(aimYaw,-.17*pullBack-.235*clearPage-.025*wait,away)
    const angle = down(rightY,mix(tipY+.48,3.96+1.12*clearPage+1.43*wait,away))
    const writing = new Quat().rotationY(yaw).rotateX(-angle)
    part(m.rightArm,m.rightSleeve,rightX,rightY,rightZ,new Quat()['set(org.joml.Quaternionfc)'](writing))

    // 用字组的平均位置算笔杆俯仰，细小笔画不会把整支羽毛笔来回甩动。
    const guideX = spineX-.94-3.12*script.guide-rightX
    const guideZ = paperZ-rightZ
    const span = Math.sqrt(Math.max(0,guideX*guideX+guideZ*guideZ-1.68*1.68))
    const palm = (reach+.24)*Math.sin(angle)
    const rake = mix(Math.asin(clamp((palm-span)/3.22,-.14,.71)),.17,away)
    const forward = nibDrop*Math.sin(rake)
    const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw)
    if (!s.drag || s.drag.p !== pen) {
      pen.x = mix(tipX-nibSide*cosYaw+forward*sinYaw,rightX-.28*cosYaw+palm*sinYaw,away)
      pen.y = mix(tipY+nibDrop*Math.cos(rake),rightY-(reach+.24)*Math.cos(angle)+.79,away)
      pen.z = mix(tipZ+nibSide*sinYaw+forward*cosYaw,rightZ+.28*sinYaw+palm*cosYaw,away)
      if (s.returning) {
        let f = ease(now-s.returning.start,0,.46)
        pen.x = s.returning.x+(pen.x-s.returning.x)*f
        pen.y = s.returning.y+(pen.y-s.returning.y)*f+1.1*Math.sin(Math.PI*f)
        pen.z = s.returning.z+(pen.z-s.returning.z)*f
        if (f >= 1) s.returning = null
      }
    }
    pose.pushPose()
    at(pen.x,pen.y,pen.z)
    turn(new Quat().rotationY(yaw).rotateX(rake).rotateZ(tilt))
    scale(pen.size)
    pose.last().pose()['invert(org.joml.Matrix4f)'](pen.inverse)
    Client.getItemRenderer().renderStatic(pen.item,Display.NONE,light,overlay,pose,buffers,null,0)
    pose.popPose()
  }

  // 物件占住书面时暂缓落笔。已经捻起的纸先翻完，同伴进场不受影响。
  function advance(s,now) {
    const dt = clamp(now-s.last,0,.12)
    s.last = now
    moveProps(s,dt)
    let target = s.drag ? s.drag.p : s.returning ? s.pen : null
    if (!target) {
      for (let p of s.props) {
        if (p !== s.pen && Math.abs(p.x-spineX) < p.rx+s.album.rx-.02 &&
            Math.abs(p.z-s.album.z) < p.rz+s.album.rz-.02 && p.y-p.ry < 7) {
          target = p
          break
        }
      }
    }
    if (target) {
      let follow = 1-Math.exp(-8*dt)
      s.lookX += (clamp(Math.atan2(target.x,target.z),-1,1)-s.lookX)*follow
      s.lookY += (clamp(Math.atan2(9-target.y,target.z),-.52,.65)-s.lookY)*follow
    }
    s.attention = clamp(s.attention+dt*(target ? 2.6 : -1.8),0,1)
    const inTurn = s.photos.length > 6 && s.time >= s.turnAt-turnLead
    s.time += dt*(inTurn ? 1 : 1-ease(s.attention,0,.83))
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
    const together = s.reader ? 1 : 0
    // 右侧菜单宽 130 GUI 像素，小窗口给桌面两侧留出可拾取的空间。
    const room = clamp(1-134/Client.getWindow().getGuiScaledWidth(),.56,.8)
    const framing = Math.max(1,(1.36+.13*together)/(room*aspect))
    s.fov = (.298+.052*together)*framing
    s.shift = 2*Math.min(.32/aspect,.5-room*(.44+.053*together))
    const projection = new Matrix().setPerspective(2*Math.atan(s.fov),aspect,1,120)
    projection.m20(s.shift)
    view.pushMatrix()
    try {
      s.target.clear(Minecraft.ON_OSX)
      s.target.bindWrite(true)
      if (guiLights) guiLights.setupForGUI(true)
      RenderSystem.setShaderColor(1,1,1,1)
      RenderSystem.setShaderFogStart(100)
      RenderSystem.setShaderFogEnd(121)
      view.identity()
      s.eye = {x:-15,y:18,z:42}
      view['lookAt(float,float,float,float,float,float,float,float,float)'](s.eye.x,s.eye.y,s.eye.z,0,6.05,2,0,1,0)
      view['invert(org.joml.Matrix4f)'](s.inverse)
      advance(s,t)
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
    if (failed || !(event.getScreen() instanceof TitleScreen) || Client.getOverlay() !== null) {
      if (scene && scene.drag) drop(scene)
      return
    }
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
