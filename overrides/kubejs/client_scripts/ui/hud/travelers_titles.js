// (() => {
//   let options = {
//     biome: {
//       enabled: true,
//       fadeIn: 16, stay: 50, fadeOut: 14, // 单位：客户端 tick，20 tick = 1 秒。
//       scale: 1.65,
//       cooldown: 80,
//       recentCount: 5,
//       onlyAtSurface: true,
//       blacklist: ['minecraft:the_end', 'minecraft:river', 'minecraft:frozen_river'],
//       // 这些洞穴群系在地下也显示；可在此添加模组群系 ID。
//       undergroundBiomes: ['minecraft:lush_caves', 'minecraft:dripstone_caves', 'minecraft:deep_dark']
//     },
//     dimension: {
//       enabled: true,
//       fadeIn: 18, stay: 70, fadeOut: 22,
//       scale: 2.1,
//       blacklist: []
//     },
//     layout: {
//       anchorY: 0.30, // 整组标题中心相对屏幕高度的位置。
//       margin: 12,
//       gap: 5,
//       widthFraction: 0.8
//     },
//     animation: {
//       risePixels: 8,
//       exitPixels: 4,
//       startScale: 0.96,
//       enterCurve: [0.22, 1, 0.36, 1], // cubic-bezier：快速显现，缓慢停稳。
//       exitCurve: [0.64, 0, 0.78, 0], // cubic-bezier：从静止开始，逐渐加速离场。
//       staggerTicks: 3 // 维度标题先出现，群系标题稍后跟入。
//     },
//     flow: {
//       periodSeconds: 24, // 完整流动一周的时间。
//       outlineWidth: 1, // 字体像素；随标题缩放。
//       outlineColor: 0x101820
//     },
//     // 手写三色优先；未列出的 ID 才读取群系环境色。颜色依次循环，末色也需与首色协调。
//     // 用明亮中间调搭配浅色高光，保留群系主题，并让细小字形在深色描边内保持清晰。
//     palettes: {
//       // 维度：主世界用晨光，下界用熔岩与余烬，末地用紫晶与末地石。
//       'minecraft:overworld': [0x80d8b0, 0xffe8af, 0x8fcbea],
//       'minecraft:the_nether': [0xf47d67, 0xffd493, 0xffa45f],
//       'minecraft:the_end': [0xb99aef, 0xf0e5bd, 0xd9b4f2],

//       // 原版草原、森林与花海。
//       'minecraft:plains': [0x9cce79, 0xe6edb0, 0x7fd0ac],
//       'minecraft:sunflower_plains': [0xe8bd5b, 0xffedaa, 0xb8d67b],
//       'minecraft:meadow': [0x9bd6b0, 0xf2e5b9, 0xc3b4ea],
//       'minecraft:forest': [0x7fc58e, 0xd5e8a0, 0x89cdb4],
//       'minecraft:flower_forest': [0xefa4b8, 0xffe2bb, 0xb8a4e6],
//       'minecraft:birch_forest': [0xb2d58a, 0xf3ecc3, 0x8fd0b5],
//       'minecraft:old_growth_birch_forest': [0xa7cb80, 0xf2e4b0, 0xc8dca0],
//       'minecraft:dark_forest': [0x83bca5, 0xc9dca5, 0xa1b4d5],
//       'minecraft:cherry_grove': [0xefa0be, 0xffe4dc, 0xc8aff0],
//       'minecraft:taiga': [0x83bfae, 0xd5e4c3, 0x9fbfdc],
//       'minecraft:old_growth_pine_taiga': [0x8bbd94, 0xe1dcab, 0x8bc6b5],
//       'minecraft:old_growth_spruce_taiga': [0x80b7a1, 0xccddbb, 0x9abdd1],
//       'minecraft:jungle': [0x82ce8c, 0xd9eb9e, 0x6fd2b3],
//       'minecraft:sparse_jungle': [0xa1d28a, 0xe8e8ac, 0x87d4b6],
//       'minecraft:bamboo_jungle': [0x9ed37c, 0xeaf0ae, 0x78cba2],
//       'minecraft:swamp': [0xa4bf85, 0xe0dfac, 0x8cc4b1],
//       'minecraft:mangrove_swamp': [0x8cc599, 0xe8d8a6, 0x7bc6bc],
//       'minecraft:mushroom_fields': [0xd99cbe, 0xf4dfcd, 0xb5a1df],

