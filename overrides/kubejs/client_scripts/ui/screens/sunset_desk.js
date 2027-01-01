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
  const Vec3d = Java.loadClass('org.joml.Vector3d')
  const SablePose = Java.loadClass('dev.ryanhcode.sable.companion.math.Pose3d')
  const SableBox = Java.loadClass('dev.ryanhcode.sable.api.physics.object.box.BoxPhysicsObject')
  const SableForces = Java.loadClass('dev.ryanhcode.sable.api.physics.force.ForceTotal')
  const SableOBB = Java.loadClass('dev.ryanhcode.sable.api.math.OrientedBoundingBox3d')
  const SableScratch = Java.loadClass('dev.ryanhcode.sable.api.math.LevelReusedVectors')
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
      return {info:info,look:vec(0,1.5,11),attention:0}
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

  // 主菜单没有 ServerLevel。用 Sable 的 BoxPhysicsObject、OBB 和点冲量，
  // 在渲染线程以固定步长推进独立的桌面场景，不创建或借用存档的物理世界。
  function vec(x,y,z) { return {x:x,y:y,z:z} }
  function minus(a,b) { return vec(a.x-b.x,a.y-b.y,a.z-b.z) }
  function plus(a,b) { return vec(a.x+b.x,a.y+b.y,a.z+b.z) }
  function times(a,k) { return vec(a.x*k,a.y*k,a.z*k) }
  function addTo(a,b,k) { a.x+=b.x*k; a.y+=b.y*k; a.z+=b.z*k }
  function dot(a,b) { return a.x*b.x+a.y*b.y+a.z*b.z }
  function cross(a,b) { return vec(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x) }
  function limit(a,max) {
    const n = dot(a,a)
    if (n > max*max) {
      let f = max/Math.sqrt(n)
      a.x*=f; a.y*=f; a.z*=f
    }
  }
  function values(v) { return vec(v['get(int)'](0),v['get(int)'](1),v['get(int)'](2)) }
  function assign(v,a) { return v['set(double,double,double)'](a.x,a.y,a.z) }
  function localVector(p,v) { return vec(dot(p.i,v),dot(p.j,v),dot(p.k,v)) }
  function worldVector(p,v) {
    const r = times(p.i,v.x)
    addTo(r,p.j,v.y)
    addTo(r,p.k,v.z)
    return r
  }
  function updateAxes(p) {
    p.i = values(p.rot['transformPositiveX(org.joml.Vector3d)'](p.tmp))
    p.j = values(p.rot['transformPositiveY(org.joml.Vector3d)'](p.tmp))
    p.k = values(p.rot['transformPositiveZ(org.joml.Vector3d)'](p.tmp))
    p.ex = p.rx*Math.abs(p.i.x)+p.ry*Math.abs(p.j.x)+p.rz*Math.abs(p.k.x)
    p.ey = p.rx*Math.abs(p.i.y)+p.ry*Math.abs(p.j.y)+p.rz*Math.abs(p.k.y)
    p.ez = p.rx*Math.abs(p.i.z)+p.ry*Math.abs(p.j.z)+p.rz*Math.abs(p.k.z)
    p.obb.setOrientation(p.rot)
    if (p.handle) {
      let handle = p.handle
      handle.offset = worldVector(p,handle.center)
      handle.i = p.i
      handle.j = p.j
      handle.k = p.k
      handle.obb.setOrientation(p.rot)
      for (let axis of axes) {
        handle['e'+axis] = Math.abs(p.i[axis])*handle.rx+Math.abs(p.j[axis])*handle.ry+Math.abs(p.k[axis])*handle.rz
      }
    }
  }

  function handleAt(p) {
    const handle = p.handle
    handle.x = p.x+handle.offset.x
    handle.y = p.y+handle.offset.y
    handle.z = p.z+handle.offset.z
    return handle
  }
  function prop(scratch,x,z,rx,ry,rz,yaw,size,mass) {
    const body = new SableBox(new SablePose(),new Vec3d(rx,ry,rz),mass || 1)
    const pose = body.getPose()
    const inv = mass ? 1/body.getMass() : 0
    const p = {x:x,y:ry+.02,z:z,rx:rx,ry:ry,rz:rz,size:size,
      position:pose.position(),rot:pose.orientation().rotationY(yaw),inv:inv,
      obb:new SableOBB(scratch),massData:body.getMassTracker(),forces:new SableForces(),
      tmp:new Vec3d(),point:new Vec3d(),v:vec(0,0,0),w:vec(0,0,0),
      // 长方体三个主轴的逆转动惯量，用实际半尺寸处理细长的笔和扁平的相机。
      inertia:vec(3*inv/(ry*ry+rz*rz),3*inv/(rx*rx+rz*rz),3*inv/(rx*rx+ry*ry))}
    p.obb.setDimensions(new Vec3d(2*rx,2*ry,2*rz))
    updateAxes(p)
    return p
  }

  // 接触点沿 n 的有效逆质量，同时考虑质心平移和杠杆引起的转动。
  function mobility(p,r,n) {
    if (!p || !p.inv) return 0
    const t = localVector(p,cross(r,n))
    return p.inv+t.x*t.x*p.inertia.x+t.y*t.y*p.inertia.y+t.z*t.z*p.inertia.z
  }

  // r 和 J 都以世界轴表达，先转换到 Sable 的刚体局部坐标再施加。
  function impulse(p,r,j) {
    if (!p.inv) return
    const forces = p.forces
    forces.reset()
    forces['applyImpulseAtPoint(dev.ryanhcode.sable.api.physics.mass.MassData,org.joml.Vector3dc,org.joml.Vector3dc)'](
      p.massData,assign(p.point,localVector(p,r)),assign(p.tmp,localVector(p,j)))
    addTo(p.v,worldVector(p,values(forces.getLocalForce())),p.inv)
    const spin = values(forces.getLocalTorque())
    spin.x *= p.inertia.x
    spin.y *= p.inertia.y
    spin.z *= p.inertia.z
    addTo(p.w,worldVector(p,spin),1)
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
    if (p.obb) {
      eye = localVector(p,minus(eye,p))
      ray = localVector(p,ray)
    }
    let near = 0, far = 120
    for (let axis of axes) {
      let delta = (p.obb ? 0 : p[axis])-eye[axis], radius = p['r'+axis]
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
      if (p.handle) distance = Math.min(distance,hitDistance(s.eye,ray,handleAt(p)))
      if (distance < nearest) {
        picked = p
        nearest = distance
      }
    }
    if (!picked) return
    if (picked === s.pen) s.returning = null
    const hit = times(ray,nearest)
    addTo(hit,s.eye,1)
    s.drag = {p:picked,x:x,y:y,z:hit.z,anchor:localVector(picked,minus(hit,picked))}
    if (picked === s.pen && intersectsBox(picked,s.parts.rightArm)) s.drag.grip = s.parts.rightArm
    s.quiet = 0
    event.setCanceled(true)
  })

  function drop(s) {
    const p = s.drag.p
    if (p === s.pen) {
      s.returning = {x:p.x,y:p.y,z:p.z,start:s.last,rot:new Quat()['set(org.joml.Quaterniondc)'](p.rot)}
      p.v = vec(0,0,0)
      p.w = vec(0,0,0)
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
    d.z = clamp(d.z-event.getScrollDeltaY()*1.15,3,16)
    event.setCanceled(true)
  })
  NativeEvents.onEvent(Release,event => {
    if (!captured(event) || event.getButton() !== 0) return
    drop(scene)
    event.setCanceled(true)
  })

  function velocity(p,r) {
    const result = cross(p.w,r)
    addTo(result,p.v,1)
    return result
  }

  // 在抓住的表面点上连接阻尼弹簧。抓偏时重力会把质心摆到支点下方。
  function pull(d,h) {
    const p = d.p, arm = worldVector(p,d.anchor)
    const error = minus(minus(d.target,p),arm)
    const change = minus(times(error,24),velocity(p,arm))
    limit(change,54)
    const speed = Math.sqrt(dot(change,change))
    if (speed < .00001) return
    const axis = times(change,1/speed)
    impulse(p,arm,times(change,28*h/mobility(p,arm,axis)))
  }

  // 面接触取该面的中心，棱和角先着地时保留力臂。
  function support(p,n) {
    const u = localVector(p,n)
    // 平面已贴合时把压力合力落在质心投影处，避免小舍入误差反复掀起棱角。
    if (Math.abs(u.x)>.9999) return times(n,p.rx)
    if (Math.abs(u.y)>.9999) return times(n,p.ry)
    if (Math.abs(u.z)>.9999) return times(n,p.rz)
    return worldVector(p,vec(Math.abs(u.x)<.016 ? 0 : Math.sign(u.x)*p.rx,
      Math.abs(u.y)<.016 ? 0 : Math.sign(u.y)*p.ry,
      Math.abs(u.z)<.016 ? 0 : Math.sign(u.z)*p.rz))
  }

  // 人物由动画驱动。取接触点上一帧的世界坐标，计入手臂转动产生的速度。
  function surfaceVelocity(b,r) {
    if (b.inv) return velocity(b,r)
    if (!b.previous || !b.rate) return vec(0,0,0)
    const past = plus(b.previous,worldVector(b.previous,localVector(b,r)))
    const speed = times(minus(plus(b,r),past),b.rate)
    limit(speed,28)
    return speed
  }

  function contact(a,b,ra,rb,n) {
    const v = velocity(a,ra)
    if (b) addTo(v,surfaceVelocity(b,rb),-1)
    const speed = dot(v,n)
    if (speed >= 0) return
    const normal = -speed*(speed < -4 ? 1.24 : 1)/(mobility(a,ra,n)+mobility(b,rb,n))
    impulse(a,ra,times(n,normal))
    if (b && b.inv) impulse(b,rb,times(n,-normal))
    // 撞击本身也会引起旋转，计算摩擦前重新读取接触点的切向速度。
    const slide = velocity(a,ra)
    if (b) addTo(slide,surfaceVelocity(b,rb),-1)
    addTo(slide,n,-dot(slide,n))
    const slip = Math.sqrt(dot(slide,slide))
    if (slip > .00001) {
      let tangent = times(slide,1/slip)
      let friction = slip/(mobility(a,ra,tangent)+mobility(b,rb,tangent))
      let j = times(tangent,-Math.min(normal*.51,friction))
      impulse(a,ra,j)
      if (b && b.inv) impulse(b,rb,times(j,-1))
    }
  }

  function overlaps(a,b) {
    return Math.abs(a.x-b.x)<a.ex+b.ex && Math.abs(a.y-b.y)<a.ey+b.ey && Math.abs(a.z-b.z)<a.ez+b.ez
  }

  function separation(a,b) {
    a.obb.setPosition(assign(a.position,a))
    b.obb.setPosition(assign(b.position,b))
    return values(SableOBB['sat(dev.ryanhcode.sable.api.math.OrientedBoundingBox3d,dev.ryanhcode.sable.api.math.OrientedBoundingBox3d,org.joml.Vector3d)'](a.obb,b.obb,a.tmp))
  }

  function intersectsBox(p,space) {
    if (!overlaps(p,space)) return false
    const overlap = separation(p,space)
    return dot(overlap,overlap) > .000001
  }

  function collide(a,b) {
    contactBoxes(a,b,a,b)
    if (a.handle) contactBoxes(handleAt(a),b,a,b)
    if (b.handle) contactBoxes(a,handleAt(b),a,b)
  }

  // 杯身和杯把共用同一质心，碰到任一部分都只改变同一刚体的动量。
  function contactBoxes(a,b,bodyA,bodyB) {
    if (!overlaps(a,b)) return
    const push = separation(a,b)
    const depth = Math.sqrt(dot(push,push))
    if (!(depth > .000001)) return
    if (bodyB.bone) bodyA.onActor = true
    const n = times(push,1/depth)
    const total = bodyA.inv+bodyB.inv
    const ra = support(a,times(n,-1))
    const rb = support(b,n)
    // 角撞平面时用角的位置；两个面相遇时取接触区域中点。
    const an = localVector(a,n), bn = localVector(b,n)
    const faceA = Math.max(Math.abs(an.x),Math.abs(an.y),Math.abs(an.z)) > .9998
    const faceB = Math.max(Math.abs(bn.x),Math.abs(bn.y),Math.abs(bn.z)) > .9998
    const point = plus(a,ra)
    const other = plus(b,rb)
    if (bodyB.inv || !faceB) addTo(point,minus(other,point),faceA === faceB ? .5 : faceA ? 1 : 0)
    contact(bodyA,bodyB,minus(point,bodyA),minus(point,bodyB),n)
    addTo(bodyA,push,bodyA.inv/total)
    if (bodyB.inv) addTo(bodyB,push,-bodyB.inv/total)
  }

  // 桌面和可互动区域边缘是固定平面，使用旋转后的投影半径。
  const walls = [
    [vec(1,0,0),'ex',-14],[vec(-1,0,0),'ex',-14],
    [vec(0,0,1),'ez',3],[vec(0,0,-1),'ez',-16],
    [vec(0,-1,0),'ey',-16],[vec(0,1,0),'ey',.02]
  ]
  function wall(p,n,extent,plane) {
    const dist = plane-dot(n,p)
    let depth = dist+p[extent], shape = p
    if (p.handle) {
      let extra = dist-dot(n,p.handle.offset)+p.handle[extent]
      if (extra > depth+.00001) {
        depth = extra
        shape = p.handle
      }
    }
    if (depth <= 0) return
    addTo(p,n,depth)
    const r = support(shape,times(n,-1))
    if (shape !== p) addTo(r,shape.offset,1)
    contact(p,null,r,null,n)
    if (n.y > 0) p.grounded = true
  }

  function confine(p) {
    for (let side of walls) wall(p,side[0],side[1],side[2])
  }

  function actorTouchesProps(s) {
    for (let p of s.props) {
      if (p === s.pen) continue
      let handle = p.handle ? handleAt(p) : null
      for (let bone of s.bones) {
        if (intersectsBox(p,bone) || (handle && intersectsBox(handle,bone))) return true
      }
    }
    return false
  }

  function moveProps(s,dt) {
    const d = s.drag, book = s.album
    if (book.ey !== book.ry) {
      book.ey = book.ry
      book.obb.getDimensions()['set(double,double,double)'](2*book.rx,2*book.ry,2*book.rz)
      s.quiet = 0
    }
    if (!d && s.quiet >= 30) {
      if (!actorTouchesProps(s)) return
      s.quiet = 0
    }
    if (d) {
      let ray = pointer(s,d.x,d.y)
      d.target = times(ray,(d.z-s.eye.z)/ray.z)
      addTo(d.target,s.eye,1)
      d.target.x = clamp(d.target.x,-14,14)
      d.target.y = clamp(d.target.y+.38,.02,16)
    }
    const h = 1/120
    s.carry += Math.min(.075,dt)
    const count = s.props.length-(d && d.p === s.pen ? 0 : 1)
    while (s.carry >= h) {
      s.carry -= h
      let quiet = !d
      for (let i = 0; i < count; i++) {
        let p = s.props[i]
        p.grounded = false
        p.onActor = false
        p.v.y -= 64*h
        if (d && p === d.p) pull(d,h)
        limit(p.v,42)
        limit(p.w,11)
        addTo(p,p.v,h)
        p.rot['integrate(double,double,double,double)'](h,p.w.x,p.w.y,p.w.z).normalize()
        updateAxes(p)
      }
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < count; i++) {
          let p = s.props[i]
          for (let j = i+1; j < count; j++) collide(p,s.props[j])
          for (let bone of s.bones) {
            // 笔一开始嵌在握笔手中。首次离手后，再碰这只手也会被挡住。
            if (d && p === s.pen && bone === d.grip) {
              if (intersectsBox(p,bone)) continue
              d.grip = null
            }
            collide(p,bone)
          }
          collide(p,book)
          confine(p)
        }
      }
      for (let i = 0; i < count; i++) {
        let p = s.props[i]
        let grounded = p.grounded
        p.v = times(p.v,grounded ? .96 : .996)
        p.w = times(p.w,grounded ? .93 : d && d.p === p ? .98 : .994)
        if (p.onActor || dot(p.v,p.v) > .012 || dot(p.w,p.w) > .0025) quiet = false
      }
      s.quiet = quiet ? s.quiet+1 : 0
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
    const scratch = new SableScratch()
    // Handcrafted single 杯身绕 Y 转 22.5°，把手位于杯身局部 -X 一侧。
    const cup = prop(scratch,9.75,11.2-4.15*tight,1.5,2,1.5,2.32+.82*tight+Math.PI/8,16,.64)
    cup.block = state('handcrafted:blue_cup')
    cup.handle = {center:vec(-2.5,.5,0),rx:1,ry:1.5,rz:.14,
      position:new Vec3d(),tmp:new Vec3d(),obb:new SableOBB(scratch)}
    cup.handle.obb.setDimensions(new Vec3d(2,3,.28))
    updateAxes(cup)
    // 留出收笔和翻页时右袖扫过的空间，避免无人操作时把摆件推走。
    const jar = prop(scratch,-11.72,5.48,1.54,1.98,1.54,-.15,7.04,1.15)
    jar.block = state('handcrafted:berry_jam_jar')
    const camera = prop(scratch,-10.9,10.68,1.68,1.68,2.8,2.97,8.96,1.65)
    camera.item = Item.of('exposure:camera')
    const quill = prop(scratch,0,10,3.82,1.02,.24,0,6.55,.09)
    quill.inverse = new Matrix()
    quill.item = Item.of('quark:pathfinders_quill')
    const album = prop(scratch,spineX,photos.length ? 12.25 : 10.6,5.68,.91,3.92,0,0,0)
    // 书上方保留写字和翻页所需空间。边缘略内缩，避免贴住封面外侧就暂停。
    const pageSpace = {x:spineX,y:3.5,z:album.z,ex:album.rx-.03,ey:3.5,ez:album.rz-.03,
      position:new Vec3d(),obb:new SableOBB(scratch)}
    pageSpace.obb.setDimensions(new Vec3d(2*pageSpace.ex,7,2*pageSpace.ez))
    return {
      target: target, start: Date.now(), skin: Client.getSkinManager().lookupInsecure(Client.getGameProfile()),
      photos: photos, spreads: [null, null], current: 0, turnAt: turnStart,
      props: [cup, jar, camera, quill], pen: quill, album: album, pageSpace: pageSpace, inverse: new Matrix(),
      last: 0, time: 0, attention: 0, lookX: 0, lookY: .35, carry: 0, quiet: 30, drag: null, returning: null,
      reader: companion(), scratch: scratch, bones: [],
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

  // 坐稳，左手压纸，右手连写、顿笔。第二行末悬笔片刻，视线留在纸上。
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
      actor.parts = {}
    }
    return actor.player
  }

  // 与 PlayerModel 的局部像素坐标一致，包含帽子、外套和袖子的外层厚度。
  // 只为实际绘制的身体部位建盒，inv=0，永不向人物写入碰撞冲量或位移。
  function bodyBox(scratch,name,slim) {
    const obb = new SableOBB(scratch)
    const b = {bone:true,inv:0,obb:obb,position:obb.getPosition(),rot:obb.getOrientation(),
      tmp:new Vec3d(),center:vec(0,6,0),rx:2.25,ry:6.25,rz:2.25}
    if (name === 'head') {
      b.center.y = -4
      b.rx = b.ry = b.rz = 4.5
    } else if (name === 'body') {
      b.rx = 4.25
    } else if (name === 'leftArm' || name === 'rightArm') {
      b.center = vec((name === 'leftArm' ? 1 : -1)*(slim ? .5 : 1),4,0)
      b.rx = slim ? 1.75 : 2.25
    }
    obb.setDimensions(new Vec3d(2*b.rx,2*b.ry,2*b.rz))
    return b
  }

  function poseBody(s,actor,name,x,y,z,q,dt) {
    let b = actor.parts[name]
    if (!b) {
      b = bodyBox(s.scratch,name,actor.slim)
      actor.parts[name] = b
    } else {
      b.previous = {x:b.x,y:b.y,z:b.z,i:b.i,j:b.j,k:b.k}
    }
    b.rate = dt > 0 ? 1/dt : 0
    b.rot['set(org.joml.Quaternionfc)'](q).normalize()
    updateAxes(b)
    const offset = worldVector(b,b.center)
    b.x = x+offset.x
    b.y = y+offset.y
    b.z = z+offset.z
    s.bones.push(b)
  }

  // Walk in once, then follow the pen. Rotate the torso about the hips so
  // the shoulders reach the desk before the head settles over the page.
  function readBook(reader, part, t, aspect, travel) {
    const m = reader.player
    const approach = ease(t, 2.72, 5.08)
    const bend = ease(t, 4.06, 6.13)
    const watch = ease(t, 3.48, 5.57)
    // 按行进距离切换支撑脚。到桌边前收短最后一步，撑住手以后只转头看物件。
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
    part(reader,'rightLeg',m.rightPants,hipX-2*dz,hipY,hipZ+2*dx,
      new Quat().rotationY(yaw).rotateX(-step))
    part(reader,'leftLeg',m.leftPants,hipX+2*dz,hipY,hipZ-2*dx,
      new Quat().rotationY(yaw).rotateX(step))
    part(reader,'body',m.jacket,x,y,z,new Quat().rotationY(yaw).rotateX(lean))
    // 同伴站在书桌侧面，从自己的眼位瞄准物件，进场和俯身时也跟随位置变化。
    const gaze = ease(reader.attention,0,1)
    const toX = reader.look.x-x, toZ = reader.look.z-z
    const targetYaw = clamp(Math.atan2(toX,toZ),yaw-1.2,yaw+1.2)
    const targetPitch = clamp(Math.atan2(y+3.5-reader.look.y,Math.sqrt(toX*toX+toZ*toZ)),-.62,.93)
    const pageYaw = 1.2-.49*watch-.076*(travel-.5)*watch
    part(reader,'head',m.hat,x,y,z,new Quat().rotationY(mix(pageYaw,targetYaw,gaze))
      .rotateX(mix(.14+.38*watch,targetPitch,gaze))
      .rotateZ(mix(-.105*watch,-.035,gaze)))

    const armY = y-2*Math.cos(lean)
    const armX = x-2*dx*Math.sin(lean)
    const armZ = z-2*dz*Math.sin(lean)
    const reach = reader.slim ? 10.5 : 10
    const support = Math.acos(Math.min(1,(armY-.36)/Math.sqrt(reach*reach+4))) + Math.atan(2/reach)
    // Clear the back edge first, then settle the sleeve onto the desktop.
    const plant = ease(t,3.45,4.65)
    const clearance = .24*plant*(1-ease(t,4.78,5.97))
    part(reader,'rightArm',m.rightSleeve,armX-5*dz,armY,armZ+5*dx,
      new Quat().rotationY(yaw-.49*ease(t,3.85,4.86)).rotateX(-support*plant-clearance+.23*stride*(1-plant)))
    part(reader,'leftArm',m.leftSleeve,armX+5*dz,armY,armZ-5*dx,
      new Quat().rotationY(yaw).rotateX(.18*bend-.21*stride))
  }

  function draw(s, buffers, now, dt) {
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
    s.bones.length = 0
    function part(actor,name,outer,x,y,z,q) {
      const base = actor.player[name]
      pose.pushPose()
      at(x,y,z)
      turn(q.rotateX(Math.PI))
      poseBody(s,actor,name,x,y,z,q,dt)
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
    const review = ease(sec,14.53,15.19)*(1-ease(sec,16.46,17.64))*(1-focus)
    if (s.reader && now >= 2.72) {
      try {
        let other = s.reader.info.getSkin()
        playerModel(s.reader,other)
        v = buffers.getBuffer(RenderType.entityCutoutNoCull(other.texture()))
        readBook(s.reader,part,now,s.target.width/s.target.height,mix(readLine(sec-.21),1-flip,focus))
      } catch (error) {
        console.warn('Sunset desk reader: ' + error)
        s.bones.length = 0
        s.reader = null
      }
    }
    const skin = s.skin.get()
    const m = playerModel(s,skin)
    const slim = s.slim
    v = buffers.getBuffer(RenderType.entityCutoutNoCull(skin.texture()))
    // 写字和换行时肩线、躯干深度、前倾角固定。只有够对页时才探身。
    const lean = .21+.115*sweep
    const twist = .245-.74*sweep
    const bodyX = -1.18*sweep
    const y = 8.28+.16*turning
    const z = 1.18+1.32*sweep
    part(s,'body',m.jacket,bodyX,y,z,new Quat().rotationY(twist).rotateX(lean))
    const reading = readLine(sec+.135)
    const headYaw = mix(-.012-.143*reading,.51*watchPage-.31,focus)+.14*review
    const headPitch = .375+.048*(ease(sec,4,4.65)+ease(sec,9.8,10.44)-2*ease(sec,17.62,18.49))
      -.12*review-.20*focus*Math.sin(Math.PI*watchPage)
    const headRoll = .062-.034*reading+.038*review-.069*sweep
    part(s,'head',m.hat,bodyX,y,z,new Quat().rotationY(mix(headYaw,s.lookX,wait))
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
    const restYaw = -.186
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
    part(s,'leftArm',m.leftSleeve,leftX,leftY,armZ-offset,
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
    part(s,'rightArm',m.rightSleeve,rightX,rightY,rightZ,new Quat()['set(org.joml.Quaternionfc)'](writing))

    // 收齐本帧两人的姿势后再解算物件，同一帧绘制碰撞后的结果。
    moveProps(s,dt)
    for (let p of s.props) {
      if (p === s.pen) continue
      pose.pushPose()
      at(p.x,p.y,p.z)
      turn(new Quat()['set(org.joml.Quaterniondc)'](p.rot))
      if (p.handle) {
        turn(new Quat().rotationY(-Math.PI/8))
        at(-.1353,0,.32664)
      }
      if (p.block) block(p.block,0,-p.ry,0,0,p.size)
      else {
        // Exposure 的相机模型底面在模型坐标 y=0，镜头朝 -Z。
        at(0,p.size/2-p.ry,p.size/16)
        scale(p.size)
        Client.getItemRenderer().renderStatic(p.item,Display.NONE,light,overlay,pose,buffers,null,0)
      }
      pose.popPose()
    }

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
      // 笔杆沿贴图对角线。刚体局部 X 轴顺着笔杆，归还时沿短弧转回握笔姿势。
      let held = new Quat().rotationY(yaw).rotateX(rake).rotateZ(tilt+Math.PI/4)
      if (s.returning) {
        let f = ease(now-s.returning.start,0,.46)
        held['slerp(org.joml.Quaternionfc,float)'](s.returning.rot,1-f)
        pen.x = s.returning.x+(pen.x-s.returning.x)*f
        pen.y = s.returning.y+(pen.y-s.returning.y)*f+1.1*Math.sin(Math.PI*f)
        pen.z = s.returning.z+(pen.z-s.returning.z)*f
        if (f >= 1) s.returning = null
      }
      pen.rot['set(org.joml.Quaternionfc)'](held)
      updateAxes(pen)
    }
    pose.pushPose()
    at(pen.x,pen.y,pen.z)
    turn(new Quat()['set(org.joml.Quaterniondc)'](pen.rot).rotateZ(-Math.PI/4))
    scale(pen.size)
    pose.last().pose()['invert(org.joml.Matrix4f)'](pen.inverse)
    Client.getItemRenderer().renderStatic(pen.item,Display.NONE,light,overlay,pose,buffers,null,0)
    pose.popPose()
  }

  // 物件占住书面时暂缓落笔。已经捻起的纸先翻完，同伴进场不受影响。
  function advance(s,now) {
    const dt = clamp(now-s.last,0,.12)
    s.last = now
    if (s.drag && (!Client.isWindowActive() || GLFW.glfwGetMouseButton(Client.getWindow().getWindow(),0) === 0)) drop(s)
    // 只追踪鼠标实际拿起的物件。松开后同伴回看书页，即使物件还压在纸上。
    if (s.reader) {
      let reader = s.reader
      if (s.drag) addTo(reader.look,minus(s.drag.p,reader.look),1-Math.exp(-9*dt))
      reader.attention = clamp(reader.attention+dt*(s.drag ? 2.25 : -1.9),0,1)
    }
    let target = s.drag ? s.drag.p : s.returning ? s.pen : null
    if (!target) {
      for (let p of s.props) {
        if (p !== s.pen && (intersectsBox(p,s.pageSpace) || (p.handle && intersectsBox(handleAt(p),s.pageSpace)))) {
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
    return dt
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
      const dt = advance(s,t)
      RenderSystem.applyModelViewMatrix()
      RenderSystem.setProjectionMatrix(projection,Sorting.DISTANCE_TO_ORIGIN)
      Lighting.setupLevel()
      RenderSystem.enableDepthTest()
      const buffers = graphics.bufferSource()
      draw(s,buffers,t,dt)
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
