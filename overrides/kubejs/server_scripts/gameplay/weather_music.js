// @ts-check
(() => {
  if (!Platform.isLoaded('companioncore')) return

  // 本地 ProbeJS 还没有收录 CompanionCore 的新事件。
  /** @typedef {import('@package/net/neoforged/bus/api').$Event & {
   *   getLevel(): import('@package/net/minecraft/server/level').$ServerLevel,
   *   getPreviousWeather(): { name(): 'CLEAR' | 'RAIN' | 'THUNDER' }
   * }} WeatherEvent */
  /** @type {new (...args: any[]) => WeatherEvent} */
  let WeatherChanged = Java.tryLoadClass(/** @type {any} */ ('dev.companion.core.weather.ServerWeatherChangedEvent'))
  if (WeatherChanged === null) return

  NativeEvents.onEvent(WeatherChanged, event => {
    // 一轮降雨只在晴天转雨或直接转雷暴时触发，期间雷雨互转和放晴都跳过。
    if (event.getPreviousWeather().name() !== 'CLEAR') return
    event.getLevel().players.sendData('letstogether:weather_music', {})
  })
})()
