// priority: 1

/** 动作注册和模型渲染共用同一组 ID。每组先排右手，再排左手。 */
let letstogetherFishEmotes = (() => {
  const show = ['letstogether:show_fish', 'letstogether:show_fish_left']
  const carry = ['letstogether:carry_fish', 'letstogether:carry_fish_left']
  return {
    ids: show.concat(carry),
    select: (carrying, left) => (carrying ? carry : show)[left ? 1 : 0],
    isCarry: id => carry.includes(id)
  }
})()