//       // 沙地与台地：沙金、陶土、草木色，避免土色过暗。
//       'minecraft:desert': [0xe9bd73, 0xffedba, 0xf2d99b],
//       'minecraft:savanna': [0xc6c47d, 0xf8e2a2, 0xe4b67a],
//       'minecraft:savanna_plateau': [0xcebf79, 0xf5dfaa, 0xb6cb8a],
//       'minecraft:windswept_savanna': [0xd4ba83, 0xf4e4bd, 0xb4cba1],
//       'minecraft:badlands': [0xe79a78, 0xffdbab, 0xecbb88],
//       'minecraft:eroded_badlands': [0xea997c, 0xffe0b5, 0xd8ac92],
//       'minecraft:wooded_badlands': [0xdfa17d, 0xf6ddb0, 0xbaca8e],

//       // 山地与冰雪：蓝灰、冰青、雪白；白色高光略带环境色。
//       'minecraft:windswept_hills': [0x9dbbcb, 0xe3e8ce, 0xb2cca9],
//       'minecraft:windswept_gravelly_hills': [0xa6b8cd, 0xe4e3db, 0xb8cdd0],
//       'minecraft:windswept_forest': [0x92c3ac, 0xdce7c7, 0x9abfd6],
//       'minecraft:stony_peaks': [0xb7bfca, 0xf0e9d8, 0x9ac8d9],
//       'minecraft:jagged_peaks': [0x99bce0, 0xe9f2f7, 0xc1c6e8],
//       'minecraft:frozen_peaks': [0x92cbe8, 0xeaf8fc, 0xb4bfee],
//       'minecraft:snowy_slopes': [0xb1d6ea, 0xf2f4ed, 0xc3cbeb],
//       'minecraft:grove': [0x9ac9c4, 0xe8f1e8, 0xb0c9e5],
//       'minecraft:snowy_taiga': [0x9ac8bd, 0xe1f1e8, 0xa7c7e7],
//       'minecraft:snowy_plains': [0xb0d7ed, 0xf1f7f2, 0xc3ccec],
//       'minecraft:ice_spikes': [0x8ccde9, 0xe5f9fc, 0xa5b9ed],

//       // 海岸与水域：从暖海碧绿过渡到深海蓝紫。
//       'minecraft:beach': [0xe8ca91, 0xffedc6, 0x91d8cf],
//       'minecraft:snowy_beach': [0xb2d5df, 0xf0eee1, 0xa5c3e5],
//       'minecraft:stony_shore': [0xa7bfc9, 0xe3e5d8, 0x8ac7d2],
//       'minecraft:river': [0x7ec9cb, 0xd4eee1, 0x94bfe4],
//       'minecraft:frozen_river': [0x9acfe9, 0xe7f6fa, 0xb7c3e9],
//       'minecraft:warm_ocean': [0x6dd4bf, 0xd1f1d9, 0x7bcfe5],
//       'minecraft:lukewarm_ocean': [0x76cccb, 0xd0efea, 0x87bde5],
//       'minecraft:ocean': [0x7db9df, 0xcce7f1, 0x91cfd4],
//       'minecraft:cold_ocean': [0x89b9dc, 0xdaedf4, 0xa8bde5],
//       'minecraft:frozen_ocean': [0x99cce6, 0xe7f4f7, 0xb3c4e9],
//       'minecraft:deep_lukewarm_ocean': [0x77becd, 0xbce8e7, 0x8daee0],
//       'minecraft:deep_ocean': [0x7ba9d8, 0xc0dfec, 0xa3afe4],
//       'minecraft:deep_cold_ocean': [0x87aed6, 0xccdfef, 0xafb5e4],
//       'minecraft:deep_frozen_ocean': [0x94bfe0, 0xd9edf5, 0xb3bce9],

