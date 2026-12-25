(() => {
  if (!Platform.isLoaded('exposure')) return
  const cache = letstogetherAlbum.exposureCache
  const localFile = letstogetherAlbum.localFile
  let ExposureClient = Java.loadClass('io.github.mortuusars.exposure.ExposureClient')
  let ImageExporter = Java.loadClass('io.github.mortuusars.exposure.client.export.ImageExporter')
  let ResizedImage = Java.loadClass('io.github.mortuusars.exposure.client.image.ResizedImage')
  let LevelName = Java.loadClass('io.github.mortuusars.exposure.client.util.LevelNameGetter')
  let Tag = Java.loadClass('net.minecraft.nbt.Tag')
  let pending = []
  let worldCache = ''

  NetworkEvents.dataReceived('letstogether:album_frames', event => {
    let ids = event.data.getList('ids', Tag.TAG_STRING)
    // Exposure 用玩家名和世界刻生成编号，不同世界可能产生相同编号。
    worldCache = cache + '/' + String(LevelName.getWorldName()).replace(/[\\/:*?"<>|.]/g, '_')
    for (let i = 0; i < ids.size(); i++) {
      let id = String(ids.getString(i))
      if (/^[A-Za-z0-9_-]+$/.test(id) && !localFile(worldCache + '/' + id + '.png').isFile() &&
          pending.indexOf(id) < 0) pending.push(id)
    }
  })
  ClientEvents.loggedOut(() => { pending.length = 0 })

  // 调色板来自当前世界，退出后主菜单无法直接解析底片。依次缓存小图。
  ClientEvents.tick(() => {
    if (!pending.length || !Client.level || !Client.player) return
    let id = pending[0]
    let result = ExposureClient.exposureStore().getOrRequest(id)
    if (result.isError()) {
      pending.shift()
      return
    }
    let data = result.getData()
    if (!data.isPresent()) return
    pending.shift()
    let exporter = new ImageExporter(data.get(), id).withFolder(worldCache).modify(image => {
      let scale = 160 / Math.max(image.width(), image.height())
      return new ResizedImage(image, Math.round(image.width()*scale), Math.round(image.height()*scale))
    })
    Utils.runAsync(() => exporter.export())
  })
})()
