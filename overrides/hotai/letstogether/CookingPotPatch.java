import java.nio.file.*;
import java.util.*;
import java.util.jar.JarFile;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.crafting.RecipeHolder;
import net.neoforged.neoforge.items.ItemStackHandler;
import net.neoforged.neoforge.items.wrapper.RecipeWrapper;
import org.badiff.MemoryDiffs;
import org.badiff.imp.MemoryDiff;
import org.badiff.io.DefaultSerialization;
import org.objectweb.asm.*;
import org.objectweb.asm.commons.*;
import org.objectweb.asm.tree.*;
import org.objectweb.asm.tree.analysis.*;
import vectorwing.farmersdelight.common.crafting.CookingPotRecipe;

// 在实例根目录运行 BuildPot.ps1。Hotai 2.0 先用 ASM 重写输入，再应用差分。
// 只移植 lt 开头的成员和 getMatchingRecipe，原锅保留加热、装碗、扣料、经验和品质钩子。
public class CookingPotPatch implements Opcodes {
    static final String POT = "vectorwing/farmersdelight/common/block/entity/CookingPotBlockEntity";

    abstract static class Template {
        private ItemStackHandler inventory;
        private int cookTime;
        protected abstract boolean canCook(CookingPotRecipe recipe);

        private RecipeHolder<CookingPotRecipe> ltBatch;
        private ItemStack[] ltIngredients;

        // 服务器按钮请求。一锅对应一次授权，整个过程都不预扣物品。
        public int ltBegin(RecipeHolder<CookingPotRecipe> recipe) {
            ltCheckInputs();
            if (ltBatch != null) return 1;
            if (!canCook(recipe.value())) return 2;
            cookTime = 0;
            ltBatch = recipe;
            ltIngredients = new ItemStack[6];
            for (int i = 0; i < 6; i++)
                ltIngredients[i] = inventory.getStackInSlot(i).copyWithCount(1);
            return 0;
        }

        // 允许同种同品质补货。换料、清空或新增一格都取消本锅。
        private void ltCheckInputs() {
            if (ltBatch == null) return;
            for (int i = 0; i < 6; i++) {
                if (!ItemStack.isSameItemSameComponents(ltIngredients[i], inventory.getStackInSlot(i))) {
                    ltClear();
                    return;
                }
            }
        }

        private void ltClear() {
            cookTime = 0;
            ltIngredients = null;
            ltBatch = null;
        }

        private Optional<RecipeHolder<CookingPotRecipe>> getMatchingRecipe(RecipeWrapper inputs) {
            return Optional.ofNullable(ltBatch);
        }
    }

    static byte[] write(ClassNode node) {
        ClassWriter writer = new ClassWriter(0);
        node.accept(writer);
        return writer.toByteArray();
    }

    static MethodNode method(ClassNode node, String name) {
        return node.methods.stream().filter(m -> m.name.equals(name)).findFirst().orElseThrow();
    }

    static void hook(MethodNode target, AbstractInsnNode before, int slot, String name) {
        InsnList call = new InsnList();
        call.add(new VarInsnNode(ALOAD, slot));
        call.add(new MethodInsnNode(INVOKEVIRTUAL, POT, name, "()V", false));
        target.instructions.insertBefore(before, call);
        target.maxStack++;
    }

    // agstack 和 dcstack 都以外层数量 1 表示整组，并在 consume 中更新顶层。
    // 直接 shrink 会丢掉其余组。仅替换食材和容器的扣除，保留锅内成品原有的分装逻辑。
    static void consumeFrom(MethodNode method, int local, int expected) {
        int replaced = 0;
        for (AbstractInsnNode node : method.instructions) {
            if (node instanceof MethodInsnNode call && call.owner.equals("net/minecraft/world/item/ItemStack")
                    && call.name.equals("shrink") && call.desc.equals("(I)V")
                    && call.getPrevious().getPrevious() instanceof VarInsnNode load
                    && load.getOpcode() == ALOAD && load.var == local) {
                method.instructions.insertBefore(call, new InsnNode(ACONST_NULL));
                call.name = "consume";
                call.desc = "(ILnet/minecraft/world/entity/LivingEntity;)V";
                replaced++;
            }
        }
        if (replaced != expected) throw new IllegalStateException(method.name + ": " + replaced);
        method.maxStack++;
    }

    public static void main(String[] args) throws Exception {
        ClassNode pot = new ClassNode();
        try (JarFile jar = new JarFile(args[0])) {
            new ClassReader(jar.getInputStream(jar.getJarEntry(POT + ".class"))).accept(pot, 0);
        }
        byte[] base = write(pot);
        ClassNode template = new ClassNode();
        ClassReader source = new ClassReader(CookingPotPatch.class.getResourceAsStream("CookingPotPatch$Template.class"));
        source.accept(new ClassRemapper(template, new SimpleRemapper(source.getClassName(), POT)), 0);
        MethodNode lookup = method(pot, "getMatchingRecipe");
        if (!lookup.desc.equals(method(template, lookup.name).desc)) throw new IllegalStateException(lookup.desc);
        pot.methods.remove(lookup);
        template.fields.stream().filter(f -> f.name.startsWith("lt")).forEach(pot.fields::add);
        template.methods.stream().filter(m -> m.name.startsWith("lt") || m.name.equals(lookup.name)).forEach(pot.methods::add);

        MethodNode tick = method(pot, "cookingTick");
        hook(tick, tick.instructions.getFirst(), 3, "ltCheckInputs");
        MethodNode cook = method(pot, "processCooking");
        consumeFrom(cook, 6, 1);
        consumeFrom(method(pot, "useStoredContainersOnMeal"), 2, 2);
        consumeFrom(method(pot, "useHeldItemOnMeal"), 1, 1);
        AbstractInsnNode success = null;
        for (AbstractInsnNode n : cook.instructions) {
            if (n.getOpcode() == IRETURN && n.getPrevious().getOpcode() == ICONST_1) {
                if (success != null) throw new IllegalStateException("Multiple success paths");
                success = n.getPrevious();
            }
        }
        hook(cook, Objects.requireNonNull(success), 0, "ltClear");
        save(pot, base);
        RecipeDisplayPatch.build(args[0]);
    }

    static void save(ClassNode pot, byte[] base) throws Exception {
        byte[] patched = write(pot);
        Path path = Path.of("hotai", pot.name + ".badiff");
        Files.createDirectories(path.getParent());
        var serialization = DefaultSerialization.newInstance();
        var bytes = new java.io.ByteArrayOutputStream();
        MemoryDiffs.diff(base, patched).serialize(serialization, bytes);
        var diff = new MemoryDiff();
        diff.deserialize(serialization, new java.io.ByteArrayInputStream(bytes.toByteArray()));
        byte[] applied = MemoryDiffs.apply(base, diff);
        if (!Arrays.equals(applied, patched)) throw new IllegalStateException("Hotai diff mismatch");
        ClassNode verified = new ClassNode();
        new ClassReader(applied).accept(verified, 0);
        for (MethodNode m : verified.methods) new Analyzer<>(new BasicVerifier()).analyze(pot.name, m);
        Files.write(path, bytes.toByteArray());
        System.out.println(path + " verified, " + bytes.size() + " bytes");
    }
}