//       // 洞穴、下界与末地群系。
//       'minecraft:lush_caves': [0x9bd584, 0xe6efac, 0xefa5c5],
//       'minecraft:dripstone_caves': [0xcba888, 0xf3dfb9, 0xa6c6c8],
//       'minecraft:deep_dark': [0x6ec8cc, 0xc3e8de, 0x8ca8dd],
//       'minecraft:nether_wastes': [0xf28c76, 0xffd5a1, 0xf8ad64],
//       'minecraft:crimson_forest': [0xe887a2, 0xffc7ba, 0xf2a878],
//       'minecraft:warped_forest': [0x69d2c2, 0xc3eee1, 0x8cbbe5],
//       'minecraft:soul_sand_valley': [0x75cddb, 0xd4eee5, 0xc7bba1],
//       'minecraft:basalt_deltas': [0xabb6ca, 0xe5ddd2, 0xf4b28b],
//       'minecraft:end_highlands': [0xb9a0e4, 0xeee5bd, 0xd8b9ec],
//       'minecraft:end_midlands': [0xc3adde, 0xf0e7c5, 0xaaa4dc],
//       'minecraft:small_end_islands': [0xb4ade3, 0xece6cf, 0xd3b6e9],
//       'minecraft:end_barrens': [0xb9b0cd, 0xe8e0c1, 0xc7a6df],
//       'minecraft:the_void': [0x9faee0, 0xdedaf2, 0xbfa5db],

//       // Vanilla Backport。
//       'minecraft:pale_garden': [0xb3bdb0, 0xe7e5d9, 0xc5bacf],
//       'minecraft:dappled_forest': [0xe5af6e, 0xffe4ac, 0xd5c585],
//       'minecraft:sulfur_caves': [0xcbd275, 0xf3efb2, 0xa9cfb0],

//       // CliffTree：海岸、冰川与地下景观。
//       'clifftree:bog': [0xa9bd8e, 0xe1dfb7, 0x95c3b7],
//       'clifftree:caves': [0xadb8cd, 0xe1e1d8, 0x94c3cf],
//       'clifftree:cold_caves': [0x94bddb, 0xd9e9ef, 0xb0bce1],
//       'clifftree:cold_river': [0x90c4d9, 0xd5ecec, 0xafc7e4],
//       'clifftree:coniferous_badlands': [0xd8aa83, 0xf3dfb2, 0xa3c39b],
//       'clifftree:desert_cliff': [0xe4bb87, 0xffe6ba, 0xdac9a3],
//       'clifftree:diorite_shore': [0xb6ccd3, 0xf0ede1, 0x93cbd6],
//       'clifftree:dirt_caves': [0xc2ad91, 0xebdfbf, 0xb8c79d],
//       'clifftree:frozen_caves': [0x94cde6, 0xe3f4f5, 0xb2bde5],
//       'clifftree:glacier_cliff': [0x8dcce8, 0xe4f7fb, 0xb6c2eb],
//       'clifftree:glacier_valley': [0x9dd6df, 0xebf8ef, 0xa4c5e8],
//       'clifftree:granite_shore': [0xd5aaa0, 0xf3dfcd, 0xa1ced3],
//       'clifftree:gravelly_beach': [0xb6c2c8, 0xeae4d6, 0x9fcdd5],
//       'clifftree:inferno': [0xf39b76, 0xffd6a5, 0xd9b4b1],
//       'clifftree:kelp_forest': [0x88c5aa, 0xd6e6ae, 0x7fc9c6],
//       'clifftree:lukewarm_caves': [0x9bc6c1, 0xe0e8cd, 0xa4c0da],
//       'clifftree:mushroom_caves': [0xcf9fca, 0xf0d9da, 0xb6afe2],
//       'clifftree:oasis': [0x8ed0b2, 0xf5e5ad, 0x7fced7],
//       'clifftree:pale_grotto': [0xb8bca9, 0xe6e5d6, 0xbeb7cf],
//       'clifftree:shrubland': [0xbfcb8a, 0xf1e1b0, 0xd7b98e],
//       'clifftree:snowy_diorite_shore': [0xb7d4de, 0xf0f3ec, 0xb5c7e4],
//       'clifftree:snowy_old_growth_taiga': [0x9ac5b8, 0xe2ece0, 0xacc8df],
//       'clifftree:sparse_forest': [0x9bc890, 0xe3e8b6, 0x9ccdb9],
//       'clifftree:stone_ocean': [0x94b9ce, 0xdce6e5, 0xadc4dc],
//       'clifftree:tropical_beach': [0xe8cf94, 0xffedbf, 0x7ed6c6],
//       'clifftree:tropical_river': [0x72cdb8, 0xd5ebba, 0x8fcfdf],
//       'clifftree:tundra': [0xb4c2a8, 0xe9e6cc, 0xa6c7d8],
//       'clifftree:warm_caves': [0xd0b28e, 0xf0dfb9, 0xb9c5a0],
//       'clifftree:warm_river': [0x87c7c5, 0xe8e3b9, 0x9ac8dd],

