// Caverns & Chasms 的铜傀儡召唤依赖此标签。清空后由 Vanilla Backport 处理搭建召唤。
// https://github.com/team-abnormals/caverns-and-chasms/tree/1.21.1/src/main/java/com/teamabnormals/caverns_and_chasms/core/mixin/block
ServerEvents.tags('block', event => event.removeAll('caverns_and_chasms:copper_golem_summon_blocks'))
