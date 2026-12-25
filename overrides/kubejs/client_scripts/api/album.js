// priority: 1

/**
 * photos() 每次都会重新排列照片，打开相册时取一次即可。
 * thumbnail() 返回的 NativeImage 由调用方交给纹理管理器或自行关闭。
 */
let letstogetherAlbum = (() => {
  const FileUtils = Java.loadClass('org.apache.commons.io.FileUtils')
  const NativeImage = Java.loadClass('com.mojang.blaze3d.platform.NativeImage')
  const directory = 'screenshots'
  const cache = 'kubejs/cache/letstogether/exposures'

  function localFile(path) {
    return Client.gameDirectory.toPath()['resolve(java.lang.String)'](path).toFile()
  }

  function photos() {
    const files = [], exposures = new Map()
    try {
      FileUtils.forceMkdir(directory)
      let list = FileUtils['listFiles(java.io.File,java.lang.String[],boolean)']
      // F2 和进度截图的文件名格式不同，统一按文件修改时间倒序排。
      let shots = []
      for (let file of list(directory, ['png', 'PNG'], false)) {
        shots.push({path: String(file), time: file.lastModified()})
      }
      shots.sort((a, b) => b.time - a.time)
      for (let shot of shots) files.push(shot.path)
      // 优先采用 Exposure 正式导出的照片，包括按世界分目录保存的 PNG。
      for (let path of [cache, 'exposures']) {
        if (!localFile(path).isDirectory()) continue
        for (let file of list(path, ['png'], true)) {
          let key = String(file.getParentFile().getName()) + '/' + file.getName()
          exposures.set(key, String(file))
        }
      }
    } catch (error) {
      console.warn('Sunset desk album: ' + error)
    }
    // 每次进入标题画面重新混排，最新截图留在首位，首个对页也有摄影作品。
    const pool = Array.from(exposures.values())
    for (let i = pool.length-1; i > 0; i--) {
      let j = Math.floor(Math.random()*(i+1)), tmp = pool[i]
      pool[i] = pool[j]
      pool[j] = tmp
    }
    if (!files.length) return pool
    for (let i = 0; i < pool.length; i++) {
      let last = i === 0 ? Math.min(5, files.length) : files.length
      files.splice(1 + Math.floor(Math.random()*last), 0, pool[i])
    }
    return files
  }

  // 保留原图，只对书中的小照片做居中裁切和缩放。
  function thumbnail(name) {
    const source = NativeImage['read(java.io.InputStream)'](FileUtils.openInputStream(name))
    const w = source.getWidth(), h = source.getHeight()
    const width = Math.min(160, Math.max(1, Math.round(w*90/h)))
    const small = new NativeImage(width, 90, false)
    try {
      let cw = Math.min(w, Math.round(h * 16 / 9))
      source.resizeSubRectTo(Math.floor((w-cw)/2), 0, cw, h, small)
      let print = new NativeImage(width+10, 104, false)
      print.fillRect(0, 0, width+10, 104, -1)
      small.copyRect(print, 0, 0, 5, 5, width, 90, false, false)
      return print
    } finally {
      small.close()
      source.close()
    }
  }

  return { photos, thumbnail, localFile, screenshotDirectory: directory, exposureCache: cache }
})()