//       // No Man's Land：秋林、湿地、薰衣草与古老森林。
//       'nomansland:alchemist_ruins': [0xb4a4d7, 0xe4dfbd, 0x93cabb],
//       'nomansland:autumnal_forest': [0xe8a475, 0xffdfaa, 0xd9bd7f],
//       'nomansland:bayou': [0x92c298, 0xdfe3ad, 0x8ac6b8],
//       'nomansland:blackwater_river': [0x9ebfa8, 0xdce0bc, 0x91bacb],
//       'nomansland:bog': [0xb1bd87, 0xe9dfb1, 0x9bc3ae],
//       'nomansland:boreal_forest': [0xb9c284, 0xefdfa9, 0x94c4ad],
//       'nomansland:cave_depths': [0x9eafc5, 0xd6dfdb, 0xb4a7d4],
//       'nomansland:caves': [0xb7b7ba, 0xe7dfc7, 0x9ebfc5],
//       'nomansland:dark_swamp': [0x96baa8, 0xd6d9b3, 0xa5b1d1],
//       'nomansland:dark_taiga': [0x8fbdaa, 0xd8e1c2, 0xa7b8da],
//       'nomansland:desert_river': [0x80cbce, 0xf5e2b1, 0xa5d8cd],
//       'nomansland:dream': [0xb6a4e6, 0xf1ddec, 0x9bd6dd],
//       'nomansland:frozen_shore': [0x9bcbdc, 0xe8efe7, 0xb5c5e5],
//       'nomansland:frozen_woods': [0xb7c5e1, 0xf0eff5, 0xa7d5d5],
//       'nomansland:lavender_field': [0xb69ae3, 0xeee0f5, 0xd8b1e5],
//       'nomansland:lush_river': [0x7fceaf, 0xddeab4, 0x89cdda],
//       'nomansland:maple_forest': [0xe8a07e, 0xffddb0, 0xd5b57f],
//       'nomansland:maple_grove': [0xe2ab95, 0xf6e4d4, 0xb4cddd],
//       'nomansland:mud_beach': [0xc0b295, 0xe9ddbb, 0x9bc4b9],
//       'nomansland:old_growth_forest': [0x94bf89, 0xdfe0a9, 0x8dc4ad],
//       'nomansland:old_growth_forest_clearing': [0xb0d095, 0xf0e6b5, 0xa0d0b4],
//       'nomansland:old_growth_forest_edge': [0xa1c88e, 0xe8e2ae, 0x94c9ad],
//       'nomansland:prairie': [0xd8c17d, 0xffe8b1, 0xbccd91],
//       'nomansland:tropical_beach': [0xe9ca90, 0xffebbf, 0x80d5c6],

//       // Windswept 与 Quark。
//       'windswept:chestnut_forest': [0xc6b584, 0xf2dfaf, 0xa5ca96],
//       'windswept:flowering_savanna': [0xe7b28f, 0xffe6b6, 0xc4d491],
//       'windswept:lavender_fields': [0xb29ce4, 0xebddf5, 0xd7b2e8],
//       'windswept:lavender_hills': [0xaaa2df, 0xe7e0f3, 0xcdb7e9],
//       'windswept:pine_barrens': [0xa0c097, 0xe4ddae, 0x95c6b5],
//       'windswept:snowy_chestnut_forest': [0xc5c7af, 0xf0eddb, 0xabcbd9],
//       'windswept:snowy_pine_barrens': [0x9fc9bb, 0xe3efe2, 0xafc8e1],
//       'windswept:tundra': [0xc2c59f, 0xeee6c9, 0xacc9d8],
//       'quark:glimmering_weald': [0x80d3cd, 0xdbeee0, 0xb5a8e8],

