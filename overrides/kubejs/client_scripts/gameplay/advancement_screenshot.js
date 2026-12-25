(() => {
  const FramePost = Java.loadClass('net.neoforged.neoforge.client.event.RenderFrameEvent$Post')
  const Screenshot = Java.loadClass('net.minecraft.client.Screenshot')
  const FileUtils = Java.loadClass('org.apache.commons.io.FileUtils')
  const directory = letstogetherAlbum.screenshotDirectory
  let due = 0

  // 给进度弹窗一秒入场时间，同时完成的进度共用一张照片。
  NetworkEvents.dataReceived('letstogether:advancement_screenshot', () => {
    if (!due) due = Date.now() + 1000
  })
  ClientEvents.loggedOut(() => { due = 0 })

  NativeEvents.onEvent(FramePost, () => {
    if (!due || Date.now() < due || !Client.level || !Client.player || Client.getOverlay()) return
    due = 0
    const path = directory + '/advancement_' + Date.now() + '.png'
    const image = Screenshot.takeScreenshot(Client.getMainRenderTarget())
    Utils.runAsync(() => {
      try {
        FileUtils.forceMkdir(directory)
        image['writeToFile(java.io.File)'](path)
      } catch (error) {
        console.warn('Advancement screenshot ' + path + ': ' + error)
      } finally {
        image.close()
      }
    })
  })
})()
