if (Platform.isClientEnvironment()) {
  // 客户端脚本重载后，用此引用释放上一版 shader。
  let AtomicReference = Java.loadClass('java.util.concurrent.atomic.AtomicReference')
  global.letstogetherTitleShader = new AtomicReference()

  // 客户端脚本重载时复用同一张背景纹理，退出世界时释放。
  global.letstogetherHudBackground = { id: -1, width: 0, height: 0 }
}