//       // Jaden's Nether Expansion：灵魂冰川、石英、焦土与菌林。
//       'netherexp:black_ice_glaciers': [0x83bfe0, 0xd3ebf1, 0xa4b2df],
//       'netherexp:exhaust_mire': [0xb6bd9c, 0xece1ba, 0xe0b494],
//       'netherexp:quartz_chasm': [0xe5b8ad, 0xffeee0, 0xe4c9d7],
//       'netherexp:plume_bowels': [0xe8ab81, 0xffdca6, 0xd1b3a4],
//       'netherexp:grieving_grove': [0x8ec9d4, 0xd8e9df, 0xb1b1de],
//       'netherexp:sorrowsquash_pasture': [0xe7b278, 0xffdfa5, 0xb8cb9a],
//       'netherexp:tar_quags': [0xc1a8a0, 0xead6b7, 0xdca17e],
//       'netherexp:boomfungal_jungle': [0xde91bc, 0xfad3ce, 0xbea2e2],

//       // The Beyond：异界用珠光、紫晶与青色，避免直接采用暗雾颜色。
//       'the_beyond:attracta_expanse': [0xb995e3, 0xefd3f1, 0xdba8d9],
//       'the_beyond:chestral_hollows': [0xc3a3c1, 0xecd9c5, 0xb7aedb],
//       'the_beyond:fumarole_uplands': [0x97b4d7, 0xd4dee9, 0xc2afe0],
//       'the_beyond:lustrous_echoes': [0xd0b0e9, 0xf7e6f3, 0xb3d6ec],
//       'the_beyond:peer_lands': [0x94c7bd, 0xdce7ca, 0xb2b7df],
//       'the_beyond:the_paths': [0x7ad4ce, 0xd5f0e4, 0xb6b6ec],
//       'the_beyond:true_void': [0xa0abe0, 0xe1dcf1, 0xc8a8e2]
//     },
//     // 使用原版经验球音效；设为 false 关闭。
//     sound: true,
//     volume: 0.25,
//     pitch: 0.7
//   }

//   let Language = Java.loadClass('net.minecraft.locale.Language')
//   let SoundEvents = Java.loadClass('net.minecraft.sounds.SoundEvents')
//   let RenderSystem = Java.loadClass('com.mojang.blaze3d.systems.RenderSystem')
//   let FieldUtils = Java.loadClass('org.apache.commons.lang3.reflect.FieldUtils')
//   let ShaderInstance = Java.loadClass('net.minecraft.client.renderer.ShaderInstance')
//   let DefaultVertexFormat = Java.loadClass('com.mojang.blaze3d.vertex.DefaultVertexFormat')
//   let VertexMode = Java.loadClass('com.mojang.blaze3d.vertex.VertexFormat$Mode')
//   let Tesselator = Java.loadClass('com.mojang.blaze3d.vertex.Tesselator')
//   let BufferUploader = Java.loadClass('com.mojang.blaze3d.vertex.BufferUploader')
//   let DisplayMode = Java.loadClass('net.minecraft.client.gui.Font$DisplayMode')
//   let ClientTickPost = Java.loadClass('net.neoforged.neoforge.client.event.ClientTickEvent$Post')
//   let RenderGuiPost = Java.loadClass('net.neoforged.neoforge.client.event.RenderGuiEvent$Post')
//   let fontId = ID.mc('minecraft:default')
//   let shaderId = ID.mc('letstogether:travelers_titles/flow')
//   let titleStyle = Text.empty().getStyle().withFont(fontId)
//   let shaderCache = global.letstogetherTitleShader

//   let lastDimension = null
//   let recentBiomes = []
//   let cooldown = 0
//   let flowTicks = 0
//   let pairedTitles = false
//   let gpu = null
//   let fontSet = null
//   let biomeTitle = { text: null, remaining: 0, palette: null, glyphs: null }
//   let dimensionTitle = { text: null, remaining: 0, palette: null, glyphs: null }

//   function rgb(color) {
//     return [(color >> 16 & 255) / 255, (color >> 8 & 255) / 255, (color & 255) / 255]
//   }

//   function mix(a, b, amount) {
//     return a.map((channel, i) => channel + (b[i] - channel) * amount)
//   }

