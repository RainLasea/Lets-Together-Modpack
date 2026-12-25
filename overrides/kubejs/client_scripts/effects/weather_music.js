// @ts-check
NetworkEvents.dataReceived('letstogether:weather_music', () => {
  if (Client.level === null || Client.player === null) return

  // 只跳过曲间等待，选曲、播放和后续间隔仍由原版 MusicManager 处理。
  let music = Client.getMusicManager()
  if (music.getCurrentMusic() === null) music.setNextSongDelay(0)
})
