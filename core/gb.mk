# SameBoy ＋ core/gb_ext.c を組み立てる（core/build_gb.sh から呼ぶ）．変数：SRC EXT O OUT CC ARCHFLAGS LINK
CORE_DIR := $(SRC)
include $(SRC)/libretro/Makefile.common
FLAGS := -O3 $(ARCHFLAGS) -DNDEBUG $(CFLAGS) -DGB_INTERNAL -D__LIBRETRO__ -D_GNU_SOURCE -D_USE_MATH_DEFINES -DGB_VERSION=\"$(VERSION)\" -DGB_COPYRIGHT_YEAR=\"$(COPYRIGHT_YEAR)\" -std=gnu11 -fPIC -fvisibility=hidden -Wno-multichar -w -I$(SRC) -I$(SRC)/libretro
BOOT := $(filter %_boot.c,$(SOURCES_C))
OBJS := $(patsubst $(SRC)/%.c,$(O)/%.o,$(filter-out $(BOOT),$(SOURCES_C))) $(patsubst $(SRC)/libretro/%.c,$(O)/boot/%.o,$(BOOT)) $(O)/gb_ext.o
$(OUT): $(OBJS) ; $(CC) $(ARCHFLAGS) $(LINK) -o $@ $^
$(O)/gb_ext.o: $(EXT) ; @mkdir -p $(dir $@); $(CC) $(FLAGS) -c -o $@ $<
$(O)/boot/%.c: $(SRC)/build/bin/BootROMs/%.bin
	@mkdir -p $(dir $@); (echo "const unsigned char $*[] = {"; hexdump -v -e '/1 "0x%02x, "' $<; echo "};"; echo "const unsigned $*_length = sizeof($*);") > $@
$(O)/boot/%.o: $(O)/boot/%.c ; $(CC) $(FLAGS) -c -o $@ $<
$(O)/%.o: $(SRC)/%.c ; @mkdir -p $(dir $@); $(CC) $(FLAGS) -MMD -c -o $@ $<
.SECONDARY:
-include $(OBJS:.o=.d)