//   function biomePalette(level, pos, id) {
//     if (options.palettes[id]) return options.palettes[id].map(rgb)
//     let biome = level.getBiome(pos).value()
//     let grass = rgb(biome.getGrassColor(pos.getX(), pos.getZ()))
//     let leaves = rgb(biome.getFoliageColor())
//     let water = rgb(biome.getWaterColor())
//     let sky = rgb(biome.getSkyColor())
//     let fog = rgb(biome.getFogColor())
//     let white = [1, 1, 1]
//     if (!level.dimensionType().hasSkyLight()) {
//       return [mix(fog, white, 0.18), mix(mix(fog, sky, 0.2), white, 0.42), mix(mix(fog, water, 0.25), white, 0.22)]
//     }
//     return [mix(mix(grass, leaves, 0.35), white, 0.15), mix(mix(leaves, sky, 0.3), white, 0.4), mix(mix(water, fog, 0.3), white, 0.2)]
//   }

//   function showTitle(state, style, text, palette) {
//     state.text = text.setStyle(titleStyle)
//     state.palette = palette
//     state.glyphs = null
//     let delay = 0
//     if (state === biomeTitle && dimensionTitle.remaining > 0) {
//       pairedTitles = true
//       delay = options.animation.staggerTicks
//     }
//     state.remaining = style.fadeIn + style.stay + style.fadeOut + delay
//   }

//   NativeEvents.onEvent(ClientTickPost, () => {
//     let client = Client
//     let player = client.player
//     let level = client.level
//     if (player === null || level === null) {
//       lastDimension = null
//       recentBiomes = []
//       cooldown = 0
//       pairedTitles = false
//       biomeTitle.text = null
//       biomeTitle.remaining = 0
//       dimensionTitle.text = null
//       dimensionTitle.remaining = 0
//       return
//     }
//     if (client.isPaused() || client.screen !== null || client.getOverlay() !== null) return
//     if (!player.isAlive() || !level.hasChunkAt(player.blockPosition())) return

//     flowTicks++
//     if (biomeTitle.remaining > 0) biomeTitle.remaining--
//     if (dimensionTitle.remaining > 0) dimensionTitle.remaining--
//     if (dimensionTitle.remaining <= 0 && biomeTitle.remaining <= 0) pairedTitles = false
//     if (cooldown > 0) cooldown--

//     // KubeJS 将 getDimension 映射为 dimension 属性，覆盖原版同名方法。
//     let dimension = String(level.dimension)
//     if (dimension !== lastDimension) {
//       lastDimension = dimension
//       pairedTitles = false
//       recentBiomes = []
//       cooldown = 0
//       biomeTitle.text = null
//       biomeTitle.remaining = 0
//       dimensionTitle.remaining = 0
//       if (options.dimension.enabled && options.dimension.blacklist.indexOf(dimension) < 0) {
//         let key = 'letstogether.travelers_titles.dimension.' + dimension.replace(':', '.').replace(/\//g, '.')
//         let pos = player.blockPosition()
//         let text = Text.translatableWithFallback(key, dimension)
//         showTitle(dimensionTitle, options.dimension, text, biomePalette(level, pos, dimension))
//         if (options.sound) player.playSound(SoundEvents.EXPERIENCE_ORB_PICKUP, options.volume, options.pitch)
//       }
//     }

//     if (!options.biome.enabled || cooldown > 0) return
//     let pos = player.blockPosition()
//     let biome = String(level.getBiome(pos).unwrapKey().get().location())
//     if (options.biome.blacklist.indexOf(biome) >= 0 || recentBiomes.indexOf(biome) >= 0) return
//     if (options.biome.onlyAtSurface && level.dimensionType().hasSkyLight() && !level.canSeeSky(pos)
//       && options.biome.undergroundBiomes.indexOf(biome) < 0) return

//     let suffix = biome.replace(':', '.').replace(/\//g, '.')
//     let key = 'letstogether.travelers_titles.biome.' + suffix
//     let normalKey = 'biome.' + suffix
//     let language = Language.getInstance()
//     if (!language.has(key)) key = normalKey
//     if (!language.has(key)) return
//     let text = Text.translate(key)
//     if (biomeTitle.text !== null && String(biomeTitle.text.getString()) === String(text.getString())) return

//     showTitle(biomeTitle, options.biome, text, biomePalette(level, pos, biome))
//     cooldown = options.biome.cooldown
//     if (options.biome.recentCount > 0) {
//       recentBiomes.push(biome)
//       if (recentBiomes.length > options.biome.recentCount) recentBiomes.shift()
//     }
//     if (options.sound && dimensionTitle.remaining <= 0) {
//       player.playSound(SoundEvents.EXPERIENCE_ORB_PICKUP, options.volume, options.pitch)
//     }
//   })

