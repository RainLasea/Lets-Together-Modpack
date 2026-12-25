// priority: 50
// 每格一份，顺序无关。字符串写物品或 #标签，数组表示任选其一。
// need 中每项必须用不同的格子满足。相同食材可重复，extra 放宽配菜，ban 排除整锅。
// ratio 是 [选择器, 最低百分比, 最高百分比]，分母为所有非空格。limit 用份数。
// 同时命中时先看 priority，再看必需格数，最后按登记顺序。最低配料同步到配方书。
let letstogetherPotRules = letstogetherDefinePotRules(dish => {
  let fish = '#letstogether:cooking/fish'
  let sugar = '#letstogether:cooking/sugar'
  let mushroom = '#letstogether:cooking/mushroom'
  let veg = '#letstogether:cooking/vegetable'
  let potato = '#letstogether:cooking/potato'
  let meat = '#letstogether:cooking/meat'
  let rice = '#c:crops/rice'
  let onion = '#c:crops/onion'
  let tomato = '#c:crops/tomato'
  let carrot = '#c:crops/carrot'
  let beet = '#c:crops/beetroot'
  let cabbage = '#c:crops/cabbage'
  let greens = '#c:foods/leafy_green'
  let egg = '#c:eggs'
  let milk = '#c:drinks/milk'
  let berry = '#c:foods/berry'
  let pasta = '#c:foods/pasta'
  let dough = '#c:foods/dough'
  let beef = '#c:foods/raw_beef'
  let pork = '#c:foods/raw_pork'
  let chicken = '#c:foods/raw_chicken'
  let mutton = '#c:foods/raw_mutton'
  let sauce = 'farmersdelight:tomato_sauce'
  let pumpkin = 'farmersdelight:pumpkin_slice'
  let kelp = 'minecraft:dried_kelp'
  let sides = [veg, mushroom, kelp]
  let savory = [veg, mushroom, kelp, egg, meat, fish, sauce]
  let fruits = [berry, 'minecraft:apple', 'minecraft:glow_berries']
  let fd = 'farmersdelight:cooking/'

  // 汤和炖菜。宽泛的蔬菜汤、卷心菜卷等让位于更具体的菜。
  dish(fd + 'beef_stew', [beef, potato, veg], { extra: sides, ratio: [[beef, 16, 67]] })
  dish(fd + 'chicken_soup', [chicken, greens, veg], { extra: sides.concat([egg]), ratio: [[chicken, 16, 67]] })
  dish(fd + 'rabbit_stew', ['minecraft:rabbit', potato, mushroom], { extra: sides })
  dish(fd + 'baked_cod_stew', ['#c:foods/raw_cod', potato, egg], { extra: sides.concat([fish, milk]), priority: 4 })
  dish(fd + 'fish_stew', [fish, [sauce, tomato], [onion, greens]], { extra: savory, ratio: [[fish, 16, 67]] })
  dish(fd + 'pumpkin_soup', [pumpkin, milk, [greens, pork]], { extra: savory })
  dish(fd + 'onion_soup', [onion, onion, ['#c:foods/bread', milk]], { extra: sides.concat([milk, '#c:foods/bread']), ratio: [[onion, 33, 85]] })
  dish(fd + 'bone_broth', ['#c:bones', [mushroom, 'minecraft:glow_berries', 'minecraft:hanging_roots', 'minecraft:glow_lichen']], { extra: savory })
  dish(fd + 'beetroot_soup', [beet, beet, beet], { extra: sides, ratio: [[beet, 50, 100]], priority: 2 })
  dish(fd + 'mushroom_stew', [mushroom, mushroom], { extra: sides, ratio: [[mushroom, 50, 100]], priority: -2 })
  dish(fd + 'vegetable_soup', [veg, veg, veg, veg], { extra: sides, ban: [meat, fish], priority: -10 })

  // 米饭、面食和主菜
  dish(fd + 'cooked_rice', [rice], { priority: -20 })
  dish(fd + 'fried_rice', [rice, egg, veg], { extra: savory, priority: 2 })
  dish(fd + 'mushroom_rice', [rice, mushroom, mushroom], { extra: sides, ratio: [[mushroom, 33, 84]] })
  dish(fd + 'cabbage_rolls', [cabbage, [meat, fish, veg, mushroom]], { extra: savory, priority: -5 })
  dish(fd + 'dumplings', [dough, cabbage, [meat, fish, mushroom]], { extra: savory, priority: 6 })
  dish(fd + 'noodle_soup', [pasta, kelp, [egg, pork]], { extra: savory, priority: 4 })
  dish(fd + 'pasta_with_meatballs', [pasta, beef, [sauce, tomato]], { extra: savory, priority: 3 })
  dish(fd + 'pasta_with_mutton_chop', [pasta, mutton, [sauce, tomato]], { extra: savory, priority: 3 })
  dish(fd + 'squid_ink_pasta', [pasta, fish, 'minecraft:ink_sac'], { extra: savory, priority: 8 })
  dish(fd + 'vegetable_noodles', [pasta, veg, [veg, mushroom]], { extra: sides, ban: [meat, fish] })
  dish(fd + 'ratatouille', [tomato, onion, beet, veg], { extra: sides, priority: 1 })
  dish(fd + 'stuffed_pumpkin_block', [rice, mushroom, potato, berry, veg], { extra: savory, priority: 9 })
  dish(fd + 'tomato_sauce', [tomato, tomato], { extra: [onion], ratio: [[tomato, 66, 100]], priority: -3 })
  dish(fd + 'dog_food', ['minecraft:rotten_flesh', 'minecraft:bone_meal', meat, rice], { extra: savory, priority: 10 })

  // 饮料和甜点
  dish(fd + 'apple_cider', ['minecraft:apple', 'minecraft:apple', sugar], { extra: fruits, ratio: [[sugar, 16, 34]] })
  dish(fd + 'glow_berry_custard', ['minecraft:glow_berries', milk, egg, sugar], { extra: fruits, priority: 4 })
  dish(fd + 'hot_cocoa', [milk, sugar, 'minecraft:cocoa_beans', 'minecraft:cocoa_beans'], { extra: [berry], limit: [[sugar, 1, 2]] })

  if (Platform.isLoaded('nomansland')) {
    let n = 'nomansland:food/'
    let pesto = 'nomansland:pesto_bottle'
    let pear = 'nomansland:pear'
    let horse = 'nomansland:raw_horse'
    dish(n + 'pear_juice', [pear, pear, sugar], { extra: fruits, ratio: [[sugar, 16, 34]] })
    dish(n + 'mashed_potatoes_with_mushroom_cooking', [potato, potato, mushroom, mushroom], { extra: sides.concat([milk]), priority: 5 })
    dish(n + 'pasta_with_pesto', [pesto, pasta, mushroom], { extra: savory, priority: 7 })
    dish(n + 'salmon_and_pesto_gnocchi', [pesto, potato, dough, '#c:foods/raw_salmon'], { extra: savory, priority: 8 })
    dish(n + 'stallion_strips', [pesto, horse, horse, veg], { extra: sides, priority: 8 })
    dish(n + 'witch_stew', ['nomansland:billhook_bass', 'nomansland:frog_leg', 'nomansland:duckweed', mushroom], { extra: savory, priority: 10 })

    // 非食物保留材料成本，允许整组备料和额外树脂。
    let resin = 'nomansland:resin'
    let industrial = 'nomansland:integration/farmersdelight/'
    dish(industrial + 'resin_oil_bottle', [resin, resin, 'minecraft:honeycomb'], { limit: [['minecraft:honeycomb', 1, 1]] })
    dish(industrial + 'slimeball_from_resin', [resin, 'minecraft:kelp', 'minecraft:kelp', 'minecraft:charcoal', 'minecraft:charcoal', 'minecraft:charcoal'])
  }
})
