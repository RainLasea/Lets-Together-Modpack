(() => {
  if (!Platform.isLoaded('exposure')) return
  const ExposureServer = Java.loadClass('io.github.mortuusars.exposure.ExposureServer')
  const KubeJSNet = Java.loadClass('dev.latvian.mods.kubejs.net.KubeJSNet')
  const payload = KubeJSNet.SEND_DATA_FROM_SERVER.id()

  // 只发送摄影者自己的底片编号，图像仍由 Exposure 传输。
  function send(player, frames) {
    if (!player.connection || !player.connection['hasChannel(net.minecraft.resources.ResourceLocation)'](payload)) return
    const ids = []
    for (let frame of frames) {
      let key = frame.identifier()
      if (key.isId()) ids.push(String(key.id()))
    }
    if (ids.length) player.sendData('letstogether:album_frames', {ids: ids})
  }

  PlayerEvents.loggedIn(event => {
    const history = ExposureServer.frameHistory()
    send(event.player, history['getFramesOf(net.minecraft.world.entity.Entity)'](event.player))
  })

  ExposureEvents.frameAdded(event => {
    const operator = event.getCameraHolder().getServerPlayerExecutingExposure()
    if (!operator.isPresent()) return
    const player = operator.get(), frame = event.getFrame()
    // 加入胶卷的事件早于客户端拍摄和上传，稍后再请求照片。
    event.getServer().scheduleInTicks(60, () => {
      if (!player.hasDisconnected()) send(player, [frame])
    })
  })
})()