//   function cubicBezier(progress, curve) {
//     if (progress <= 0 || progress >= 1) return progress
//     // 时间对应曲线的 x 轴，先求参数 t，再读取 y 轴的动画进度。
//     let lower = 0
//     let upper = 1
//     for (let i = 0; i < 14; i++) {
//       let t = (lower + upper) / 2
//       let rest = 1 - t
//       let x = 3 * rest * rest * t * curve[0] + 3 * rest * t * t * curve[2] + t * t * t
//       if (x < progress) lower = t
//       else upper = t
//     }
//     let t = (lower + upper) / 2
//     let rest = 1 - t
//     return 3 * rest * rest * t * curve[1] + 3 * rest * t * t * curve[3] + t * t * t
//   }

//   function drawTitle(graphics, client, partialTick, state, style, placement) {
//     if (state.text === null || state.remaining <= 0) return
//     let remaining = state.remaining - partialTick
//     let total = style.fadeIn + style.stay + style.fadeOut
//     let age = total - remaining
//     if (age < 0) return
//     let entering = Math.max(0, Math.min(1, age / style.fadeIn))
//     let leaving = Math.max(0, Math.min(1, (style.fadeOut - remaining) / style.fadeOut))
//     // 透明度、位移与缩放共用贝塞尔曲线，整段过场同步加减速。
//     let fadeIn = cubicBezier(entering, options.animation.enterCurve)
//     let fadeOut = cubicBezier(leaving, options.animation.exitCurve)
//     let alpha = Math.floor(fadeIn * (1 - fadeOut) * 255)
//     if (alpha <= 8) return
//     let animatedScale = (options.animation.startScale + (1 - options.animation.startScale) * fadeIn) * (1 - 0.02 * fadeOut)
//     let drift = (options.animation.risePixels * (1 - fadeIn) - options.animation.exitPixels * fadeOut) * placement.motionFit

//     let font = client.font
//     let width = placement.width
//     if (gpu === null) {
//       // F3+T 后在渲染线程释放上次的资源，再载入新 shader。
//       let previous = shaderCache.get()
//       if (previous !== null) previous.close()
//       let shader = new ShaderInstance(client.getResourceManager(), shaderId, DefaultVertexFormat.POSITION_COLOR_TEX_LIGHTMAP)
//       gpu = {
//         shader: shader,
//         origin: shader.getUniform('TitleOrigin'), size: shader.getUniform('TitleSize'),
//         phase: shader.getUniform('FlowPhase'),
//         palette: [shader.getUniform('Palette0'), shader.getUniform('Palette1'), shader.getUniform('Palette2')]
//       }
//       shaderCache.set(shader)
//       fontSet = FieldUtils.readDeclaredField(font, 'fonts', true).apply(fontId)
//     }
//     if (state.glyphs === null) {
//       let text = String(state.text.getString())
//       state.glyphs = []
//       let cursor = -Math.floor(width / 2)
//       for (let i = 0; i < text.length; i++) {
//         let point = text.charCodeAt(i)
//         if (point >= 0xd800 && point <= 0xdbff && i + 1 < text.length) {
//           point = 0x10000 + ((point - 0xd800) << 10) + text.charCodeAt(++i) - 0xdc00
//         }
//         state.glyphs.push({ glyph: fontSet.getGlyph(point), x: cursor })
//         cursor += fontSet.getGlyphInfo(point, false).getAdvance()
//       }
//     }
//     let scale = placement.scale * animatedScale
//     let baseline = placement.y + drift + (placement.scale - scale) * 6
//     let pose = graphics.pose()
//     pose.pushPose()
//     pose.translate(placement.x, baseline, 0)
//     pose.scale(scale, scale, 1)
//     // 八个方向外扩字形，随后在原位绘制流动填充。
//     let outlineColor = (alpha << 24) | options.flow.outlineColor
//     for (let y = -1; y <= 1; y++) {
//       for (let x = -1; x <= 1; x++) {
//         if (x === 0 && y === 0) continue
//         graphics['drawString(net.minecraft.client.gui.Font,net.minecraft.util.FormattedCharSequence,float,float,int,boolean)'](
//           font, state.text.getVisualOrderText(), -Math.floor(width / 2) + x * options.flow.outlineWidth,
//           y * options.flow.outlineWidth, outlineColor, false)
//       }
//     }
//     graphics.flush()

//     let originX = placement.x - Math.floor(width / 2) * scale
//     let originY = baseline
//     gpu.origin['set(float,float)'](originX, originY)
//     gpu.size['set(float,float)'](Math.max(1, width * scale), 12 * scale)
//     gpu.phase['set(float)'](((flowTicks + partialTick) / (20 * options.flow.periodSeconds)) % 1)
//     for (let i = 0; i < 3; i++) {
//       let color = state.palette[i]
//       gpu.palette[i]['set(float,float,float)'](color[0], color[1], color[2])
//     }
//     let previousShader = RenderSystem.getShader()
//     let matrix = pose.last().pose()
//     for (let i = 0; i < state.glyphs.length; i++) {
//       let entry = state.glyphs[i]
//       let type = entry.glyph.renderType(DisplayMode.NORMAL)
//       // 原 RenderType 绑定字形所在的字体图集，然后仅替换填充 shader。
//       type.setupRenderState()
//       RenderSystem.setShader(() => gpu.shader)
//       let buffer = Tesselator.getInstance().begin(VertexMode.QUADS, DefaultVertexFormat.POSITION_COLOR_TEX_LIGHTMAP)
//       entry.glyph.render(false, entry.x, 0, matrix, buffer, 1, 1, 1, alpha / 255, 15728880)
//       let mesh = buffer.build()
//       if (mesh !== null) BufferUploader.drawWithShader(mesh)
//       type.clearRenderState()
//     }
//     RenderSystem.setShader(() => previousShader)
//     pose.popPose()
//   }

//   NativeEvents.onEvent(RenderGuiPost, event => {
//     let client = Client
//     if (client.player === null || client.level === null || client.options.hideGui) return
//     if (client.screen !== null || client.getOverlay() !== null || client.getDebugOverlay().showDebugScreen()) return
//     let partialTick = client.isPaused() ? 0 : event.getPartialTick().getGameTimeDeltaPartialTick(false)
//     let graphics = event.getGuiGraphics()
//     let rows = []
//     if (dimensionTitle.remaining <= 0 && biomeTitle.remaining <= 0) return
//     // 双标题结束前保留两行位置，避免其中一行淡出后另一行突然跳动。
//     if (dimensionTitle.text !== null && (dimensionTitle.remaining > 0 || pairedTitles)) rows.push({ state: dimensionTitle, style: options.dimension })
//     if (biomeTitle.text !== null && (biomeTitle.remaining > 0 || pairedTitles)) rows.push({ state: biomeTitle, style: options.biome })
//     if (rows.length === 0) return

//     let screenWidth = graphics.guiWidth()
//     let screenHeight = graphics.guiHeight()
//     let margin = options.layout.margin
//     let availableWidth = Math.max(1, Math.min(screenWidth * options.layout.widthFraction, screenWidth - margin * 2))
//     let lineHeight = (16 + options.flow.outlineWidth * 2) * 1.02
//     let height = options.layout.gap * (rows.length - 1) + options.animation.risePixels + options.animation.exitPixels
//     for (let i = 0; i < rows.length; i++) {
//       let row = rows[i]
//       row.width = client.font.width(row.state.text)
//       row.scale = Math.min(row.style.scale, availableWidth / Math.max(1, (row.width + options.flow.outlineWidth * 2) * 1.02))
//       height += lineHeight * row.scale
//     }
//     // 以整组标题计算屏幕边界，GUI 缩放较大时同步缩小两行。
//     let fit = Math.min(1, Math.max(1, screenHeight - margin * 2) / height)
//     height *= fit
//     let top = Math.max(margin, Math.min(screenHeight - margin - height, screenHeight * options.layout.anchorY - height / 2))
//     top += options.animation.exitPixels * fit
//     for (let i = 0; i < rows.length; i++) {
//       let row = rows[i]
//       row.scale *= fit
//       row.x = screenWidth / 2
//       row.motionFit = fit
//       // 为字体上沿及外扩描边预留空间。
//       row.y = top + (3 + options.flow.outlineWidth) * row.scale
//       drawTitle(graphics, client, partialTick, row.state, row.style, row)
//       top += lineHeight * row.scale + options.layout.gap * fit
//     }
//   })
// })()
